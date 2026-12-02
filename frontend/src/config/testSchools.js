/**
 * Test School Configuration
 *
 * This file contains the configuration for 4 test school accounts.
 * Replace the API keys with actual Canvas API keys for testing.
 *
 * IMPORTANT: Do not commit real API keys to version control!
 *
 * TEST_MODE_ENABLED is controlled by the NEXT_PUBLIC_TEST_MODE environment variable.
 * - .env.dev: NEXT_PUBLIC_TEST_MODE=true (for local development)
 * - .env.prod: NEXT_PUBLIC_TEST_MODE=false (for production)
 *
 * See TEST_MODE.md for more details on switching between modes.
 */

export const TEST_MODE_ENABLED = process.env.NEXT_PUBLIC_TEST_MODE === 'true';

// Log test mode status on load (client-side only)
if (typeof window !== 'undefined') {
  if (TEST_MODE_ENABLED) {
    console.warn('⚠️ TEST MODE IS ENABLED - Firebase auth is bypassed. Do not use in production!');
  }
}

export const TEST_SCHOOLS = [
  {
    id: 'belhaven',
    name: 'Belhaven',
    shortName: 'BU',
    color: '#3B82F6', // blue
    canvasUrl: 'https://belhaven.instructure.com',
    apiKey: '3019~RWF3QPcTTKCJhXVPBVuRwXxe8LCaC8rGkZ86ABMF3RQ7rKUXFCNaX8weQLAaDGca',
  },
  {
    id: 'msstate',
    name: 'MS State',
    shortName: 'MSU',
    color: '#10B981', // green
    canvasUrl: 'https://canvas.msstate.edu',
    apiKey: '12445~KmkyNRBPvQ9MGzBw9vUnmRYQ9H2Rzt3QBX2ErJ8FT4CMKhD89rTEA3E8wE2CG4Z3',
  },
  {
    id: 'arizona',
    name: 'Arizona Christian',
    shortName: 'ACU',
    color: '#F59E0B', // amber
    canvasUrl: 'https://arizonachristian.instructure.com',
    apiKey: '11680~2MTuu9L6f2MHNX3f9uzvWeZT7Lc9neFkmBA2cZtm2UEHLvCQ9wk82tHXyznKz27W',
  },
  {
    id: 'colorado',
    name: 'Colorado',
    shortName: 'CU',
    color: '#EF4444', // red
    canvasUrl: 'https://canvas.colorado.edu',
    apiKey: '10772~wHnTx7YkDNxuwVnz7n3vVrZAmeFHEQ4m9FBAtG3vWuRtmZNZxmJLxxxMwNGRCuvV',
  },
];

// Test user that will be used when test mode is enabled
export const TEST_USER = {
  uid: 'test-user-uid-12345',
  email: 'test@glide.dev',
  displayName: 'Test User',
  photoURL: null,
  emailVerified: true,
  providerData: [{ providerId: 'test' }],
};
