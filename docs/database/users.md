# User Schema

## Path: `/users/{uid}`

```typescript
interface User {
  uid: string;
  email: string;
  name?: string;
  phoneNumber?: string;
  phoneVerifiedAt?: Timestamp;

  canvas_credentials?: {
    canvas_url: string;
    api_key: string;        // encrypted
    institution_name?: string;
    created_at: Timestamp;
  };

  setupComplete: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;

  consentData?: {
    termsAccepted: boolean;
    privacyAccepted: boolean;
    cookiesAccepted: boolean;
    timestamp: Timestamp;
  };

  googleFolderId?: string;
  googleCalendarId?: string;
}
```

## Google Tokens

Path: `/users/{uid}/google_tokens/oauth`

```typescript
interface GoogleTokens {
  access_token: string;   // encrypted
  refresh_token: string;  // encrypted
  scope: string;
  expiry_date: number;
}
```
