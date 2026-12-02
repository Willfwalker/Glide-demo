# Assignment Endpoints

All endpoints require auth.

## Get Assignments

```http
GET /api/assignments
```

Query params:
- `status` - upcoming, past, all (default: upcoming)
- `limit` - max results
- `forceRefresh` - bypass cache

Response:
```json
{
  "assignments": [
    {
      "id": "67890",
      "name": "Homework 1",
      "due_at": "2024-10-15T23:59:59Z",
      "course_id": "12345",
      "points_possible": 100,
      "submission": {
        "submitted_at": null,
        "late": false,
        "missing": false
      }
    }
  ]
}
```

## Current Semester

```http
GET /api/assignments/current-semester
```

Faster endpoint for current semester only.

## Dashboard Data

```http
GET /api/combined-course-data
```

Returns courses, grades, and assignments in one request.
