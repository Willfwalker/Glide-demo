# Security Rules

## Firestore Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users own their data
    match /users/{userId} {
      allow read, write: if request.auth.uid == userId;

      match /{subcollection}/{document=**} {
        allow read, write: if request.auth.uid == userId;
      }
    }

    // Shared flashcards (read-only)
    match /users/{userId}/flashcard-sets/{setId} {
      allow read: if resource.data.visibility in ['public', 'link'];
    }

    // Public collections
    match /waitlist/{document} {
      allow create: if true;
    }

    match /feedback/{document} {
      allow create: if true;
    }
  }
}
```

## Required Indexes

```
users/{uid}/assignments:
  courseId (ASC), due_at (ASC)

users/{uid}/announcements:
  courseId (ASC), posted_at (DESC)

users/{uid}/flashcard-sets:
  visibility (ASC), shareCode (ASC)

users/{uid}/courses:
  status (ASC), name (ASC)
```

## Best Practices

1. Always include `createdAt`, `updatedAt`
2. Use `FieldValue.serverTimestamp()`
3. Encrypt API keys and tokens
4. Keep documents under 1MB
5. Create indexes for query patterns
