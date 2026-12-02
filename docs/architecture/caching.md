# Caching Strategy

Glide uses multi-tier caching for sub-second response times.

## Cache Tiers

### Tier 1: In-Memory (Node-Cache)
- Fastest access (~1ms)
- Request deduplication
- TTL: 1-5 minutes

### Tier 2: Firestore
- Persistent storage
- Shared across instances
- TTL: 30 minutes

### Tier 3: Canvas API
- Source of truth
- Rate-limited
- Response time: 3-8 seconds

## Cache Segments

| Segment | TTL | Purpose |
|---------|-----|---------|
| `credentials` | 30 min | Canvas API credentials |
| `courses` | 5-10 min | Course list |
| `assignments` | 5 min | Assignment data |
| `announcements` | 30 min | Course announcements |
| `dashboard` | 5 min | Aggregated data |

## Freshness Metadata

Each cached collection includes:

```javascript
{
  _metadata: {
    lastSyncedAt: Timestamp,      // When fetched
    dataFreshUntil: Timestamp,    // Expiry time
    source: "canvas_api"
  }
}
```

## Freshness Check

```javascript
const isDataFresh = (metadata) => {
  if (!metadata?.dataFreshUntil) return false;
  return metadata.dataFreshUntil.toDate() > new Date();
};
```
