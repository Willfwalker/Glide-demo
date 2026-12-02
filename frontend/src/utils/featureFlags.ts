/**
 * Feature flag utilities for environment-based feature control
 */

/**
 * Check if the current environment is production
 */
export const isProduction = (): boolean => {
  return process.env.NODE_ENV === 'production';
};

/**
 * Check if the current environment is development
 */
export const isDevelopment = (): boolean => {
  return process.env.NODE_ENV === 'development';
};

/**
 * Feature flags configuration
 */
export const featureFlags = {
  /**
   * Lecture notetaker feature - always enabled
   */
  lectureNotetaker: {
    enabled: true,
    lockMessage: 'The Lecture Notetaker feature is currently unavailable. Please check back later or contact support for more information.'
  }
} as const;

/**
 * Check if a specific feature is enabled
 */
export const isFeatureEnabled = (featureName: keyof typeof featureFlags): boolean => {
  return featureFlags[featureName].enabled;
};

/**
 * Get the lock message for a specific feature
 */
export const getFeatureLockMessage = (featureName: keyof typeof featureFlags): string => {
  return featureFlags[featureName].lockMessage;
};
