# Services

API client functions.

## api.js

Base client with auth:

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL
});

api.interceptors.request.use(async (config) => {
  const token = await auth.currentUser?.getIdToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

## flashcardSetsService.ts

Flashcard CRUD:

```typescript
createFlashcardSet(userId, set)
getFlashcardSet(userId, setId)
updateFlashcardSet(userId, setId, updates)
deleteFlashcardSet(userId, setId)
getSharedFlashcardSet(shareCode)
```

## learningAssistantService.ts

AI chat with streaming:

```typescript
chatWithLearningAssistant(
  messages: Message[],
  pageContext: PageContext,
  onChunk: (chunk: string) => void
)
```

## Other Services

| Service | Purpose |
|---------|---------|
| `assignmentService.js` | Assignment fetching |
| `quizService.ts` | Quiz management |
| `eventService.js` | Calendar events |
| `todoService.js` | Todo operations |
| `cacheService.js` | Local caching |
