// Firebase Auth Provider Data interface
export interface ProviderData {
  providerId: string;
  uid: string;
  displayName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  photoURL?: string | null;
}

// User interface that matches Firebase User object
export interface User {
  uid: string;
  email: string | null;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified?: boolean;
  providerData?: ProviderData[];
}

// Firebase UserCredential-like response
export interface AuthCredential {
  user: User;
  providerId?: string;
  operationType?: string;
}

// Setup status interface
export interface SetupStatus {
  isSetupComplete: boolean;
  hasLinkedCanvas?: boolean;
  hasCompletedOnboarding?: boolean;
  error?: string;
}

// Phone confirmation result interface
export interface PhoneConfirmationResult {
  confirm: (code: string) => Promise<AuthCredential>;
}

// Recaptcha verifier interface
export interface RecaptchaVerifier {
  render: () => Promise<number>;
  clear: () => void;
}

// Auth Context interface - matches the actual context value from AuthContext.js
export interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<AuthCredential>;
  signup: (email: string, password: string) => Promise<AuthCredential>;
  logout: () => Promise<void>;
  loginWithToken: (token: string) => Promise<AuthCredential>;
  signInWithGoogle: () => Promise<AuthCredential>;
  signUpWithGoogle: () => Promise<AuthCredential>;
  signInWithPhone: (phoneNumber: string, recaptchaVerifier: RecaptchaVerifier) => Promise<PhoneConfirmationResult>;
  linkPhoneToAccount: (phoneNumber: string, recaptchaVerifier: RecaptchaVerifier) => Promise<PhoneConfirmationResult>;
  verifyPhoneCode: (confirmationResult: PhoneConfirmationResult, code: string) => Promise<AuthCredential>;
  checkGoogleDriveAccess: () => Promise<boolean>;
  loading: boolean;
  isInitialized: boolean;
  setupStatus: SetupStatus | null;
  setupLoading: boolean;
  checkUserSetupStatus: () => Promise<SetupStatus | null>;
  isSetupRequired: () => boolean;
  setSkipAutoSetupCheck: (skip: boolean) => void;
}
