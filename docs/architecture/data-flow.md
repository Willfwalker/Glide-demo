# Data Flow

How data moves through Glide.

## Fast Path (Cached Data)

When data is fresh (< 30 minutes old):

```
Request → Auth → Controller → Check Freshness → YES → Return from Firestore (~200ms)
```

## Slow Path (Canvas Refresh)

When data is stale:

```
Request → Auth → Controller → Check Freshness → NO
                                                 ↓
                              Fetch from Canvas API (~3-8s)
                                                 ↓
                              Store in Firestore with metadata
                                                 ↓
                              Return to client
```

## Background Refresh

Triggered when data expires within 5 minutes:

```
Request → Return cached data immediately
              ↓
          Background: Fetch Canvas → Store → Update cache
```

## Dashboard Loading

All sections load in parallel:

```javascript
const [courses, assignments, announcements] = await Promise.all([
  getCurrentCoursesData(),
  getUpcomingAssignmentsData(10),
  getRecentAnnouncementsData(5)
]);
```
