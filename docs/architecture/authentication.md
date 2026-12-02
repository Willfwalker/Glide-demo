# Authentication

Glide uses Firebase Authentication with Canvas LMS integration.

## Auth Flow

```
1. User logs in (email/phone/Google)
2. Firebase returns ID token
3. Frontend includes token in API requests
4. Backend verifies token
5. Backend uses stored Canvas credentials for LMS data
```

## Auth Methods

| Method | Provider | Use Case |
|--------|----------|----------|
| Email/Password | Firebase | Standard login |
| Phone | Twilio + Firebase | SMS verification |
| Google OAuth | Google | Workspace integration |

## Token Verification

All `/api/*` routes require:

```http
Authorization: Bearer <firebase-id-token>
```

Backend middleware verifies:

```javascript
const decodedToken = await auth.verifyIdToken(token);
req.user = {
  uid: decodedToken.uid,
  email: decodedToken.email
};
```

## Canvas Credentials

Stored per-user in Firestore (encrypted):

```javascript
{
  canvas_url: "https://school.instructure.com",
  api_key: "encrypted-token",
  institution_name: "My School"
}
```
