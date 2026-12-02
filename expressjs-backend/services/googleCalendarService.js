const { google } = require('googleapis');
const firebaseService = require('./firebaseService');

/**
 * Google Calendar Service for calendar integration
 * Handles bidirectional synchronization between our calendar and Google Calendar
 */
class GoogleCalendarService {
  constructor() {
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    // Rate limiting configuration
    this.rateLimits = new Map(); // userId -> { requests: number, resetTime: number }
    this.maxRequestsPerMinute = 100; // Google Calendar API limit
    this.maxRequestsPerUser = 10; // Per user per minute to prevent abuse

    // Error retry configuration
    this.maxRetries = 3;
    this.retryDelays = [1000, 2000, 4000]; // Exponential backoff

    // Caching configuration
    this.cache = new Map(); // cacheKey -> { data: any, timestamp: number, ttl: number }
    this.defaultCacheTTL = 5 * 60 * 1000; // 5 minutes
    this.shortCacheTTL = 1 * 60 * 1000; // 1 minute for error scenarios
  }

  /**
   * Set OAuth2 credentials
   * @param {Object} tokens - OAuth2 tokens
   */
  setCredentials(tokens) {
    this.oauth2Client.setCredentials(tokens);
  }

  /**
   * Check rate limits for a user
   * @param {string} uid - User ID
   * @returns {boolean} Whether the request is allowed
   */
  checkRateLimit(uid) {
    const now = Date.now();
    const userLimit = this.rateLimits.get(uid);

    if (!userLimit || now > userLimit.resetTime) {
      // Reset or initialize rate limit
      this.rateLimits.set(uid, {
        requests: 1,
        resetTime: now + 60000 // 1 minute from now
      });
      return true;
    }

    if (userLimit.requests >= this.maxRequestsPerUser) {
      return false;
    }

    userLimit.requests++;
    return true;
  }

  /**
   * Handle API errors with appropriate error messages
   * @param {Error} error - The error object
   * @param {string} operation - The operation being performed
   * @returns {Error} Formatted error
   */
  handleApiError(error, operation) {
    // For 404 errors during delete operations, this is often expected (event already deleted)
    if (error.code === 404 && operation === 'delete event') {
      console.log(`ℹ️ Google Calendar API: Event not found during ${operation} (likely already deleted)`);
    } else {
      console.error(`Google Calendar API error during ${operation}:`, error);
    }

    if (error.code === 401) {
      return new Error('Google Calendar access token expired. Please re-authenticate.');
    } else if (error.code === 403) {
      if (error.message.includes('Rate Limit Exceeded')) {
        return new Error('Google Calendar API rate limit exceeded. Please try again later.');
      } else if (error.message.includes('Forbidden')) {
        return new Error('Access to Google Calendar is forbidden. Please check your permissions.');
      }
      return new Error('Google Calendar access denied. Please check your permissions.');
    } else if (error.code === 404) {
      return new Error('Google Calendar event not found. It may have been deleted.');
    } else if (error.code === 429) {
      return new Error('Too many requests to Google Calendar. Please try again later.');
    } else if (error.code >= 500) {
      return new Error('Google Calendar service is temporarily unavailable. Please try again later.');
    } else if (error.message.includes('network') || error.message.includes('timeout')) {
      return new Error('Network error connecting to Google Calendar. Please check your connection.');
    }

    return new Error(`Google Calendar ${operation} failed: ${error.message}`);
  }

  /**
   * Execute API call with retry logic
   * @param {Function} apiCall - The API call function
   * @param {string} operation - Description of the operation
   * @param {number} retryCount - Current retry count
   * @returns {Promise} API call result
   */
  async executeWithRetry(apiCall, operation, retryCount = 0) {
    try {
      return await apiCall();
    } catch (error) {
      if (retryCount < this.maxRetries && this.shouldRetry(error)) {
        const delay = this.retryDelays[retryCount] || 4000;
        console.log(`Retrying ${operation} in ${delay}ms (attempt ${retryCount + 1}/${this.maxRetries})`);

        await new Promise(resolve => setTimeout(resolve, delay));
        return this.executeWithRetry(apiCall, operation, retryCount + 1);
      }

      throw this.handleApiError(error, operation);
    }
  }

