'use client';

import React, { useState, useEffect } from 'react';
import { HardDrive, CheckCircle, XCircle, AlertCircle, RefreshCw, ExternalLink } from 'lucide-react';
import { googleDrivePermissionsService } from '../services/googleDrivePermissionsService';

interface GoogleDriveSettingsProps {
  onPermissionChange?: (hasPermissions: boolean) => void;
}

interface PermissionStatus {
  hasPermissions: boolean;
  status: 'connected' | 'not_connected' | 'checking' | 'error';
  message: string;
  canConnect: boolean;
  error?: string;
}

export function GoogleDriveSettings({ onPermissionChange }: GoogleDriveSettingsProps) {
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>({
    hasPermissions: false,
    status: 'not_connected',
    message: 'Connect Google Drive to sync your study materials and documents',
    canConnect: true
  });
  const [isConnecting, setIsConnecting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Check permissions on component mount
  useEffect(() => {
    checkPermissions();
  }, []);

  // Notify parent component when permissions change
  useEffect(() => {
    if (onPermissionChange) {
      onPermissionChange(permissionStatus.hasPermissions);
    }
  }, [permissionStatus.hasPermissions, onPermissionChange]);

  const checkPermissions = async () => {
    try {
      setPermissionStatus(prev => ({ ...prev, status: 'checking' }));
      const status = await googleDrivePermissionsService.getDetailedPermissionStatus();
      setPermissionStatus(status as any);
    } catch (error) {
      console.error('Error checking permissions:', error);
      setPermissionStatus({
        hasPermissions: false,
        status: 'error',
        message: 'Failed to check Google Drive permissions',
        canConnect: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  const handleConnect = async () => {
    try {
      setIsConnecting(true);
      setShowError(false);
      setErrorMessage('');

      const success = await googleDrivePermissionsService.grantDrivePermissions();

      if (success) {
        // Wait a moment for backend to finish storing tokens
        await new Promise(resolve => setTimeout(resolve, 500));

        // Recheck permissions after successful connection
        await checkPermissions();
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 5000); // Hide success message after 5 seconds
      }
    } catch (error) {
      console.error('Error connecting to Google Drive:', error);

      // Handle different types of errors with appropriate messages
      let userFriendlyMessage = 'Failed to connect to Google Drive';

      if (error instanceof Error) {
        if (error.message.includes('cancelled') || error.message.includes('canceled')) {
          userFriendlyMessage = 'Authorization was cancelled. Please try again if you want to connect Google Drive.';
        } else if (error.message.includes('blocked')) {
          userFriendlyMessage = 'Popup was blocked. Please allow popups for this site and try again.';
        } else if (error.message.includes('network') || error.message.includes('fetch')) {
          userFriendlyMessage = 'Network error. Please check your connection and try again.';
        } else {
          userFriendlyMessage = error.message;
        }
      }

      setErrorMessage(userFriendlyMessage);
      setShowError(true);

      // Hide error message after different durations based on error type
      const hideDelay = (error instanceof Error && error.message?.includes('cancelled')) ? 5000 : 10000;
      setTimeout(() => setShowError(false), hideDelay);
    } finally {
      setIsConnecting(false);
    }
  };

  const getStatusIcon = () => {
    switch (permissionStatus.status) {
      case 'connected':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'not_connected':
        return <HardDrive className="w-5 h-5 text-blue-600" />;
      case 'checking':
        return <RefreshCw className="w-5 h-5 text-yellow-600 animate-spin" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusColor = () => {
    switch (permissionStatus.status) {
      case 'connected':
        return 'text-green-800 bg-green-50 border-green-200';
      case 'not_connected':
        return 'text-blue-800 bg-blue-50 border-blue-200';
      case 'checking':
        return 'text-yellow-800 bg-yellow-50 border-yellow-200';
      case 'error':
        return 'text-red-800 bg-red-50 border-red-200';
      default:
        return 'text-gray-800 bg-gray-50 border-gray-200';
    }
  };

  const getStatusTitle = () => {
    switch (permissionStatus.status) {
      case 'connected':
        return 'Google Drive Connected';
      case 'not_connected':
        return 'Ready to Connect';
      case 'checking':
        return 'Checking Connection...';
      case 'error':
        return 'Connection Error';
      default:
        return 'Unknown Status';
    }
  };

  return (
    <div className="border-t border-gray-200 pt-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center">
            <HardDrive className="w-6 h-6 text-[var(--primary-color)] mr-3" />
            <h3 className="text-lg font-medium text-[var(--primary-color)]">Google Drive Integration</h3>
            <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-800 rounded">Optional</span>
          </div>
          <p className="text-sm text-gray-500 mt-1 ml-9">
            Connect your Google Drive to sync study materials and documents with Glide
          </p>
        </div>
        <button
          type="button"
          onClick={checkPermissions}
          disabled={permissionStatus.status === 'checking'}
          className="flex items-center gap-2 px-3 py-1 text-sm text-gray-600 hover:text-gray-800 disabled:text-gray-400 disabled:cursor-not-allowed"
          title="Refresh connection status"
        >
          <RefreshCw className={`w-4 h-4 ${permissionStatus.status === 'checking' ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Status Display */}
      <div className={`border rounded-lg p-4 ${getStatusColor()}`}>
        <div className="flex items-center space-x-3">
          {getStatusIcon()}
          <div className="flex-1">
            <p className="font-medium text-sm">{getStatusTitle()}</p>
            <p className="text-sm mt-1">{permissionStatus.message}</p>
            {permissionStatus.error && (
              <p className="text-xs mt-1 opacity-75">Error: {permissionStatus.error}</p>
            )}
          </div>
        </div>
      </div>

      {/* Success Message */}
      {showSuccess && (
        <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-3">
          <div className="flex items-center">
            <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
            <p className="text-sm text-green-800 font-medium">
              Google Drive connected successfully! Your files will now sync automatically.
            </p>
          </div>
        </div>
      )}

      {/* Error Message */}
      {showError && errorMessage && (
        <div className={`mt-4 border rounded-lg p-3 ${
          errorMessage.includes('cancelled')
            ? 'bg-yellow-50 border-yellow-200'
            : 'bg-red-50 border-red-200'
        }`}>
          <div className="flex items-center">
            {errorMessage.includes('cancelled') ? (
              <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
            ) : (
              <XCircle className="w-5 h-5 text-red-600 mr-2" />
            )}
            <p className={`text-sm ${
              errorMessage.includes('cancelled')
                ? 'text-yellow-800'
                : 'text-red-800'
            }`}>
              {errorMessage}
            </p>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-4 flex items-center justify-between">
        <div className="text-sm text-gray-600">
          {permissionStatus.hasPermissions ? (
            <span>✓ Your Google Drive is syncing with Glide</span>
          ) : (
            <span>Connect your Google Drive to automatically sync study materials</span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {permissionStatus.hasPermissions && (
            <a
              href="https://drive.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open Google Drive
            </a>
          )}

          {!permissionStatus.hasPermissions && permissionStatus.canConnect && (
            <button
              type="button"
              onClick={handleConnect}
              disabled={isConnecting || permissionStatus.status === 'checking'}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              {isConnecting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <HardDrive className="w-4 h-4" />
                  Connect Google Drive
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Help Text */}
      <div className="mt-4 text-xs text-gray-500">
        <p>
          Google Drive integration allows you to automatically sync your study materials,
          documents, and files with Glide. Files will be organized in your designated parent folder
          and can be accessed directly from your courses and assignments.
        </p>
        {!permissionStatus.hasPermissions && permissionStatus.canConnect && (
          <p className="mt-2 text-blue-600">
            💡 Clicking &quot;Connect Google Drive&quot; will open a popup window where you can grant permissions.
            Please ensure popups are enabled for this site.
          </p>
        )}
      </div>
    </div>
  );
}
