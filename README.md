# Glide

A modern Canvas LMS dashboard that makes your academic life easier.

## What is Glide?

Glide provides a fast, clean interface for accessing your Canvas courses, assignments, and announcements. It caches data locally for sub-second load times while staying in sync with Canvas.

## Features

- **Dashboard** — See all your courses, upcoming assignments, and announcements at a glance
- **Course Pages** — View assignments, grades, and announcements for each course
- **Quiz Support** — Take Canvas quizzes directly in Glide with full question type support
- **Fast Loading** — Database-first architecture means pages load in ~200-400ms
- **Smart Caching** — Data stays fresh with 30-minute cache windows and background refresh

## Tech Stack

| Layer    | Technology                    |
|----------|-------------------------------|
| Frontend | Next.js, React, TypeScript    |
| Backend  | Express.js, Node.js           |
| Database | Firebase Firestore            |
| Auth     | Firebase Authentication       |
| External | Canvas LMS API                |

## Getting Started

### Prerequisites

- Node.js 18+
- Firebase project with Firestore enabled
- Canvas LMS API token

### Setup

1. Clone the repository
   ```bash
   git clone https://github.com/your-username/glide.git
   cd glide
   ```

2. Install dependencies
   ```bash
   npm install
   ```

3. Configure environment variables
   ```bash
   cp .env.example .env
   # Edit .env with your Firebase and Canvas credentials
   ```

4. Start development servers
   ```bash
   npm run dev
   ```

## Project Structure

```
glide/
├── frontend/          # Next.js app
│   ├── src/
│   │   ├── app/       # Pages and routes
│   │   ├── components/# React components
│   │   └── services/  # API client functions
├── backend/           # Express.js server
│   ├── controllers/   # Route handlers
│   ├── middleware/    # Auth and utilities
│   └── services/      # Canvas API and Firebase
└── functions/         # Firebase Cloud Functions
```

## API Overview

| Endpoint                          | Description                    |
|-----------------------------------|--------------------------------|
| `GET /api/courses/current`        | User's current courses         |
| `GET /api/assignments/upcoming`   | Upcoming assignments           |
| `GET /api/announcements/recent`   | Recent announcements           |
| `GET /api/courses/:id/assignments`| Assignments for a course       |
| `GET /api/courses/:id/quizzes/:id`| Quiz details and questions     |

## How It Works

```
Request → Auth → Check Cache Freshness
                      ↓
         ┌───────────────────────────┐
         │ Fresh?                    │
         │  Yes → Return from DB     │ (~200ms)
         │  No  → Fetch from Canvas  │ (~3-8s)
         │        → Store in DB      │
         │        → Return response  │
         └───────────────────────────┘
```

## License

MIT