  /**
   * Determine if an error should trigger a retry
   * @param {Error} error - The error object
   * @returns {boolean} Whether to retry
   */
  shouldRetry(error) {
    // Retry on network errors, timeouts, and server errors
    return error.code >= 500 ||
           error.code === 429 ||
           error.message.includes('network') ||
           error.message.includes('timeout') ||
           error.message.includes('ECONNRESET') ||
           error.message.includes('ETIMEDOUT');
  }

  /**
   * Generate cache key for events
   * @param {string} uid - User ID
   * @param {string} startDate - Start date
   * @param {string} endDate - End date
   * @param {string} calendarId - Calendar ID
   * @returns {string} Cache key
   */
  getCacheKey(uid, startDate, endDate, calendarId = 'primary') {
    return `events:${uid}:${calendarId}:${startDate}:${endDate}`;
  }

  /**
   * Get cached data if valid
   * @param {string} cacheKey - Cache key
   * @returns {any|null} Cached data or null if expired/missing
   */
  getCachedData(cacheKey) {
    const cached = this.cache.get(cacheKey);
    if (!cached) return null;

    const now = Date.now();
    if (now > cached.timestamp + cached.ttl) {
      this.cache.delete(cacheKey);
      return null;
    }

    return cached.data;
  }

  /**
   * Set cached data
   * @param {string} cacheKey - Cache key
   * @param {any} data - Data to cache
   * @param {number} ttl - Time to live in milliseconds
   */
  setCachedData(cacheKey, data, ttl = this.defaultCacheTTL) {
    this.cache.set(cacheKey, {
      data: data,
      timestamp: Date.now(),
      ttl: ttl
    });
  }

