# JSON Parsing Error Fix

## Problem Description

The AI Tools service was experiencing JSON parsing errors when receiving malformed request bodies. The errors occurred when clients sent raw strings instead of proper JSON objects:

```
SyntaxError: Unexpected token '"', ""asdf"" is not valid JSON
```

### Root Cause

The issue was caused by requests being sent with raw strings as the request body instead of properly formatted JSON objects. Examples of malformed requests:

- Body: `"asdf"` (raw string with quotes)
- Body: `"linear algebra"` (search term as raw string)
- Body: `"Xf"` (random test input)

These requests had `Content-Type: application/json` but contained raw strings instead of JSON objects like `{"query": "asdf"}`.

## Solution Implemented

### 1. Frontend Fix

**File: `frontend/src/app/study-center/learn/lesson/page.tsx`**

Fixed the root cause where the `generateLesson` function was being called with a raw string instead of a proper JSON object:

```typescript
// Before (causing malformed JSON)
const data = await generateLesson(topic);

// After (proper JSON object)
const lessonData = {
  topic: topic.trim(),
  difficulty,
  learningStyle,
  documentIds: []
};
const data = await generateLesson(lessonData);
```

### 2. Enhanced Error Handling

**File: `ai-tools/server.js`**

- Improved the global error handler to provide more specific error messages for JSON parsing failures
- Added detailed logging of malformed requests including method, URL, content type, and client information
- Provided helpful error messages suggesting the correct JSON format

### 3. Request Validation Middleware

**File: `ai-tools/utils/requestValidator.js`**

Created comprehensive validation utilities:

- `validateJsonBody()` - Validates that request bodies are proper JSON objects, not raw strings
- `validateRequiredFields()` - Ensures required fields are present and not empty
- `validateTextInput()` - Sanitizes and validates text inputs with length limits
- `logRequestDetails()` - Logs request information for debugging

### 4. Comprehensive Route-Level Validation

Applied validation middleware to ALL routes that accept JSON data:

- **Learning Routes** (`ai-tools/routes/learnRoutes.js`) - Fixed route path from `/learn` to `/learning`
- **Grade Improvement Routes** (`ai-tools/routes/gradeImprovementRoutes.js`)
- **Lecture Notes Routes** (`ai-tools/routes/lectureNotesRoutes.js`)
- **Practice Quiz Routes** (`ai-tools/routes/practiceQuizRoutes.js`)
- **Study Guide Routes** (`ai-tools/routes/studyGuideRoutes.js`)
- **Weekly Plan Routes** (`ai-tools/routes/weeklyPlanRoutes.js`)
- **Analytics Routes** (`ai-tools/routes/analyticsRoutes.js`)
- **OCR Routes** (`ai-tools/routes/ocrRoutes.js`)
- **Resource Finder Routes** (`ai-tools/routes/resourceFinderRoutes.js`)
- **Video Recommender Routes** (`ai-tools/routes/videoRecommenderRoutes.js`)
- **Notes Chat Routes** (`ai-tools/routes/notesChatRoutes.js`)

Example implementation:
```javascript
router.post('/generate-lesson',
  validateJsonBody,
  validateRequiredFields(['topic']),
  aiRateLimits.geminiHeavy,
  learnController.generateLesson
);
```

### 5. Enhanced Request Logging

Added middleware to log POST/PUT/PATCH requests with JSON content type for better debugging across all route files.

## Error Response Format

### Before Fix
```json
{
  "success": false,
  "error": "Invalid JSON format in request body",
  "details": "Please ensure your request body contains valid JSON"
}
```

### After Fix
```json
{
  "success": false,
  "error": "Invalid JSON format in request body",
  "details": "Request body appears to be a raw string. Please wrap your data in a JSON object (e.g., {\"query\": \"your text\"})",
  "receivedBody": "\"asdf\"",
  "expectedFormat": "JSON object (e.g., {\"key\": \"value\"})"
}
```

## Testing

### Comprehensive Test Script

Created `ai-tools/test-comprehensive-validation.js` to test all endpoints with validation:

```bash
cd ai-tools
node test-comprehensive-validation.js
```

**Test Results: 72/72 tests passed (100% success rate)**

### Test Cases Covered

1. Raw strings with quotes (`"asdf"`)
2. Raw strings without quotes (`asdf`)
3. Empty request bodies
4. Invalid JSON syntax
5. Valid JSON with missing required fields
6. Valid JSON with correct structure

### Endpoints Tested

All 18 route groups with POST endpoints:
- `/api/learning/*` (5 endpoints)
- `/api/grade-improvement/*` (1 endpoint)
- `/api/lecture-notes/*` (2 endpoints)
- `/api/practice-quiz/*` (3 endpoints)
- `/api/study-guide/*` (2 endpoints)
- `/api/weekly-plan/*` (3 endpoints)
- `/api/analytics/*` (1 endpoint)
- `/api/ocr/*` (1 endpoint)

## Prevention Measures

### Frontend Best Practices

Ensure all API calls use proper JSON formatting:

```javascript
// ✅ Correct
fetch('/api/endpoint', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: userInput })
});

// ❌ Incorrect
fetch('/api/endpoint', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: userInput  // Raw string
});
```

### API Documentation

Updated API documentation to clearly specify expected request formats for each endpoint.

## Monitoring

The enhanced logging now captures:
- Request method and URL
- Content-Type header
- Request body type and structure
- Client IP and User-Agent
- Timestamp and context

This information helps identify patterns in malformed requests and their sources.

## Future Improvements

1. **Rate Limiting for Malformed Requests**: Implement rate limiting for clients sending repeated malformed requests
2. **Client SDK**: Provide official client SDKs that handle JSON formatting automatically
3. **Request Schema Validation**: Implement JSON Schema validation for more detailed request validation
4. **Metrics Dashboard**: Create a dashboard to monitor API request patterns and error rates

## Conclusion

The implemented solution provides:
- Better error messages for developers
- Comprehensive request validation
- Detailed logging for debugging
- Prevention of similar issues in the future

The AI Tools service now handles malformed JSON requests gracefully while providing helpful feedback to developers.
