import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Service for managing calendar events in Firestore
 */
export class EventService {
  constructor() {
    this.collectionName = 'calendar_events';
  }

  /**
   * Create a new event
   * @param {Object} eventData - Event data
   * @param {string} userId - User ID
   * @returns {Promise<string>} Document ID of created event
   */
  async createEvent(eventData, userId) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      // Use subcollection under users/{userId}/calendar_events
      const eventsRef = collection(db, 'users', userId, this.collectionName);

      // Remove user_id from the document data since it's implicit in the subcollection path
      const event = {
        ...eventData,
        // Set default source as internal if not specified
        source: eventData.source || 'internal',
        syncStatus: eventData.syncStatus || (eventData.source === 'google_calendar' ? 'synced' : 'pending'),
        created_at: serverTimestamp(),
        updated_at: serverTimestamp()
      };

      const docRef = await addDoc(eventsRef, event);
      return docRef.id;
    } catch (error) {
      console.error('Error creating event:', error);
      throw new Error('Failed to create event: ' + error.message);
    }
  }

  /**
   * Update an existing event
   * @param {string} eventId - Event ID
   * @param {Object} eventData - Updated event data
   * @param {string} userId - User ID
   * @returns {Promise<void>}
   */
  async updateEvent(eventId, eventData, userId) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      // Use subcollection under users/{userId}/calendar_events
      const eventRef = doc(db, 'users', userId, this.collectionName, eventId);
      const updateData = {
        ...eventData,
        // Update sync status if this is an internal event being modified
        syncStatus: eventData.source === 'internal' ? 'pending' : eventData.syncStatus,
        updated_at: serverTimestamp()
      };

      await updateDoc(eventRef, updateData);
    } catch (error) {
      console.error('Error updating event:', error);
      throw new Error('Failed to update event: ' + error.message);
    }
  }

  /**
   * Delete an event
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @returns {Promise<void>}
   */
  async deleteEvent(eventId, userId) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      // Use subcollection under users/{userId}/calendar_events
      const eventRef = doc(db, 'users', userId, this.collectionName, eventId);
      await deleteDoc(eventRef);
    } catch (error) {
      console.error('Error deleting event:', error);
      throw new Error('Failed to delete event: ' + error.message);
    }
  }

  /**
   * Get all events for a user
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Array of events
   */
  async getUserEvents(userId) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      // Use subcollection under users/{userId}/calendar_events
      const eventsRef = collection(db, 'users', userId, this.collectionName);
      const querySnapshot = await getDocs(eventsRef);

      const events = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Sort by created_at on the client side if needed
      return events.sort((a, b) => {
        if (!a.created_at || !b.created_at) return 0;
        const aTime = a.created_at.toDate ? a.created_at.toDate() : new Date(a.created_at);
        const bTime = b.created_at.toDate ? b.created_at.toDate() : new Date(b.created_at);
        return bTime - aTime; // Descending order
      });
    } catch (error) {
      console.error('Error getting user events:', error);

      // If it's a permissions error, provide more helpful message
      if (error.code === 'permission-denied') {
        throw new Error('Permission denied. Please check Firestore security rules for calendar_events collection.');
      }

      throw new Error('Failed to get events: ' + error.message);
    }
  }

  /**
   * Subscribe to real-time updates for user events
   * @param {string} userId - User ID
   * @param {Function} callback - Callback function to handle updates
   * @returns {Function} Unsubscribe function
   */
  subscribeToUserEvents(userId, callback) {
    try {
      if (!userId) {
        throw new Error('User ID is required');
      }

      // Use subcollection under users/{userId}/calendar_events
      const eventsRef = collection(db, 'users', userId, this.collectionName);

      return onSnapshot(eventsRef, (querySnapshot) => {
        const events = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        // Sort by created_at on the client side
        const sortedEvents = events.sort((a, b) => {
          if (!a.created_at || !b.created_at) return 0;
          const aTime = a.created_at.toDate ? a.created_at.toDate() : new Date(a.created_at);
          const bTime = b.created_at.toDate ? b.created_at.toDate() : new Date(b.created_at);
          return bTime - aTime; // Descending order
        });

        callback(sortedEvents);
      }, (error) => {
        console.error('Error in events subscription:', error);

        // Provide more helpful error message for permissions
        if (error.code === 'permission-denied') {
          const permissionError = new Error('Permission denied. Please check Firestore security rules for calendar_events collection.');
          permissionError.code = 'permission-denied';
          callback([], permissionError);
        } else {
          callback([], error);
        }
      });
    } catch (error) {
      console.error('Error subscribing to events:', error);
      throw new Error('Failed to subscribe to events: ' + error.message);
    }
  }

  /**
   * Convert Firestore event to FullCalendar format
   * @param {Object} firestoreEvent - Event from Firestore
   * @returns {Object} FullCalendar formatted event
   */
  formatEventForCalendar(firestoreEvent) {
    // Use consistent blue color with white text for all user events
    const event = {
      id: firestoreEvent.id,
      title: firestoreEvent.title,
      backgroundColor: '#3b82f6', // Solid blue background
      borderColor: '#2563eb', // Slightly darker blue border
      textColor: '#ffffff', // White text
      className: 'user-event',
      extendedProps: {
        description: firestoreEvent.description,
        location: firestoreEvent.location,
        user_id: firestoreEvent.user_id,
        created_at: firestoreEvent.created_at,
        updated_at: firestoreEvent.updated_at,
        originalColor: '#3b82f6', // Consistent blue for all events
        googleEventId: firestoreEvent.googleEventId, // Include Google Calendar ID if available
        syncStatus: firestoreEvent.syncStatus // Include sync status
      }
    };

    // Determine if this is an all-day event first
    let isAllDay = false;
    if (firestoreEvent.allDay !== undefined) {
      isAllDay = firestoreEvent.allDay;
    } else if (!firestoreEvent.end && firestoreEvent.start) {
      // If no end time, make it an all-day event
      isAllDay = true;
    }
    event.allDay = isAllDay;

    // Handle start date/time with timezone-safe formatting
    if (firestoreEvent.start) {
      let startDate;
      if (firestoreEvent.start.toDate) {
        // Firestore Timestamp
        startDate = firestoreEvent.start.toDate();
      } else {
        // String date
        startDate = new Date(firestoreEvent.start);
      }

      // CRITICAL: Use local date components for BOTH all-day and timed events
      const year = startDate.getFullYear();
      const month = String(startDate.getMonth() + 1).padStart(2, '0');
      const day = String(startDate.getDate()).padStart(2, '0');

      if (isAllDay) {
        // For all-day events, use date-only format (YYYY-MM-DD)
        event.start = `${year}-${month}-${day}`;
      } else {
        // For timed events, use local date/time components
        const hours = String(startDate.getHours()).padStart(2, '0');
        const minutes = String(startDate.getMinutes()).padStart(2, '0');
        const seconds = String(startDate.getSeconds()).padStart(2, '0');
        event.start = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
      }
    }

    // Handle end date/time with timezone-safe formatting
    if (firestoreEvent.end) {
      let endDate;
      if (firestoreEvent.end.toDate) {
        // Firestore Timestamp
        endDate = firestoreEvent.end.toDate();
      } else {
        // String date
        endDate = new Date(firestoreEvent.end);
      }

      // CRITICAL: Use local date components for BOTH all-day and timed events
      const year = endDate.getFullYear();
      const month = String(endDate.getMonth() + 1).padStart(2, '0');
      const day = String(endDate.getDate()).padStart(2, '0');

      if (isAllDay) {
        // For all-day events, use date-only format (YYYY-MM-DD)
        event.end = `${year}-${month}-${day}`;
      } else {
        // For timed events, use local date/time components
        const hours = String(endDate.getHours()).padStart(2, '0');
        const minutes = String(endDate.getMinutes()).padStart(2, '0');
        const seconds = String(endDate.getSeconds()).padStart(2, '0');
        event.end = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
      }
    }

    return event;
  }

  /**
   * Convert FullCalendar event to Firestore format
   * @param {Object} calendarEvent - Event from FullCalendar
   * @returns {Object} Firestore formatted event
   */
  formatEventForFirestore(calendarEvent) {
    const event = {
      title: calendarEvent.title,
      description: calendarEvent.description || '',
      color: calendarEvent.color || '#3b82f6'
    };

    // Handle start date/time
    if (calendarEvent.start) {
      event.start = new Date(calendarEvent.start);
    }

    // Handle end date/time
    if (calendarEvent.end) {
      event.end = new Date(calendarEvent.end);
    }

    return event;
  }
}

// Export singleton instance
export const eventService = new EventService();
