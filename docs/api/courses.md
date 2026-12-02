# Course Endpoints

All endpoints require auth.

## Get Current Courses

```http
GET /api/courses/current
```

Query params:
- `forceRefresh` - bypass cache

Response:
```json
{
  "status": "complete",
  "source": "database",
  "courses": [
    {
      "id": "12345",
      "name": "Intro to CS",
      "code": "CS101",
      "term": "Fall 2024",
      "color": "#3b82f6"
    }
  ]
}
```

## Favorites

```http
GET /api/courses/favorites
POST /api/courses/favorites
DELETE /api/courses/favorites/:courseId
PATCH /api/courses/favorites/:courseId/color
PATCH /api/courses/favorites/:courseId/display-name
```

POST body:
```json
{
  "courseId": "12345",
  "color": "#8b5cf6",
  "displayName": "CS 101"
}
```

## Materials

```http
GET /api/classes/:classId/materials
GET /api/classes/:classId/materials/:materialId/download
GET /api/classes/:classId/materials/:materialId/view
```
