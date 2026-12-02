'use client';

/**
 * CanvasApiKeyContext
 * Global context for managing Canvas API key expiration state
 * Displays modal when API key expires and handles updates
 */

import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { CanvasApiKeyExpiredModal } from '../components/CanvasApiKeyExpiredModal';
import { useAuth } from './AuthContext';
import { storeCanvasCredentialsForSetup } from '../services/api';

const CanvasApiKeyContext = createContext();

export function CanvasApiKeyProvider({ children }) {
  const [isExpired, setIsExpired] = useState(false);
  const [canvasUrl, setCanvasUrl] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const { user } = useAuth();

  // Debug logging for modal state
  useEffect(() => {
    console.log('[CanvasApiKeyContext] Modal state changed:', {
      isExpired,
      canvasUrl,
      institutionName,
      shouldShowModal: isExpired && canvasUrl
    });
  }, [isExpired, canvasUrl, institutionName]);

  // Function to trigger the expired modal
  const triggerExpiredModal = useCallback((url, institution = '') => {
    setCanvasUrl(url);
    setInstitutionName(institution);
    setIsExpired(true);
  }, []);

  // Function to handle API key update
  const handleApiKeyUpdated = useCallback(async (newApiKey) => {
    try {
      if (!user) {
        throw new Error('User not authenticated');
      }

      // Store the new API key
      const credentialsData = {
        canvasUrl,
        canvasApiKey: newApiKey
      };

      if (institutionName) {
        credentialsData.institutionName = institutionName;
      }

      await storeCanvasCredentialsForSetup(credentialsData);

      // Close the modal
      setIsExpired(false);
      setCanvasUrl('');
      setInstitutionName('');

      // Reload the page to refresh all data with new credentials
      window.location.reload();
    } catch (error) {
      console.error('Failed to update Canvas API key:', error);
      throw error;
    }
  }, [canvasUrl, institutionName, user]);

  return (
    <CanvasApiKeyContext.Provider value={{ triggerExpiredModal }}>
      {children}
      
      {/* Render modal when API key is expired */}
      {isExpired && canvasUrl && (
        <CanvasApiKeyExpiredModal
          canvasUrl={canvasUrl}
          institutionName={institutionName}
          onApiKeyUpdated={handleApiKeyUpdated}
        />
      )}
    </CanvasApiKeyContext.Provider>
  );
}

export function useCanvasApiKey() {
  const context = useContext(CanvasApiKeyContext);
  if (!context) {
    throw new Error('useCanvasApiKey must be used within a CanvasApiKeyProvider');
  }
  return context;
}

