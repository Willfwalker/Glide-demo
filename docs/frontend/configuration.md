# Configuration

Environment and setup.

## Environment Variables

```bash
# API Endpoints
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_AI_TOOLS_API_URL=http://localhost:3002

# Firebase
NEXT_PUBLIC_FIREBASE_API_KEY=your-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=123456789
NEXT_PUBLIC_FIREBASE_APP_ID=1:123456789:web:abc123
```

## Next.js Config

```typescript
// next.config.ts
const nextConfig = {
  output: 'standalone',
  images: {
    domains: ['instructure-uploads.s3.amazonaws.com']
  }
};
```

## TypeScript Paths

```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"]
    }
  }
}
```

## Build

```bash
npm run build
npm start
```
