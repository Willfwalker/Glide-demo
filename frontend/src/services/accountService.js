import { auth } from '../config/firebase';

const BACKEND_URL = process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001';

/**
 * Account Service
 * Handles account-level operations like deletion
 */
export const accountService = {
  /**
   * Delete user account and all associated data
   * @param {string} confirmIdentifier - User's email or phone number for confirmation
   * @returns {Promise<Object>} Result of deletion
   */
  async deleteAccount(confirmIdentifier) {
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('User not authenticated');
      }

      const token = await user.getIdToken();

      // Determine if identifier is email or phone
      const isEmail = confirmIdentifier?.includes('@');

      const response = await fetch(`${BACKEND_URL}/api/account`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          confirmEmail: isEmail ? confirmIdentifier : undefined,
          confirmPhone: !isEmail ? confirmIdentifier : undefined
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete account');
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error deleting account:', error);
      throw error;
    }
  }
};

