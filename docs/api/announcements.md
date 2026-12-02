# Announcement Endpoints

All endpoints require auth.

## Get All Announcements

```http
GET /api/announcements
```

Query params:
- `status` - recent (default)
- `limit` - max results (default: 10)

## Get Course Announcements

```http
GET /api/courses/:courseId/announcements
```

## Discussions

```http
GET /api/courses/:courseId/discussions/topics
GET /api/courses/:courseId/discussions/:topicId/entries
GET /api/courses/:courseId/discussions/:topicId/view
```

### Create Entry

```http
POST /api/courses/:courseId/discussions/:topicId/entries
```

```json
{ "message": "<p>Discussion content...</p>" }
```

### Reply

```http
POST /api/courses/:courseId/discussions/:topicId/entries/:entryId/replies
```
