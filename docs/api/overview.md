# API Overview

| Property | Value |
|----------|-------|
| Base URL (dev) | `http://localhost:3001` |
| Base URL (prod) | `https://api.glide.study` |
| Content-Type | `application/json` |
| Auth | Bearer Token (Firebase ID) |

## Authentication

```http
Authorization: Bearer <firebase-id-token>
```

Get token:
```javascript
const token = await auth.currentUser.getIdToken();
```

## Public Endpoints

No auth required:
- `POST /auth/register`
- `POST /auth/validate-canvas-credentials`
- `POST /auth/send-code`
- `POST /auth/verify-code`
- `POST /api/feedback`
- `GET /health`

## Response Format

**Success:**
```json
{
  "status": "complete",
  "source": "database",
  "data": { ... },
  "timing": { "totalTimeMs": 245 }
}
```

**Error:**
```json
{
  "status": "error",
  "error": "Error message"
}
```

## Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Bad Request |
| 401 | Unauthorized |
| 404 | Not Found |
| 500 | Server Error |
