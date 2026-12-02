# System Overview

Glide uses a **hybrid two-phase architecture** balancing performance with data completeness.

## Core Principles

1. **Database-First**: Serve cached data immediately, refresh in background
2. **Progressive Loading**: Show content as it becomes available
3. **Graceful Degradation**: Fall back to Canvas API when cache is stale
4. **Parallel Processing**: Fetch multiple data types concurrently

## Service Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                 │
│                    (Next.js + React)                            │
│                       Port 3000                                 │
└─────────────────────────────┬───────────────────────────────────┘
                              │ HTTPS
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      EXPRESS.JS BACKEND                          │
│                         Port 3001                               │
│                                                                 │
│   Middleware → Controllers → Services → External APIs           │
└─────────────────────────────┬───────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
   ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
   │  Firestore  │     │ Canvas LMS  │     │ Google APIs │
   └─────────────┘     └─────────────┘     └─────────────┘
```

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Backend | Express.js 5, Node.js |
| Database | Firebase Firestore |
| Auth | Firebase Authentication |
| External | Canvas LMS, Google Workspace, Twilio |
