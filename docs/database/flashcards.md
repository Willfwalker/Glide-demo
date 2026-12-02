# Flashcard Schema

## Flashcard Sets

Path: `/users/{uid}/flashcard-sets/{setId}`

```typescript
interface FlashcardSet {
  id: string;
  name: string;
  description?: string;
  courseId?: string;
  courseName?: string;

  cards: FlashcardCard[];

  visibility: 'private' | 'link' | 'public';
  shareCode?: string;
  sharedAt?: Timestamp;

  cardCount: number;
  masteredCount: number;

  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastStudiedAt?: Timestamp;
}

interface FlashcardCard {
  id: string;
  front: string;
  back: string;
  mastered: boolean;
  timesStudied: number;
  lastStudiedAt?: Timestamp;
  createdAt: Timestamp;
}
```

## Bibliography

Path: `/users/{uid}/bibliography/{bibliographyId}`

```typescript
interface Bibliography {
  id: string;
  name: string;
  citations: Citation[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface Citation {
  id: string;
  format: 'APA' | 'MLA' | 'Chicago' | 'Harvard';
  formattedCitation: string;
  metadata: {
    title: string;
    authors?: string[];
    url?: string;
  };
}
```