  /**
   * Invalidate cache for a user
   * @param {string} uid - User ID
   */
  invalidateUserCache(uid) {
    for (const [key] of this.cache) {
      if (key.includes(`:${uid}:`)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clean expired cache entries
   */
  cleanExpiredCache() {
    const now = Date.now();
    for (const [key, cached] of this.cache) {
      if (now > cached.timestamp + cached.ttl) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Refresh access token if needed
   * @param {string} uid - User ID
   * @returns {Promise<Object>} Updated tokens
   */
  async refreshTokenIfNeeded(uid) {
    try {
      console.log('🔍 Getting Google tokens for user:', uid);
      const tokens = await firebaseService.getGoogleTokens(uid);

      if (!tokens) {
        console.error('❌ No Google tokens found for user:', uid);
        throw new Error('No Google Calendar tokens found. Please re-authenticate.');
      }

      console.log('✅ Got tokens, setting credentials...');
      this.setCredentials(tokens);

      // Check if token needs refresh
      if (tokens.expiry_date && Date.now() >= tokens.expiry_date) {
        console.log('🔄 Token expired, refreshing...');
        const { credentials } = await this.oauth2Client.refreshAccessToken();
        await firebaseService.storeGoogleTokens(uid, credentials);
        console.log('✅ Token refreshed successfully');
        return credentials;
      }

      console.log('✅ Token is still valid');
      return tokens;
    } catch (error) {
      console.error('❌ Error refreshing Google Calendar token:', error);
      throw new Error('Failed to refresh Google Calendar access token: ' + error.message);
    }
  }

  /**
   * Get Google Calendar events for a specific date range
   * @param {string} uid - User ID
   * @param {string} startDate - Start date in ISO format
   * @param {string} endDate - End date in ISO format
   * @param {string} calendarId - Calendar ID (default: 'primary')
   * @returns {Promise<Array>} Array of Google Calendar events
   */
  async getEvents(uid, startDate, endDate, calendarId = 'primary') {
    // Check cache first
    const cacheKey = this.getCacheKey(uid, startDate, endDate, calendarId);
    const cachedEvents = this.getCachedData(cacheKey);

    if (cachedEvents) {
      console.log(`Returning cached Google Calendar events for ${uid}`);
      return cachedEvents;
    }

    // Check rate limits
    if (!this.checkRateLimit(uid)) {
      throw new Error('Rate limit exceeded. Please try again in a minute.');
    }

    await this.refreshTokenIfNeeded(uid);

    const apiCall = async () => {
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      const response = await calendar.events.list({
        calendarId: calendarId,
        timeMin: startDate,
        timeMax: endDate,
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 250 // Reasonable limit to avoid rate limiting
      });

      return response.data.items || [];
    };

    try {
      const events = await this.executeWithRetry(apiCall, 'fetch events');

      // Transform Google Calendar events to our format
      const transformedEvents = events.map(event => this.transformGoogleEventToOurFormat(event));

      // Cache the results
      this.setCachedData(cacheKey, transformedEvents, this.defaultCacheTTL);

      return transformedEvents;
    } catch (error) {
      // If all retries failed, cache empty array for short time to prevent repeated failures
      console.error('Failed to fetch Google Calendar events after retries:', error);
      this.setCachedData(cacheKey, [], this.shortCacheTTL);
      return [];
    }
  }

  /**
   * Get events for a specific day
   * @param {string} uid - User ID
   * @param {string} date - Date in YYYY-MM-DD format
   * @param {string} calendarId - Calendar ID (default: 'primary')
   * @returns {Promise<Array>} Array of Google Calendar events for the day
   */
  async getEventsForDay(uid, date, calendarId = 'primary') {
    const startDate = new Date(date + 'T00:00:00.000Z').toISOString();
    const endDate = new Date(date + 'T23:59:59.999Z').toISOString();
    
    return await this.getEvents(uid, startDate, endDate, calendarId);
  }

  /**
   * Create a new event in Google Calendar
   * @param {string} uid - User ID
   * @param {Object} eventData - Event data in our format
   * @param {string} calendarId - Calendar ID (default: 'primary')
   * @returns {Promise<Object>} Created Google Calendar event
   */
  async createEvent(uid, eventData, calendarId = 'primary') {
    // Check rate limits
    if (!this.checkRateLimit(uid)) {
      throw new Error('Rate limit exceeded. Please try again in a minute.');
    }

    await this.refreshTokenIfNeeded(uid);

    const apiCall = async () => {
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
      const googleEvent = this.transformOurEventToGoogleFormat(eventData);

      const response = await calendar.events.insert({
        calendarId: calendarId,
        resource: googleEvent
      });

      console.log('📅 [GOOGLE-CALENDAR] Event created successfully!');
      console.log('  Google Calendar returned:');
      console.log('  Start:', JSON.stringify(response.data.start));
      console.log('  End:', JSON.stringify(response.data.end));

      return response.data;
    };

    const createdEvent = await this.executeWithRetry(apiCall, 'create event');

    // Invalidate cache for this user since we added a new event
    this.invalidateUserCache(uid);

    return this.transformGoogleEventToOurFormat(createdEvent);
  }

  /**
   * Update an existing event in Google Calendar
   * @param {string} uid - User ID
   * @param {string} googleEventId - Google Calendar event ID
   * @param {Object} eventData - Updated event data in our format
   * @param {string} calendarId - Calendar ID (default: 'primary')
   * @returns {Promise<Object>} Updated Google Calendar event
   */
  async updateEvent(uid, googleEventId, eventData, calendarId = 'primary') {
    // Check rate limits
    if (!this.checkRateLimit(uid)) {
      throw new Error('Rate limit exceeded. Please try again in a minute.');
    }

    await this.refreshTokenIfNeeded(uid);

    const apiCall = async () => {
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
      const googleEvent = this.transformOurEventToGoogleFormat(eventData);

      const response = await calendar.events.update({
        calendarId: calendarId,
        eventId: googleEventId,
        resource: googleEvent
      });

      return response.data;
    };

    const updatedEvent = await this.executeWithRetry(apiCall, 'update event');

    // Invalidate cache for this user since we updated an event
    this.invalidateUserCache(uid);

    return this.transformGoogleEventToOurFormat(updatedEvent);
  }

  /**
   * Delete an event from Google Calendar
   * @param {string} uid - User ID
   * @param {string} googleEventId - Google Calendar event ID
   * @param {string} calendarId - Calendar ID (default: 'primary')
   * @returns {Promise<boolean>} Success status
   */
  async deleteEvent(uid, googleEventId, calendarId = 'primary') {
    // Clean the event ID - remove 'google_' prefix if present
    // The 'google_' prefix is added locally to distinguish Google Calendar events
    // but the Google Calendar API expects the original event ID without the prefix
    const cleanEventId = googleEventId.startsWith('google_')
      ? googleEventId.replace('google_', '')
      : googleEventId;

    // Check rate limits
    if (!this.checkRateLimit(uid)) {
      console.error('❌ Rate limit exceeded for user:', uid);
      throw new Error('Rate limit exceeded. Please try again in a minute.');
    }

    await this.refreshTokenIfNeeded(uid);

    const apiCall = async () => {
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      await calendar.events.delete({
        calendarId: calendarId,
        eventId: cleanEventId
      });

      return true;
    };

    try {
      const result = await this.executeWithRetry(apiCall, 'delete event');

      // Invalidate cache for this user since we deleted an event
      this.invalidateUserCache(uid);

      return { success: true, alreadyDeleted: false };
    } catch (error) {
      // Check if this is a "not found" case first (which is expected and not an error)
      if (error.message.includes('not found')) {
        // Still invalidate cache in case it was cached
        this.invalidateUserCache(uid);
        return { success: true, alreadyDeleted: true }; // Indicate it was already deleted
      }

      // Only log as error if it's not a "not found" case
      console.error('❌ Unexpected error during Google Calendar event deletion:', error);
      throw error;
    }
  }



  /**
   * Transform Google Calendar event to our internal format
   * @param {Object} googleEvent - Google Calendar event
   * @returns {Object} Event in our format
   */
  transformGoogleEventToOurFormat(googleEvent) {
    const event = {
      id: `google_${googleEvent.id}`, // Prefix to distinguish from internal events
      title: googleEvent.summary || 'Untitled Event',
      backgroundColor: '#4285f4', // Google blue color for Google Calendar events
      extendedProps: {
        description: googleEvent.description || '',
        location: googleEvent.location || '',
        source: 'google_calendar',
        googleEventId: googleEvent.id,
        syncStatus: 'synced',
        created_at: googleEvent.created ? new Date(googleEvent.created) : new Date(),
        updated_at: googleEvent.updated ? new Date(googleEvent.updated) : new Date()
      }
    };

    // Handle start time
    if (googleEvent.start) {
      if (googleEvent.start.dateTime) {
        // For timed events, keep the datetime string as-is from Google Calendar
        // Google Calendar returns RFC3339 format with timezone (e.g., "2025-01-20T09:00:00-05:00")
        // We'll pass this directly to the frontend, which will handle timezone display
        event.start = googleEvent.start.dateTime;
        event.allDay = false;
      } else if (googleEvent.start.date) {
        // For all-day events, use date-only format (YYYY-MM-DD) to prevent timezone shifts
        event.start = googleEvent.start.date;
        event.allDay = true;
      }
    }

    // Handle end time
    if (googleEvent.end) {
      if (googleEvent.end.dateTime) {
        // For timed events, keep the datetime string as-is from Google Calendar
        // Google Calendar returns RFC3339 format with timezone (e.g., "2025-01-20T10:00:00-05:00")
        // We'll pass this directly to the frontend, which will handle timezone display
        event.end = googleEvent.end.dateTime;
      } else if (googleEvent.end.date) {
        // For all-day events, Google Calendar end date is exclusive
        // Use date-only format (YYYY-MM-DD) to prevent timezone shifts
        const endDate = new Date(googleEvent.end.date);
        endDate.setDate(endDate.getDate() - 1);
        event.end = endDate.toISOString().split('T')[0];
      }
    }

    // Handle recurrence
    if (googleEvent.recurrence && googleEvent.recurrence.length > 0) {
      const rrule = googleEvent.recurrence[0]; // Get first recurrence rule
      if (rrule.startsWith('RRULE:')) {
        const recurrence = this.parseRRule(rrule.substring(6));
        if (recurrence) {
          event.extendedProps.recurrence = recurrence;
        }
      }
    }

    return event;
  }

  /**
   * Parse RRULE string into our recurrence format
   * @param {string} rruleStr - RRULE string (without "RRULE:" prefix)
   * @returns {Object|null} Recurrence object or null
   */
  parseRRule(rruleStr) {
    try {
      const parts = rruleStr.split(';');
      const recurrence = {
        frequency: 'DAILY',
        interval: 1
      };

      for (const part of parts) {
        const [key, value] = part.split('=');

        if (key === 'FREQ') {
          recurrence.frequency = value;
        } else if (key === 'INTERVAL') {
          recurrence.interval = parseInt(value);
        } else if (key === 'COUNT') {
          recurrence.count = parseInt(value);
        } else if (key === 'UNTIL') {
          // Parse YYYYMMDD format to ISO string
          const year = value.substring(0, 4);
          const month = value.substring(4, 6);
          const day = value.substring(6, 8);
          recurrence.until = `${year}-${month}-${day}T23:59:59.999Z`;
        }
      }

      return recurrence;
    } catch (error) {
      console.error('Error parsing RRULE:', error);
      return null;
    }
  }

  /**
   * Transform our internal event format to Google Calendar format
   * @param {Object} ourEvent - Event in our format
   * @returns {Object} Google Calendar event format
   */
  transformOurEventToGoogleFormat(ourEvent) {
    const googleEvent = {
      summary: ourEvent.title,
      description: ourEvent.extendedProps?.description || ourEvent.description || '',
      location: ourEvent.extendedProps?.location || ourEvent.location || ''
    };

    // Handle start and end times
    if (ourEvent.allDay) {
      // All-day event
      const startDate = new Date(ourEvent.start).toISOString().split('T')[0];
      googleEvent.start = { date: startDate };

      if (ourEvent.end) {
        // For all-day events, Google Calendar expects end date to be exclusive
        const endDate = new Date(ourEvent.end);
        endDate.setDate(endDate.getDate() + 1);
        googleEvent.end = { date: endDate.toISOString().split('T')[0] };
      } else {
        // Single day all-day event
        const endDate = new Date(startDate);
        endDate.setDate(endDate.getDate() + 1);
        googleEvent.end = { date: endDate.toISOString().split('T')[0] };
      }
    } else {
      // Timed event
      // CRITICAL FIX: The frontend now sends datetime strings with timezone (e.g., "2025-09-20T14:00:00-05:00")
      // If the datetime string already includes timezone, use it directly
      // Otherwise, append the server's timezone (fallback for old data)

      let startDateTimeStr = ourEvent.start;

      // Check if the datetime string already includes timezone offset (ends with +/-HH:MM or Z)
      const hasTimezone = /[+-]\d{2}:\d{2}$|Z$/.test(startDateTimeStr);

      if (!hasTimezone) {
        // Fallback: No timezone in the string, append server's timezone
        const startDateTime = new Date(ourEvent.start);
        const tzOffset = -startDateTime.getTimezoneOffset();
        const tzHours = Math.floor(Math.abs(tzOffset) / 60);
        const tzMinutes = Math.abs(tzOffset) % 60;
        const tzSign = tzOffset >= 0 ? '+' : '-';
        const tzString = `${tzSign}${String(tzHours).padStart(2, '0')}:${String(tzMinutes).padStart(2, '0')}`;

        const year = startDateTime.getFullYear();
        const month = String(startDateTime.getMonth() + 1).padStart(2, '0');
        const day = String(startDateTime.getDate()).padStart(2, '0');
        const hours = String(startDateTime.getHours()).padStart(2, '0');
        const minutes = String(startDateTime.getMinutes()).padStart(2, '0');
        const seconds = String(startDateTime.getSeconds()).padStart(2, '0');

        startDateTimeStr = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${tzString}`;
      }

      // Extract timezone offset from the datetime string to convert to IANA timezone
      // Google Calendar API works better with IANA timezone names
      const tzMatch = startDateTimeStr.match(/([+-])(\d{2}):(\d{2})$/);
      let timeZone = 'America/New_York'; // Default fallback

      if (tzMatch) {
        const sign = tzMatch[1];
        const hours = parseInt(tzMatch[2]);
        const minutes = parseInt(tzMatch[3]);
        const offsetMinutes = (sign === '+' ? 1 : -1) * (hours * 60 + minutes);

        // Map common US timezone offsets to IANA timezone names
        // Note: This is a simplified mapping for common US timezones
        const timezoneMap = {
          '-240': 'America/New_York',    // EDT (UTC-4)
          '-300': 'America/New_York',    // EST/CDT (UTC-5)
          '-360': 'America/Chicago',     // CST/MDT (UTC-6)
          '-420': 'America/Denver',      // MST/PDT (UTC-7)
          '-480': 'America/Los_Angeles', // PST (UTC-8)
        };

        timeZone = timezoneMap[offsetMinutes.toString()] || 'America/New_York';
      }

      googleEvent.start = {
        dateTime: startDateTimeStr,
        timeZone: timeZone
      };

      console.log('🔍 [GOOGLE-CALENDAR] Creating event with:');
      console.log('  Input start:', ourEvent.start);
      console.log('  Processed start:', startDateTimeStr);
      console.log('  Has timezone:', hasTimezone);
      console.log('  Timezone:', timeZone);
      console.log('  Full Google Event start object:', JSON.stringify(googleEvent.start));

      if (ourEvent.end) {
        let endDateTimeStr = ourEvent.end;
        const endHasTimezone = /[+-]\d{2}:\d{2}$|Z$/.test(endDateTimeStr);

        if (!endHasTimezone) {
          // Fallback: No timezone in the string, append server's timezone
          const endDateTime = new Date(ourEvent.end);
          const tzOffset = -endDateTime.getTimezoneOffset();
          const tzHours = Math.floor(Math.abs(tzOffset) / 60);
          const tzMinutes = Math.abs(tzOffset) % 60;
          const tzSign = tzOffset >= 0 ? '+' : '-';
          const tzString = `${tzSign}${String(tzHours).padStart(2, '0')}:${String(tzMinutes).padStart(2, '0')}`;

          const endYear = endDateTime.getFullYear();
          const endMonth = String(endDateTime.getMonth() + 1).padStart(2, '0');
          const endDay = String(endDateTime.getDate()).padStart(2, '0');
          const endHours = String(endDateTime.getHours()).padStart(2, '0');
          const endMinutes = String(endDateTime.getMinutes()).padStart(2, '0');
          const endSeconds = String(endDateTime.getSeconds()).padStart(2, '0');

          endDateTimeStr = `${endYear}-${endMonth}-${endDay}T${endHours}:${endMinutes}:${endSeconds}${tzString}`;
        }

        googleEvent.end = {
          dateTime: endDateTimeStr,
          timeZone: timeZone  // Use the same timezone as start
        };
      } else {
        // Default to 1 hour duration if no end time specified
        // Extract timezone from start time if it has one
        const startHasTimezone = /[+-]\d{2}:\d{2}$|Z$/.test(startDateTimeStr);
        let tzString = '';

        if (startHasTimezone) {
          // Extract timezone from start time
          const tzMatch = startDateTimeStr.match(/([+-]\d{2}:\d{2}|Z)$/);
          tzString = tzMatch ? tzMatch[1] : '';
        }

        const endTime = new Date(ourEvent.start);
        endTime.setHours(endTime.getHours() + 1);

        const endYear = endTime.getFullYear();
        const endMonth = String(endTime.getMonth() + 1).padStart(2, '0');
        const endDay = String(endTime.getDate()).padStart(2, '0');
        const endHours = String(endTime.getHours()).padStart(2, '0');
        const endMinutes = String(endTime.getMinutes()).padStart(2, '0');
        const endSeconds = String(endTime.getSeconds()).padStart(2, '0');

        const endDateTimeStr = `${endYear}-${endMonth}-${endDay}T${endHours}:${endMinutes}:${endSeconds}${tzString}`;
        googleEvent.end = {
          dateTime: endDateTimeStr,
          timeZone: timeZone  // Use the same timezone as start
        };
      }
    }

    // Handle recurrence
    if (ourEvent.recurrence || ourEvent.extendedProps?.recurrence) {
      const recurrence = ourEvent.recurrence || ourEvent.extendedProps?.recurrence;
      if (recurrence && recurrence.frequency !== 'NONE') {
        const rruleComponents = [`FREQ=${recurrence.frequency}`];

        if (recurrence.interval && recurrence.interval > 1) {
          rruleComponents.push(`INTERVAL=${recurrence.interval}`);
        }

        if (recurrence.count) {
          rruleComponents.push(`COUNT=${recurrence.count}`);
        } else if (recurrence.until) {
          // Format until date as YYYYMMDDTHHMMSSZ for RRULE (UTC format)
          const untilDate = new Date(recurrence.until);
          const year = untilDate.getUTCFullYear();
          const month = String(untilDate.getUTCMonth() + 1).padStart(2, '0');
          const day = String(untilDate.getUTCDate()).padStart(2, '0');
          const hours = String(untilDate.getUTCHours()).padStart(2, '0');
          const minutes = String(untilDate.getUTCMinutes()).padStart(2, '0');
          const seconds = String(untilDate.getUTCSeconds()).padStart(2, '0');
          const untilStr = `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
          rruleComponents.push(`UNTIL=${untilStr}`);
        }

        googleEvent.recurrence = [`RRULE:${rruleComponents.join(';')}`];
      }
    }

    return googleEvent;
  }

  /**
   * Check if user has Google Calendar access
   * @param {string} uid - User ID
   * @returns {Promise<boolean>} Whether user has calendar access
   */
  async hasCalendarAccess(uid) {
    try {
      console.log(`[CALENDAR ACCESS CHECK] Checking calendar access for user: ${uid}`);
      const tokens = await firebaseService.getGoogleTokens(uid);

      if (!tokens || !tokens.access_token) {
        console.log(`[CALENDAR ACCESS CHECK] No tokens or access token found for user: ${uid}`);
        return false;
      }

      // Check if the tokens include calendar scope
      const scope = tokens.scope || '';
      console.log(`[CALENDAR ACCESS CHECK] User ${uid} scopes:`, scope);

      const hasCalendar = scope.includes('calendar');
      console.log(`[CALENDAR ACCESS CHECK] User ${uid} has calendar access: ${hasCalendar}`);

      return hasCalendar;
    } catch (error) {
      console.error('[CALENDAR ACCESS CHECK] Error checking Google Calendar access:', error);
      return false;
    }
  }
}

// Export singleton instance
module.exports = new GoogleCalendarService();
