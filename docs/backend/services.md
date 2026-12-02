# Services

Business logic and external API integrations.

## Core Services

### firebaseService.js

Firestore database operations:

```javascript
storeCanvasCredentials(uid, credentials)
getCanvasCredentials(uid)
storeCourses(uid, courses)
getCourses(uid)
storeUserName(uid, name, email, phone)
getCurrentCoursesFromDB(uid)
```

### canvasService.js

Canvas LMS API wrapper:

```javascript
getUserInfo(apiKey, canvasUrl)
getCourses(apiKey, canvasUrl)
getCourseAssignments(apiKey, canvasUrl, courseId)
getGrades(apiKey, canvasUrl, courseId)
getAnnouncements(apiKey, canvasUrl, contextCodes)
```

Features: request deduplication, auto pagination, error retries.

### cacheService.js

Multi-tier caching:

```javascript
getCachedOrFetch(key, segment, fetcher)
invalidateCache(segment)
invalidateSpecificCache(segment, key)
```

## External Services

| Service | Purpose |
|---------|---------|
| `googleService.js` | Docs, Drive, OAuth |
| `googleCalendarService.js` | Calendar sync |
| `calendarSearchService.js` | Schedule searching |
| `baseGeminiService.js` | AI features |
