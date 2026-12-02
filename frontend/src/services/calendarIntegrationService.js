import { eventService } from './eventService';

/**
 * Calendar Integration Service
 * Handles merging of internal events with Google Calendar events
 */
class CalendarIntegrationService {
  constructor() {
    this.backendUrl = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';
  }

  /**
   * Get merged calendar events for a specific date range
   * @param {string} userId - User ID
   * @param {string} startDate - Start date in YYYY-MM-DD format
   * @param {string} endDate - End date in YYYY-MM-DD format
   * @param {string} token - Firebase auth token
   * @returns {Promise<Array>} Array of merged calendar events
   */
  async getEventsForDateRange(userId, startDate, endDate, token) {
    try {
      // Fetch internal events
      const internalEvents = await eventService.getUserEvents(userId);

      // Filter internal events to date range
      const filteredInternalEvents = internalEvents.filter(event => {
        const eventDate = new Date(event.start);
        const start = new Date(startDate);
        const end = new Date(endDate);
        return eventDate >= start && eventDate <= end;
      });

      // Fetch Google Calendar events
      let googleEvents = [];
      try {
        const requestBody = {
          startDate: startDate + 'T00:00:00.000Z',
          endDate: endDate + 'T23:59:59.999Z'
        };

        const response = await fetch(`${this.backendUrl}/api/calendar/google/events`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        });

        if (response.ok) {
          const data = await response.json();
          googleEvents = data.events || [];
        } else {
          console.warn('Failed to fetch Google Calendar events:', response.statusText);
        }
      } catch (error) {
        console.warn('Error fetching Google Calendar events:', error);
        // Continue without Google Calendar events if there's an error
      }

      // Merge and format events with deduplication
      const formattedInternalEvents = filteredInternalEvents.map(event => eventService.formatEventForCalendar(event));
      
      // Create a map to track events and avoid duplicates
      const eventMap = new Map();
      
          // Add internal events first
      formattedInternalEvents.forEach(event => {
        // Use googleEventId if available, otherwise use internal event ID
        const key = event.extendedProps?.googleEventId || `internal_${event.id}`;
        eventMap.set(key, {
          ...event,
          source: 'internal',
          hasGoogleSync: !!event.extendedProps?.googleEventId,
          // Preserve the original internal event ID for deletion
          internalEventId: event.id,
          // Ensure googleEventId is accessible for deletion
          extendedProps: {
            ...event.extendedProps,
            googleEventId: event.extendedProps?.googleEventId
          }
        });
      });
      
      // Add Google Calendar events with priority logic:
      // - For assignments: Prefer Glide version (skip Google if internal exists)
      // - For other events: Prefer Google version (replace internal if Google exists)
      googleEvents.forEach(googleEvent => {
        const googleEventId = googleEvent.id || googleEvent.extendedProps?.googleEventId;
        
        if (googleEventId) {
          const existingEvent = eventMap.get(googleEventId);
          
          if (existingEvent) {
            // Event exists in both systems - apply priority logic
            const isAssignment = existingEvent.extendedProps?.isAssignment || existingEvent.extendedProps?.type === 'assignment';
            
            if (isAssignment) {
              // For assignments: Keep Glide version, ignore Google version
              // Do nothing - keep the existing internal event
            } else {
              // For other events: Prefer Google version, replace internal
              eventMap.set(googleEventId, {
                ...googleEvent,
                source: 'google_calendar',
                hasGoogleSync: true,
                // Keep reference to internal event for potential deletion
                internalEventId: existingEvent.internalEventId,
                // Ensure Google Calendar ID is preserved for deletion
                extendedProps: {
                  ...googleEvent.extendedProps,
                  googleEventId: googleEventId,
                  // Keep internal event ID reference for deletion
                  internalEventId: existingEvent.internalEventId
                }
              });
            }
          } else {
            // This is a Google Calendar event that's not in our internal system
            eventMap.set(googleEventId, {
              ...googleEvent,
              source: 'google_calendar',
              hasGoogleSync: true,
              extendedProps: {
                ...googleEvent.extendedProps,
                googleEventId: googleEventId
              }
            });
          }
        }
      });
      
      // Convert map back to array
      const mergedEvents = Array.from(eventMap.values());
      
      return mergedEvents;
    } catch (error) {
      console.error('Error getting merged calendar events:', error);
      throw new Error('Failed to load calendar events: ' + error.message);
    }
  }

  /**
   * Get merged calendar events for a specific day
   * @param {string} userId - User ID
   * @param {string} date - Date in YYYY-MM-DD format
   * @param {string} token - Firebase auth token
   * @returns {Promise<Array>} Array of merged calendar events for the day
   */
  async getEventsForDay(userId, date, token) {
    return await this.getEventsForDateRange(userId, date, date, token);
  }

  /**
   * Create a new event and sync to Google Calendar if enabled
   * @param {Object} eventData - Event data
   * @param {string} userId - User ID
   * @param {string} token - Firebase auth token
   * @param {boolean} syncToGoogle - Whether to create in Google Calendar (true) or Firestore (false)
   * @returns {Promise<string>} Document ID or Google Event ID of created event
   */
  async createEvent(eventData, userId, token, syncToGoogle = false) {
    try {
      if (syncToGoogle) {
        // Create ONLY in Google Calendar (not in Firestore to avoid duplicates)
        // Google Calendar events will be fetched and merged when displaying the calendar
        try {
          const response = await fetch(`${this.backendUrl}/api/calendar/google/events`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              eventData: eventData
            })
          });

          if (response.ok) {
            const data = await response.json();
            return data.googleEventId;
          } else {
            const errorText = await response.text();
            throw new Error(`Failed to create event in Google Calendar: ${response.statusText} - ${errorText}`);
          }
        } catch (syncError) {
          console.error('Error creating event in Google Calendar:', syncError);
          throw new Error('Failed to create event in Google Calendar: ' + syncError.message);
        }
      } else {
        // Create ONLY in Firestore (local storage)
        // Set syncStatus to 'local' to indicate this event is not meant to be synced
        const localEventData = {
          ...eventData,
          syncStatus: 'local' // Indicates this is a local-only event, not meant for Google Calendar
        };
        const eventId = await eventService.createEvent(localEventData, userId);
        return eventId;
      }
    } catch (error) {
      console.error('Error creating event:', error);
      throw new Error('Failed to create event: ' + error.message);
    }
  }

  /**
   * Update an event and sync changes to Google Calendar if applicable
   * @param {string} eventId - Event ID
   * @param {Object} eventData - Updated event data
   * @param {string} userId - User ID
   * @param {string} token - Firebase auth token
   * @returns {Promise<void>}
   */
  async updateEvent(eventId, eventData, userId, token) {
    try {
      // Get current event to check if it's synced with Google Calendar
      const currentEvents = await eventService.getUserEvents(userId);
      const currentEvent = currentEvents.find(e => e.id === eventId);

      if (!currentEvent) {
        throw new Error('Event not found');
      }

      // Update internal event
      await eventService.updateEvent(eventId, eventData, userId);

      // Sync to Google Calendar if event has Google Calendar ID
      if (currentEvent.googleEventId && currentEvent.source === 'internal') {
        try {
          const response = await fetch(`${this.backendUrl}/api/calendar/google/events/${currentEvent.googleEventId}`, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              eventData: {
                ...eventData,
                id: eventId
              }
            })
          });

          if (response.ok) {
            // Update sync status to synced
            await eventService.updateEvent(eventId, {
              syncStatus: 'synced'
            }, userId);
          } else {
            console.warn('Failed to sync event update to Google Calendar:', response.statusText);
            // Update sync status to failed
            await eventService.updateEvent(eventId, {
              syncStatus: 'failed'
            }, userId);
          }
        } catch (syncError) {
          console.warn('Error syncing event update to Google Calendar:', syncError);
          // Update sync status to failed
          await eventService.updateEvent(eventId, {
            syncStatus: 'failed'
          }, userId);
        }
      }
    } catch (error) {
      console.error('Error updating integrated event:', error);
      throw new Error('Failed to update event: ' + error.message);
    }
  }

  /**
   * Delete an event and remove from Google Calendar if applicable
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @param {string} token - Firebase auth token
   * @returns {Promise<void>}
   */
  async deleteEvent(eventId, userId, token) {
    try {
      // First, try to find the event in the merged events (which may include Google Calendar events)
      const mergedEvents = await this.getEventsForDateRange(userId, 
        new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days ago
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
        token
      );
      
      // Look for the event in the merged events first
      let eventToDelete = mergedEvents.find(e => e.id === eventId);
      
      if (!eventToDelete) {
        // Fallback: Get current event to check if it's synced with Google Calendar
        const currentEvents = await eventService.getUserEvents(userId);
        
        // Try to find the event by direct ID first
        eventToDelete = currentEvents.find(e => e.id === eventId);
        
        // If not found, check if eventId might be an internalEventId from our deduplication
        if (!eventToDelete) {
          // The eventId might be from a deduplicated event structure
          eventToDelete = currentEvents.find(e => e.id === eventId || eventId.includes(e.id));
        }
      }
      
      // If still not found, try to parse event ID for assignment events
      if (!eventToDelete && eventId.startsWith('assignment-')) {
        throw new Error('Cannot delete assignment events - these are managed by the Canvas system');
      }

      if (!eventToDelete) {
        throw new Error(`Event not found. Event ID: ${eventId}`);
      }

      // Delete from Google Calendar if event has Google Calendar ID
      let googleEventId = eventToDelete.extendedProps?.googleEventId || eventToDelete.googleEventId;

      // Fallback: If no googleEventId found but the event ID starts with 'google_', extract it
      if (!googleEventId && eventToDelete.id && eventToDelete.id.startsWith('google_')) {
        googleEventId = eventToDelete.id.replace('google_', '');
      }

      if (googleEventId) {
        // Check if user has Google Calendar access before attempting deletion
        const hasAccess = await this.hasGoogleCalendarAccess(token);
        if (hasAccess) {
          try {
            const response = await fetch(`${this.backendUrl}/api/calendar/google/events/${googleEventId}`, {
              method: 'DELETE',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                calendarId: 'primary'
              })
            });

            if (!response.ok) {
              const errorText = await response.text();
              console.error('Failed to delete event from Google Calendar:', response.statusText, errorText);
              // Don't fail the entire deletion if Google Calendar sync fails
              // The user still wants to delete it from Glide
            } else {
              // Parse the response to get more details
              try {
                const responseData = await response.json();
                if (responseData.alreadyDeleted) {
                  // Event was already deleted from Google Calendar
                  // This is expected behavior when events are deleted directly in Google Calendar
                }
              } catch {
                // Response parsing failed, but deletion was successful
              }
            }
          } catch (syncError) {
            console.warn('Error deleting event from Google Calendar:', syncError);
            // Continue with local deletion even if Google Calendar deletion fails
          }
        }
      }

      // Delete internal event if it exists
      const internalEventId = eventToDelete.internalEventId || eventToDelete.extendedProps?.internalEventId || eventToDelete.id;
      const eventSource = eventToDelete.source || eventToDelete.extendedProps?.source;

      if (internalEventId) {
        if (eventSource !== 'google_calendar') {
          // This is an internal event (possibly synced to Google Calendar)
          await eventService.deleteEvent(internalEventId, userId);
        } else if (eventSource === 'google_calendar' && eventToDelete.extendedProps?.internalEventId) {
          // This is a Google Calendar event that also exists internally - delete the internal copy
          await eventService.deleteEvent(eventToDelete.extendedProps.internalEventId, userId);
        } else if (eventSource === 'google_calendar' && internalEventId.startsWith('google_')) {
          // This might be a Google Calendar event stored locally with prefixed ID
          await eventService.deleteEvent(internalEventId, userId);
        }
      }
    } catch (error) {
      console.error('Error deleting integrated event:', error);
      throw new Error('Failed to delete event: ' + error.message);
    }
  }



  /**
   * Check if user has Google Calendar integration enabled
   * @param {string} token - Firebase auth token
   * @returns {Promise<boolean>} Whether Google Calendar is available
   */
  async hasGoogleCalendarAccess(token) {
    try {
      const response = await fetch(`${this.backendUrl}/api/calendar/google/access`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        return data.hasAccess || false;
      }

      return false;
    } catch (error) {
      console.warn('Error checking Google Calendar access:', error);
      return false;
    }
  }

  /**
   * Clean up sync mismatches for events that exist locally but not in Google Calendar
   * @param {string} userId - User ID
   * @param {string} token - Firebase auth token
   * @returns {Promise<Object>} Cleanup results
   */
  async cleanupSyncMismatches(userId, token) {
    try {

      // Get all local events
      const localEvents = await eventService.getUserEvents(userId);
      const googleSyncedEvents = localEvents.filter(event =>
        event.googleEventId || event.source === 'google_calendar'
      );


      let cleanedUp = 0;
      let errors = 0;

      for (const event of googleSyncedEvents) {
        try {
          const googleEventId = event.googleEventId || (event.id.startsWith('google_') ? event.id.replace('google_', '') : null);

          if (googleEventId) {
            // Try to fetch the event from Google Calendar to verify it exists
            const response = await fetch(`${this.backendUrl}/api/calendar/google/events/${googleEventId}`, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
              }
            });

            if (response.status === 404) {
              // Event doesn't exist in Google Calendar, clean up sync status
              await eventService.updateEvent(event.id, {
                googleEventId: null,
                syncStatus: 'orphaned',
                source: 'internal'
              }, userId);
              cleanedUp++;
            }
          }
        } catch (error) {
          console.error(`Error checking event ${event.id}:`, error);
          errors++;
        }
      }

      return {
        success: true,
        cleanedUp,
        errors,
        message: `Cleaned up ${cleanedUp} orphaned events with ${errors} errors`
      };
    } catch (error) {
      console.error('Error during sync cleanup:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Trigger a manual sync of all events with Google Calendar
   * @param {string} userId - User ID
   * @param {string} token - Firebase auth token
   * @returns {Promise<Object>} Sync results
   */
  async syncAllEvents(userId, token) {
    try {
      const response = await fetch(`${this.backendUrl}/api/calendar/google/sync`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        return await response.json();
      } else {
        throw new Error('Failed to sync events with Google Calendar');
      }
    } catch (error) {
      console.error('Error syncing events with Google Calendar:', error);
      throw new Error('Failed to sync events: ' + error.message);
    }
  }
}

// Export singleton instance
export const calendarIntegrationService = new CalendarIntegrationService();
