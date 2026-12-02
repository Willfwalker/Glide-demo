# Google Endpoints

All endpoints require auth.

## OAuth

```http
GET /api/google/auth-url
GET /api/google/oauth-status
DELETE /api/google/oauth-tokens
```

## Google Docs

```http
POST /api/google/docs/assignment
POST /api/google/docs/notes
POST /api/google/docs/guided-notes
POST /api/google/docs/study-guide
POST /api/google/docs/outline
```

Request:
```json
{
  "courseId": "12345",
  "title": "Document Title",
  "content": "..."
}
```

## Google Drive

```http
GET /api/google/drive/folders
POST /api/google/upload-file
POST /api/google/upload-files
```

## Google Calendar

```http
POST /api/calendar/google/events
POST /api/calendar/google/events/day
PUT /api/calendar/google/events/:eventId
DELETE /api/calendar/google/events/:eventId
GET /api/calendar/google/access
POST /api/calendar/google/sync
```
