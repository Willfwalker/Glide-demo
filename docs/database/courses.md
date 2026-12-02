# Course Schemas

## Courses

Path: `/users/{uid}/courses/{courseId}`

```typescript
interface Course {
  id: string;
  name: string;
  code: string;
  term?: { id: string; name: string };
  status: 'active' | 'past' | 'deleted';
  enrollmentState: string;
  instructors?: string[];
  grade?: {
    currentScore?: number;
    currentGrade?: string;
  };
}
```

## Favorites

Path: `/users/{uid}/favorites/{courseId}`

```typescript
interface Favorite {
  courseId: string;
  color: string;          // "#3b82f6"
  displayName?: string;
  addedAt: Timestamp;
  autoAdded: boolean;
}
```

## Removed Courses

Path: `/users/{uid}/removed_courses/{courseId}`

```typescript
interface RemovedCourse {
  courseId: string;
  removedAt: Timestamp;
}
```

## Materials

Path: `/users/{uid}/materials/{courseId}`

```typescript
interface Materials {
  courseId: string;
  files: MaterialFile[];
  folders: MaterialFolder[];
  lastFetched: Timestamp;
}
```
