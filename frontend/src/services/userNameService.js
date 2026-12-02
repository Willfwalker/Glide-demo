/**
 * User Name Service - Frontend API logic for user name management
 * Handles getting and storing user names with Firebase integration
 */

import React from 'react';
import { auth } from '../config/firebase';

// Get API URL from environment variables
const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');

/**
 * Get user's name from backend
 * @returns {Promise<string|null>} User's name or null if not found
 */
export async function getUserName() {
  try {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('User not authenticated');
    }

    const token = await user.getIdToken();
    const response = await fetch(`${API_URL}/user/name`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to get user name: ${response.statusText}`);
    }

    const data = await response.json();
    return data.name;
  } catch (error) {
    console.error('Error getting user name:', error);
    return null;
  }
}

/**
 * Store user's name in backend
 * @param {string} name - User's name to store
 * @param {string} email - User's email (optional)
 * @returns {Promise<boolean>} Success status
 */
export async function storeUserName(name, email = null) {
  try {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('User not authenticated');
    }

    const token = await user.getIdToken();
    const body = { name };

    // Only include email if provided
    if (email) {
      body.email = email;
    }

    const response = await fetch(`${API_URL}/user/name`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      throw new Error(`Failed to store user name: ${response.statusText}`);
    }

    return true;
  } catch (error) {
    console.error('Error storing user name:', error);
    throw error;
  }
}

/**
 * Get user name with fallback to prompt modal
 * This is a utility function that components can use to ensure they have a user name
 * @param {Function} showNamePrompt - Function to show the name prompt modal
 * @returns {Promise<string|null>} User's name or null if user cancels
 */
export async function getUserNameWithPrompt(showNamePrompt) {
  try {
    // First try to get the name from Firebase
    let userName = await getUserName();

    // Check if the name is valid (not empty and not an email address)
    const isEmail = userName && userName.includes('@');

    if (userName && userName.trim() !== '' && !isEmail) {
      return userName;
    }

    // If no valid name found (empty or is an email), show prompt modal
    return new Promise((resolve) => {
      showNamePrompt({
        onSave: async (name) => {
          try {
            await storeUserName(name);
            resolve(name);
          } catch (error) {
            console.error('Failed to save name:', error);
            resolve(null);
          }
        },
        onCancel: () => {
          resolve(null);
        }
      });
    });
  } catch (error) {
    console.error('Error in getUserNameWithPrompt:', error);
    return null;
  }
}

/**
 * React hook for managing user name state with prompt modal
 * @returns {Object} Hook object with name state and functions
 */
export function useUserName() {
  const [userName, setUserName] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [showPrompt, setShowPrompt] = React.useState(false);

  const loadUserName = React.useCallback(async () => {
    setLoading(true);
    try {
      const name = await getUserName();
      setUserName(name);
      return name;
    } catch (error) {
      console.error('Error loading user name:', error);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const saveUserName = React.useCallback(async (name) => {
    try {
      await storeUserName(name);
      setUserName(name);
      setShowPrompt(false);
      return true;
    } catch (error) {
      console.error('Error saving user name:', error);
      throw error;
    }
  }, []);

  const promptForName = React.useCallback(() => {
    setShowPrompt(true);
  }, []);

  const getUserNameOrPrompt = React.useCallback(async () => {
    const name = await loadUserName();

    // Check if the name is valid (not empty and not an email address)
    const isEmail = name && name.includes('@');

    if (!name || name.trim() === '' || isEmail) {
      promptForName();
      return null;
    }
    return name;
  }, [loadUserName, promptForName]);

  React.useEffect(() => {
    loadUserName();
  }, [loadUserName]);

  return {
    userName,
    loading,
    showPrompt,
    setShowPrompt,
    loadUserName,
    saveUserName,
    promptForName,
    getUserNameOrPrompt
  };
}
