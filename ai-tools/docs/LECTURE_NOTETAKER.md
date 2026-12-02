# Lecture Notetaker

A full-stack audio processing pipeline that transcribes lecture audio and generates AI-powered study notes using Groq Whisper and Gemini AI.

## Features

- **Audio Transcription**: Transcribe audio files up to 500MB using Groq Whisper API
- **Large File Handling**: Automatic splitting of files >20MB into 20MB chunks via FFmpeg
- **AI Note Generation**: Generate structured study notes using Gemini AI
- **Background Processing**: Transcription returns immediately, notes generate asynchronously
- **Google Drive Integration**: Save formatted notes to Google Drive as documents
- **Real-time Progress**: Track processing status with detailed progress updates
- **Live Recording**: Record lectures directly in the browser

## Architecture

```
Frontend (Next.js)
    │
    ├── /study-center/lecture-summarizer  → Upload/record audio
    └── /study-center/lecture-notes       → View notes history
         │
         ▼
AI Tools API (Express.js)
    │
    ├── Groq Whisper API  → Audio transcription
    ├── Gemini AI         → Note generation
    └── Firebase          → Data persistence
         │
         ▼
ExpressJS Backend
    │
    └── Google Drive API  → Document storage
```

## API Endpoints

### 1. Process Audio

**POST** `/api/lecture-notes/process-audio`

Upload and transcribe an audio file. Notes are generated in the background.

**Request (multipart/form-data):**
```
audio: File (MP3, WAV, M4A, FLAC, OGG, AAC, WMA, WebM) - max 500MB
courseId: string (required)
courseName: string (required)
lectureTitle: string (optional)
```

**Response:**
```json
{
  "success": true,
  "jobId": "lecture_1734000000000_abc123",
  "transcript": "Full transcribed text...",
  "notes": {
    "title": "Lecture Notes - filename",
    "date": "12/9/2024",
    "time": "10:30:00 AM",
    "metadata": {
      "originalFile": "lecture.mp3",
      "duration": 3600,
      "language": "en",
      "transcriptionLength": 45000,
      "processedAt": "2024-12-09T10:30:00.000Z"
    }
  },
  "metadata": {
    "duration": 3600,
    "language": "en",
    "wordCount": 7500
  },
  "message": "Transcription complete - ready for notes generation"
}
```

### 2. Generate Notes

**POST** `/api/lecture-notes/generate`

Generate structured notes from a transcript.

**Request:**
```json
{
  "transcript": "Full lecture transcript text",
  "title": "Lecture title",
  "options": {
    "includeKeyPoints": true,
    "includeSummary": true,
    "includeDetailedNotes": true,
    "includeQuestions": true,
    "maxKeyPoints": 8,
    "summaryLength": "medium"
  }
}
```

**Response:**
```json
{
  "title": "Generated or provided title",
  "tldr": "2-3 sentence summary",
  "summary": "Comprehensive overview (400+ words)",
  "keyPoints": ["Key concept 1", "Key concept 2"],
  "studyQuestions": ["Understanding question 1", "Application question 2"],
  "definitions": [
    { "term": "Term", "definition": "Definition with context" }
  ],
  "examples": [
    { "title": "Example", "description": "Details", "significance": "Why it matters" }
  ],
  "insights": [
    { "insight": "Important point", "significance": "Impact on understanding" }
  ],
  "connections": [
    { "concepts": ["A", "B"], "relationship": "How they relate" }
  ],
  "quickReview": ["Takeaway 1", "Takeaway 2"],
  "contentAnalysis": {
    "subjectArea": "Computer Science",
    "contentType": "conceptual",
    "complexityLevel": "intermediate",
    "mainThesis": "Central argument"
  },
  "generatedBy": "Gemini AI (Adaptive)"
}
```

### 3. Get Job Status

**GET** `/api/lecture-notes/jobs/:jobId/status`

Get detailed status of a processing job.

**Response:**
```json
{
  "success": true,
  "jobId": "lecture_1734000000000_abc123",
  "status": {
    "stage": "ready",
    "progress": 100,
    "notesStatus": "completed",
    "progressSteps": [
      { "step": "starting", "label": "Initializing", "completed": true },
      { "step": "transcribing", "label": "Transcribing Audio", "completed": true },
      { "step": "generating", "label": "Generating Notes", "completed": true },
      { "step": "ready", "label": "Notes Ready", "current": true }
    ],
    "isComplete": true,
    "notesReady": true,
    "generatedNotes": { ... }
  }
}
```

**Stages:**
| Stage | Progress | Description |
|-------|----------|-------------|
| `starting` | 0% | Initializing processing |
| `transcribing` | 10% | Sending audio to Groq Whisper |
| `generating` | 60% | Generating AI notes in background |
| `ready` | 100% | Notes ready for viewing |
| `saved` | 100% | Saved to Google Drive |
| `error` | - | Processing failed |

### 4. Get Notes History

**GET** `/api/lecture-notes/history`

Get user's lecture notes history.

**Query Parameters:**
- `courseId` (optional): Filter by course
- `limit` (optional): Max results (default: 50)

**Response:**
```json
{
  "success": true,
  "notes": [
    {
      "id": "lecture_123",
      "title": "Lecture Notes - Topic",
      "courseId": "course_abc",
      "courseName": "Course Name",
      "metadata": {
        "duration": 3600,
        "wordCount": 7500
      },
      "createdAt": "2024-12-09T10:30:00.000Z"
    }
  ],
  "count": 1
}
```

### 5. Save to Google Drive

**POST** `/api/lecture-notes/save-to-drive`

Save completed notes to Google Drive as a formatted document.

