# Study Tools Endpoints

All endpoints require auth.

## Citations

```http
POST /api/citations/extract-metadata
POST /api/citations/generate
POST /api/citations/save
GET /api/citations/saved
```

Extract metadata:
```json
{ "url": "https://example.com/article" }
```

Generate:
```json
{ "metadata": {...}, "format": "APA" }
```

## Document Analyzer

```http
GET /api/document-analyzer/courses
GET /api/document-analyzer/courses/:courseId/documents
POST /api/document-analyzer/analyze
```

## Calendar Search

```http
POST /api/calendar-search/comprehensive
POST /api/calendar-search/canvas
```

```json
{
  "courseId": "12345",
  "searchType": "comprehensive"
}
```

## Outlines

```http
POST /api/outline/improve
GET /api/outline/saved
```

## Health Check

```http
GET /health
```

No auth required.
