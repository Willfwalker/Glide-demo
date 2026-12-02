# Auth Endpoints

## Register

```http
POST /auth/register
```

```json
{ "email": "user@example.com", "password": "pass" }
```

## Validate Canvas Credentials

```http
POST /auth/validate-canvas-credentials
```

```json
{
  "canvasUrl": "https://school.instructure.com",
  "apiKey": "canvas-token"
}
```

## Phone Verification

```http
POST /auth/send-code
```
```json
{ "phoneNumber": "+15551234567" }
```

```http
POST /auth/verify-code
```
```json
{ "phoneNumber": "+15551234567", "code": "123456" }
```

Returns `customToken` for Firebase auth.

## Store Canvas Credentials

```http
POST /auth/canvas-credentials
```

**Auth Required**

```json
{
  "canvasUrl": "https://school.instructure.com",
  "apiKey": "canvas-token",
  "institutionName": "My School"
}
```
