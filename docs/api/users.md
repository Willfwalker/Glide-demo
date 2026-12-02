# User Endpoints

All endpoints require auth.

## Get Current User

```http
GET /api/user
```

Response:
```json
{
  "uid": "firebase-uid",
  "email": "user@example.com",
  "canvasUser": { "id": 12345, "name": "John" },
  "setupComplete": true
}
```

## User Name

```http
GET /api/user/name
POST /api/user/name
```

POST body:
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+15551234567"
}
```

## Delete Account

```http
DELETE /api/account
```

Deletes user and all associated data.

## Preferences

```http
GET /api/sidebar-preferences
PUT /api/sidebar-preferences

GET /api/study-center-favorites
PUT /api/study-center-favorites
POST /api/study-center-favorites/add
POST /api/study-center-favorites/remove
```
