# Performance

Optimization strategies used in Glide.

## Performance Targets

| Metric | Target | Typical |
|--------|--------|---------|
| Dashboard load (cached) | < 500ms | 200-400ms |
| Dashboard load (fresh) | < 8s | 3-5s |
| Course page load | < 600ms | 400-600ms |

## Key Optimizations

### 1. Ultra-Optimized Assignments

93.7% speed improvement through parallel fetching:

```javascript
// Parallel instead of sequential
const assignments = await Promise.all(
  courses.map(course => getAssignments(course.id))
);
```

### 2. Request Deduplication

Prevents duplicate Canvas API calls:

```javascript
const inFlightRequests = new Map();

async function dedupedFetch(key, fetcher) {
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }
  const promise = fetcher();
  inFlightRequests.set(key, promise);
  return promise;
}
```

### 3. Background Preloading

Course pages preload assignment details:

```javascript
// After initial load
assignments.forEach(a => {
  getAssignmentDetails(courseId, a.id); // Non-blocking
});
```

### 4. Simultaneous Loading

Dashboard loads all sections in parallel with coordinated reveal.
