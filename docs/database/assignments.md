# Assignment Schema

## Assignments

Path: `/users/{uid}/assignments/{courseId}/{assignmentId}`

```typescript
interface Assignment {
  id: string;
  name: string;
  description?: string;
  courseId: string;
  courseName?: string;

  due_at?: string;
  unlock_at?: string;
  lock_at?: string;

  points_possible: number;
  grading_type: string;
  submission_types: string[];

  is_quiz_assignment: boolean;
  quiz_id?: string;

  submission?: {
    submitted_at?: string;
    late: boolean;
    missing: boolean;
    score?: number;
    grade?: string;
    workflow_state: string;
  };

  published: boolean;
}
```

## Announcements

Path: `/users/{uid}/announcements/{announcementId}`

```typescript
interface Announcement {
  id: string;
  title: string;
  message: string;
  posted_at: string;
  context_code: string;
  courseId: string;
  author?: {
    id: string;
    display_name: string;
  };
}
```
