# Glide Documentation

## Quick Navigation

| Section | Description |
|---------|-------------|
| [Architecture](./architecture/) | System design, data flow, caching |
| [Backend](./backend/) | Express.js API server |
| [Frontend](./frontend/) | Next.js application |
| [API Reference](./api/) | Endpoint documentation |
| [Database](./database/) | Firestore schemas |

## What is Glide?

A modern Canvas LMS dashboard with:

- Sub-second load times via intelligent caching
- 40+ study tools (flashcards, quizzes, AI assistant)
- Full Canvas integration
- Google Workspace sync

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind |
| Backend | Express.js 5, Node.js |
| Database | Firebase Firestore |
| Auth | Firebase Authentication |
| External | Canvas LMS, Google APIs, Twilio |

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment
cp .env.example .env

# Start development
npm run dev
```

See [Backend Config](./backend/configuration.md) and [Frontend Config](./frontend/configuration.md) for environment variables.
