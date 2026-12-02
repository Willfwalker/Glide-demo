import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs, 
  query, 
  orderBy, 
  onSnapshot,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../config/firebase';

/**
 * Service for managing todo lists in Firebase
 */
class TodoListService {
  constructor() {
    this.collectionName = 'todoLists';
  }

  /**
   * Get all todo lists for a user
   * @param {string} userId - User ID
   * @returns {Promise<Array>} Array of todo lists
   */
  async getUserTodoLists(userId) {
    try {
      // Use subcollection under users/{userId}/todoLists
      const todoListsRef = collection(db, 'users', userId, this.collectionName);
      let q;

      try {
        // Try with orderBy first
        q = query(
          todoListsRef,
          orderBy('createdAt', 'asc')
        );
      } catch (indexError) {
        console.warn('Index not available, using simple query:', indexError);
        // Fallback to simple query without orderBy
        q = query(todoListsRef);
      }

      const querySnapshot = await getDocs(q);
      const todoLists = [];

      querySnapshot.forEach((doc) => {
        todoLists.push({
          id: doc.id,
          ...doc.data()
        });
      });

      return todoLists;
    } catch (error) {
      console.error('Error getting todo lists:', error);
      throw error;
    }
  }

  /**
   * Add a new todo list
   * @param {Object} todoListData - Todo list data
   * @returns {Promise<string>} Document ID of created todo list
   */
  async addTodoList(todoListData) {
    try {
      if (!todoListData.userId) {
        throw new Error('userId is required for adding todo list');
      }

      // Use subcollection under users/{userId}/todoLists
      const todoListsRef = collection(db, 'users', todoListData.userId, this.collectionName);

      // Remove userId from the document data since it's implicit in the subcollection path
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { userId, ...todoListDataWithoutUserId } = todoListData;

      const docRef = await addDoc(todoListsRef, {
        ...todoListDataWithoutUserId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return docRef.id;
    } catch (error) {
      console.error('Error adding todo list:', error);
      throw error;
    }
  }

  /**
   * Update an existing todo list
   * @param {string} userId - User ID
   * @param {string} todoListId - Todo list document ID
   * @param {Object} updates - Fields to update
   * @returns {Promise<void>}
   */
  async updateTodoList(userId, todoListId, updates) {
    try {
      if (!userId) {
        throw new Error('userId is required for updating todo list');
      }

      // Use subcollection under users/{userId}/todoLists
      const todoListRef = doc(db, 'users', userId, this.collectionName, todoListId);
      await updateDoc(todoListRef, {
        ...updates,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error updating todo list:', error);
      throw error;
    }
  }

  /**
   * Delete a todo list
   * @param {string} userId - User ID
   * @param {string} todoListId - Todo list document ID
   * @returns {Promise<void>}
   */
  async deleteTodoList(userId, todoListId) {
    try {
      if (!userId) {
        throw new Error('userId is required for deleting todo list');
      }

      // Use subcollection under users/{userId}/todoLists
      const todoListRef = doc(db, 'users', userId, this.collectionName, todoListId);
      await deleteDoc(todoListRef);
    } catch (error) {
      console.error('Error deleting todo list:', error);
      throw error;
    }
  }

  /**
   * Subscribe to real-time updates for user todo lists
   * @param {string} userId - User ID
   * @param {Function} callback - Callback function to handle updates
   * @returns {Function} Unsubscribe function
   */
  subscribeToUserTodoLists(userId, callback) {
    try {
      // Use subcollection under users/{userId}/todoLists
      const todoListsRef = collection(db, 'users', userId, this.collectionName);
      let q;

      try {
        // Try with orderBy first
        q = query(
          todoListsRef,
          orderBy('createdAt', 'asc')
        );
      } catch (indexError) {
        console.warn('Index not available for subscription, using simple query:', indexError);
        // Fallback to simple query without orderBy
        q = query(todoListsRef);
      }

      const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const todoLists = [];
        querySnapshot.forEach((doc) => {
          todoLists.push({
            id: doc.id,
            ...doc.data()
          });
        });

        callback(todoLists);
      }, (error) => {
        console.error('Error in todo lists subscription:', error);
        callback([]);
      });

      return unsubscribe;
    } catch (error) {
      console.error('Error setting up todo lists subscription:', error);
      return () => {}; // Return empty function as fallback
    }
  }

  /**
   * Initialize default todo list for a new user
   * @param {string} userId - User ID
   * @returns {Promise<string>} Document ID of created default list
   */
  async initializeDefaultList(userId) {
    try {
      const defaultListData = {
        name: 'My Tasks',
        color: 'var(--glide-blue)',
        isDefault: true,
        userId: userId
      };

      return await this.addTodoList(defaultListData);
    } catch (error) {
      console.error('Error initializing default todo list:', error);
      throw error;
    }
  }

  /**
   * Get or create default todo list for user
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Default todo list
   */
  async getOrCreateDefaultList(userId) {
    try {
      const todoLists = await this.getUserTodoLists(userId);
      let defaultList = todoLists.find(list => list.isDefault);

      if (!defaultList) {
        // Create default list if it doesn't exist
        const defaultListId = await this.initializeDefaultList(userId);
        defaultList = {
          id: defaultListId,
          name: 'My Tasks',
          color: 'var(--glide-blue)',
          isDefault: true
        };
      }

      return defaultList;
    } catch (error) {
      console.error('Error getting or creating default list:', error);
      throw error;
    }
  }
}

// Create and export a singleton instance
export const todoListService = new TodoListService();
