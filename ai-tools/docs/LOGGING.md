# AI Tools Logging System

## Overview

The AI Tools server now includes a comprehensive logging system that tracks all Gemini API interactions, request/response patterns, and performance metrics. This system provides detailed insights into AI tool usage, including input/output sizes, token estimation, and performance monitoring.

## Features

### 🔍 Gemini API Logging
- **Input/Output Size Tracking**: Measures text size in bytes and characters
- **Token Estimation**: Approximates token usage for cost analysis
- **Performance Monitoring**: Tracks request duration and success rates
- **Error Tracking**: Detailed error logging with context
- **Analytics Integration**: Automatic logging to analytics service

### 📊 Request Logging
- **Request/Response Tracking**: Complete HTTP request lifecycle monitoring
- **User Activity Monitoring**: Track user interactions across all endpoints
- **Performance Metrics**: Response times and data sizes
- **Error Detection**: Automatic error categorization and logging

### 📈 Analytics Integration
- **Real-time Analytics**: Automatic logging to analytics service
- **Usage Metrics**: Detailed usage statistics per tool and user
- **Performance Insights**: Response times and success rates
- **Error Reporting**: Comprehensive error tracking and reporting

## Components

### GeminiLogger (`services/geminiLogger.js`)
Main logging service for Gemini API interactions:

```javascript
const geminiLogger = require('./services/geminiLogger');

// Log request start
const requestLog = geminiLogger.logRequestStart(prompt, options, userId, toolName);

// Log successful completion
await geminiLogger.logRequestComplete(requestLog, response, metadata);

// Log error
await geminiLogger.logRequestError(requestLog, error);
```

### RequestLogger (`middleware/requestLogger.js`)
Express middleware for HTTP request logging:

```javascript
const requestLogger = require('./middleware/requestLogger');

// Apply to all routes
app.use(requestLogger.createMiddleware({
  logBody: true,
  logHeaders: false,
  logQuery: true,
  maxBodySize: 1000
}));
```

### BaseGeminiService (`services/baseGeminiService.js`)
Enhanced base service with automatic logging:

```javascript
// All Gemini services inherit enhanced logging
const text = await this.generateContent(prompt, options, userId, toolName);
```

## API Endpoints

### Logging Status
```
GET /api/logging/status
```
Returns current logging system status and statistics.

### Gemini Usage Summary
```
GET /api/logging/gemini-usage?hours=24
```
Returns Gemini API usage summary for specified time period.

### Test Logging System
```
POST /api/logging/test
Body: { "testType": "basic" | "full" }
```
Tests the logging system functionality.

### Logging Configuration
```
GET /api/logging/config
```
Returns current logging configuration and settings.

## Logged Metrics

### Gemini API Metrics
- **Request ID**: Unique identifier for each request
- **Timestamp**: Request start time
- **User ID**: User making the request
- **Tool Name**: AI tool being used
- **Model**: Gemini model version
- **Input Size**: Prompt size in bytes and characters
- **Output Size**: Response size in bytes and characters
- **Token Estimation**: Estimated input/output tokens
- **Duration**: Request processing time
- **Success/Error Status**: Request outcome
- **Error Details**: Error messages and types

### Request Metrics
- **Request ID**: Unique request identifier
- **Method**: HTTP method (GET, POST, etc.)
- **URL**: Request endpoint
- **User ID**: Authenticated user
- **IP Address**: Client IP
- **User Agent**: Client browser/app
- **Duration**: Request processing time
- **Status Code**: HTTP response status
- **Data Size**: Response payload size

## Log Output Examples

### Gemini Request Log
```
[GEMINI REQUEST] gemini_session_1234_1 {
  userId: 'user123',
  toolName: 'flashcards',
  model: 'gemini-2.5-flash',
  inputSize: '2048 bytes',
  inputLength: '2048 chars',
  estimatedTokens: 512,
  timestamp: '2024-01-15T10:30:00.000Z'
}
```

### Gemini Response Log
```
[GEMINI RESPONSE] gemini_session_1234_1 {
  userId: 'user123',
  toolName: 'flashcards',
  duration: '3500ms',
  inputSize: '2048 bytes',
  outputSize: '1536 bytes',
  totalSize: '3584 bytes',
  inputTokens: 512,
  outputTokens: 384,
  totalTokens: 896,
  success: true
}
```

### Request Log
```
[REQUEST COMPLETE] req_session_5678_1 {
  method: 'POST',
  url: '/api/flashcards/generate',
  statusCode: 200,
  duration: '4200ms',
  userId: 'user123',
  dataSize: '2048 bytes'
}
```

## Configuration

### Environment Variables
```bash
# Analytics integration
ANALYTICS_SERVER_URL=http://localhost:3003

# Logging level
LOG_LEVEL=info

# Development/Production mode
NODE_ENV=production
```

### Middleware Options
```javascript
requestLogger.createMiddleware({
  logBody: true,          // Log request body
  logHeaders: false,      // Log request headers
  logQuery: true,         // Log query parameters
  logParams: true,        // Log route parameters
  maxBodySize: 1000,      // Max body size to log
  excludePaths: ['/health'] // Paths to exclude from logging
})
```

## Integration with Services

### Updated Services
The following services now include enhanced Gemini logging:
- **FlashcardService**: Flashcard generation tracking
- **StudyGuideService**: Study guide creation monitoring
- **LectureNotesService**: Lecture processing analytics
- **BaseGeminiService**: Foundation for all AI services

### Service Integration Pattern
```javascript
class MyAIService extends BaseGeminiService {
  async generateContent(documents, options, userId) {
    const prompt = this.createPrompt(documents, options);
    
    // Automatic logging via base service
    const response = await this.generateContent(
      prompt, 
      options, 
      userId, 
      'my-ai-tool'
    );
    
    return this.parseResponse(response);
  }
}
```

## Analytics Dashboard Integration

All logged data is automatically sent to the analytics service for:
- **Usage Dashboards**: Visual analytics in the analytics dashboard
- **Performance Monitoring**: Track response times and success rates
- **Cost Analysis**: Token usage and API cost estimation
- **Error Analysis**: Error patterns and troubleshooting

## Troubleshooting

### Common Issues

1. **Analytics Integration Failing**
   - Check `ANALYTICS_SERVER_URL` environment variable
   - Verify analytics server is running
   - Check network connectivity

2. **Missing Request IDs**
   - Ensure request logger middleware is properly configured
   - Check middleware order in server setup

3. **Incomplete Gemini Logs**
   - Verify services extend `BaseGeminiService`
   - Check that `generateContent` method is used correctly

### Debug Endpoints
- `GET /api/logging/status` - Check system status
- `POST /api/logging/test` - Test logging functionality
- `GET /api/logging/config` - View current configuration

## Performance Impact

The logging system is designed to be:
- **Non-blocking**: Analytics calls don't block main functionality
- **Lightweight**: Minimal performance overhead
- **Fault-tolerant**: Logging failures don't affect core features
- **Efficient**: Optimized for high-throughput scenarios

## Future Enhancements

- **Log Aggregation**: Centralized log storage and querying
- **Real-time Monitoring**: Live dashboards and alerts
- **Advanced Analytics**: Machine learning insights
- **Cost Optimization**: Automated cost analysis and recommendations
