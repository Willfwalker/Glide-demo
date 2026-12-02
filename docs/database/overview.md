# Database Overview

| Property | Value |
|----------|-------|
| Database | Firebase Firestore |
| Type | NoSQL Document |
| Region | us-central1 |

## Key Principles

1. **User-Centric**: All data under user documents
2. **Freshness Tracking**: Metadata tracks sync times
3. **Denormalization**: Duplicate for fast reads
4. **Subcollections**: Related data nested

## Collection Structure

```
firestore/
├── users/{uid}/
│   ├── courses/
│   ├── assignments/
│   ├── announcements/
│   ├── favorites/
│   ├── flashcard-sets/
│   ├── materials/
│   ├── bibliography/
│   ├── settings/
│   └── google_tokens/
├── waitlist/
├── feedback/
└── demo_requests/
```

## Freshness Metadata

Each cached collection has `_metadata`:

```typescript
interface Metadata {
  lastSyncedAt: Timestamp;
  dataFreshUntil: Timestamp;  // +30 min
  source: 'canvas_api';
}
```

Check freshness:
```javascript
const isFresh = metadata.dataFreshUntil.toDate() > new Date();
```
