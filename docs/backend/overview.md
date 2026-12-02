# Backend Overview

| Property | Value |
|----------|-------|
| Framework | Express.js 5.1.0 |
| Port | 3001 (dev) |
| Deployment | Vercel (serverless) |
| Entry Point | `server.js` |

## Project Structure

```
expressjs-backend/
├── config/              # Firebase, env, logger setup
├── controllers/         # Request handlers (32 files)
├── services/            # Business logic (12 files)
├── middleware/          # Auth, CORS, logging, upload
├── routes/              # Route definitions (27 files)
├── utils/               # Utility functions
└── server.js            # App entry point
```

## Running Locally

```bash
cd expressjs-backend
npm install
npm run dev
```

## Health Check

```bash
curl http://localhost:3001/health
```