**Request:**
```json
{
  "jobId": "lecture_1734000000000_abc123",
  "courseId": "course_abc",
  "courseName": "Course Name"
}
```

**Response:**
```json
{
  "success": true,
  "jobId": "lecture_1734000000000_abc123",
  "googleDrive": {
    "success": true,
    "documentId": "google_doc_id",
    "documentUrl": "https://docs.google.com/document/d/..."
  }
}
```

### 6. Delete Job

**DELETE** `/api/lecture-notes/jobs/:jobId`

Delete a lecture job and associated data.

**Response:**
```json
{
  "success": true,
  "jobId": "lecture_1734000000000_abc123",
  "deletedFromJobs": true,
  "deletedFromNotes": true
}
```

## Firebase Data Structure

### Collection: `users/{uid}/lectureJobs`

Tracks processing status during transcription and note generation.

```javascript
{
  jobId: "lecture_1734000000000_abc123",
  stage: "ready",              // starting | transcribing | generating | ready | saved | error
  progress: 100,               // 0-100
  notesStatus: "completed",    // generating | completed | failed

  courseId: "course_abc",
  courseName: "Course Name",
  fileName: "lecture.mp3",

  transcription: {
    text: "Full transcript text",
    language: "en",
    duration: 3600,
    segments: [{ start, end, text }]
  },

  notes: {
    title: "Lecture Notes - Topic",
    date: "12/9/2024",
    time: "10:30:00 AM",
    metadata: { ... }
  },

  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Collection: `users/{uid}/lectureNotes`

Stores final lecture notes metadata and generated notes.

```javascript
{
  id: "lecture_1734000000000_abc123",
  jobId: "lecture_1734000000000_abc123",
  title: "Lecture Notes - Topic",
  courseId: "course_abc",
  courseName: "Course Name",

  metadata: {
    duration: 3600,
    language: "en",
    wordCount: 7500
  },

  generatedNotes: {
    title, tldr, summary, keyPoints[], studyQuestions[],
    definitions[], examples[], insights[], connections[],
    quickReview[], contentAnalysis
  },

  status: "completed",
  createdAt: Timestamp,
  updatedAt: Timestamp,
  notesGeneratedAt: Timestamp
}
```

## Processing Pipeline

```
1. UPLOAD
   └── Validate file (format, size ≤500MB)

2. TRANSCRIPTION (Groq Whisper)
   ├── If file >20MB: Split into 20MB chunks via FFmpeg
   ├── Send to Groq API (whisper-large-v3-turbo)
   ├── Combine chunk transcriptions
   └── Return transcript immediately

3. BACKGROUND GENERATION (Gemini AI)
   ├── Build pedagogical prompt
   ├── Call Gemini 1.5 Flash
   ├── Parse structured JSON response
   ├── Save to lectureNotes collection
   └── Update job status to "ready"

4. OPTIONAL: GOOGLE DRIVE SAVE
   └── Create formatted Google Doc
```

## External Services

| Service | Purpose | Model/Endpoint |
|---------|---------|----------------|
| Groq Whisper | Audio transcription | `whisper-large-v3-turbo` (216x real-time) |
| Gemini AI | Note generation | `gemini-1.5-flash` |
| Google Drive | Document storage | Docs API |

## Environment Variables

```bash
# Required
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key

# Firebase (configured in config/firebase.js)
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_CLIENT_EMAIL=your_client_email
FIREBASE_PRIVATE_KEY=your_private_key

# Backend URL for Google Drive integration
EXPRESSJS_BACKEND_URL=http://localhost:3001
```

## File Structure

```
ai-tools/
├── controllers/
│   └── lectureNotesController.js    # HTTP request handlers
├── routes/
│   └── lectureNotesRoutes.js        # Route definitions
├── services/
│   ├── lectureNotesService.js       # Core transcription & note generation
│   ├── audioSplitterService.js      # FFmpeg audio splitting
│   └── firebaseService.js           # Firebase operations
└── docs/
    └── LECTURE_NOTETAKER.md         # This file

frontend/
├── src/app/study-center/
│   ├── lecture-summarizer/page.tsx  # Upload/record UI
│   └── lecture-notes/page.tsx       # Notes history viewer
└── src/services/
    └── lectureNotesService.js       # Frontend API client
```

## Supported Audio Formats

- MP3 (`audio/mpeg`)
- WAV (`audio/wav`)
- M4A (`audio/mp4`)
- FLAC (`audio/flac`)
- OGG (`audio/ogg`)
- AAC (`audio/aac`)
- WMA (`audio/x-ms-wma`)
- WebM (`audio/webm`)

## Limitations

- Maximum file size: 500MB
- Files >20MB are automatically split into 20MB chunks (may take longer)
- Transcription timeout: 5 minutes per chunk
- English language optimized (other languages supported but less tested)

## Error Handling

The service provides user-friendly error messages:

```javascript
// File too large
"File too large: 600MB. Maximum size is 500MB."

// Unsupported format
"Unsupported audio format: video/mp4"

// Transcription timeout
"Audio processing timed out. Try a shorter file."

// API rate limit
"Service temporarily busy. Please try again in a few seconds."
```

## Testing

```bash
# Test transcription endpoint
curl -X POST http://localhost:3002/api/lecture-notes/process-audio \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "audio=@lecture.mp3" \
  -F "courseId=course_123" \
  -F "courseName=My Course"

# Test notes generation
curl -X POST http://localhost:3002/api/lecture-notes/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "transcript": "Your transcript text here...",
    "title": "Lecture Title"
  }'

# Check job status
curl http://localhost:3002/api/lecture-notes/jobs/lecture_123/status \
  -H "Authorization: Bearer YOUR_TOKEN"
```
