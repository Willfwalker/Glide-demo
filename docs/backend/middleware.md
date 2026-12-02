# Middleware

Request processing middleware.

## auth.js

Firebase token verification:

```javascript
const authMiddleware = async (req, res, next) => {
  const token = req.headers.authorization?.split('Bearer ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token' });
  }

  const decoded = await auth.verifyIdToken(token);
  req.user = { uid: decoded.uid, email: decoded.email };
  next();
};
```

## cors.js

Allowed origins:
- `localhost:3000`, `localhost:3002`
- `https://glide.study`
- `*.vercel.app`

## logging.js

Winston-based logging:
- HTTP request/response logs
- Error tracking with stack traces
- Request ID tracing
- Sensitive field redaction

## upload.js

Multer file upload:
- Memory storage
- 100MB limit
- Max 10 files
