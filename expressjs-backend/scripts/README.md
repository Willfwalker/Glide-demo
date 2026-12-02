# Analytics Scripts

This directory contains scripts for analyzing Glide's custom analytics data stored in Firebase Firestore.

## Available Scripts

### 1. Analytics Overview (`analytics-overview.js`)
**Purpose**: Provides a general overview of all analytics data

**Usage**:
```bash
# From project root
./scripts/analytics-overview.sh [days]

# Or directly
node expressjs-backend/scripts/analytics-overview.js [days]
```

**Examples**:
```bash
./scripts/analytics-overview.sh        # Last 7 days (default)
./scripts/analytics-overview.sh 30     # Last 30 days
```

**Shows**:
- Active users and login statistics
- AI tool usage summary
- Study tool performance overview
- Error analytics summary
- Device distribution
- Daily signups

---

### 2. AI Tool Analytics (`ai-tool-analytics.js`)
**Purpose**: Detailed analytics for AI tool usage

**Usage**:
```bash
./scripts/ai-tool-analytics.sh [tool-name] [days]
```

**Examples**:
```bash
./scripts/ai-tool-analytics.sh                    # All tools, last 7 days
./scripts/ai-tool-analytics.sh flashcards         # Flashcards only, last 7 days
./scripts/ai-tool-analytics.sh flashcards 30      # Flashcards, last 30 days
./scripts/ai-tool-analytics.sh 14                 # All tools, last 14 days
```

**Shows**:
- Usage counts by tool
- Success/failure rates
- Average duration per tool
- Top users
- Daily usage trends

**Supports CSV export**: Yes

---

### 3. Study Tool Analytics (`study-tool-analytics.js`)
**Purpose**: Performance metrics for study tools

**Usage**:
```bash
./scripts/study-tool-analytics.sh [tool] [days]
```

**Tool options**: `flashcards`, `quizzes`, `notes`, `plans`

**Examples**:
```bash
./scripts/study-tool-analytics.sh                 # All tools, last 7 days
./scripts/study-tool-analytics.sh flashcards      # Flashcards only
./scripts/study-tool-analytics.sh quizzes 30      # Quizzes, last 30 days
```

**Shows**:
- **Flashcards**: Sessions, cards studied, average duration
- **Quizzes**: Completion rates, average scores, duration
- **Notes**: Generation counts, success rates, note types
- **Weekly Plans**: Plans created, completion rates

---

### 4. Error Analytics (`error-analytics.js`)
**Purpose**: Analyzes application errors and issues

**Usage**:
```bash
./scripts/error-analytics.sh [days]
```

**Examples**:
```bash
./scripts/error-analytics.sh        # Last 7 days
./scripts/error-analytics.sh 30     # Last 30 days
```

**Shows**:
- Total errors and affected users
- Errors by type
- Errors by endpoint
- Daily error trends
- Most common error messages
- Top affected users

**Supports CSV export**: Yes

---

### 5. Survey Results (`survey-results.js`)
**Purpose**: Analyzes patch notes survey responses

**Usage**:
```bash
# From project root
./scripts/survey-results.sh

# Or directly
node expressjs-backend/scripts/survey-results.js
```

**Shows**:
- Total responses
- Average rating
- Tools used breakdown
- Lecture notetaker interest
- User feedback

**Supports CSV export**: Yes

---

### 6. User Engagement Analytics (`user-engagement-analytics.js`)
**Purpose**: Analyzes how long users spend on the app

**Usage**:
```bash
# From project root
./scripts/user-engagement-analytics.sh [days]

# Or directly
node expressjs-backend/scripts/user-engagement-analytics.js [days]
```

**Examples**:
```bash
./scripts/user-engagement-analytics.sh        # Last 7 days (default)
./scripts/user-engagement-analytics.sh 30     # Last 30 days
```

**Shows**:
- Session analytics (total sessions, avg duration, total time)
- Time spent per user (avg, median, top users)
- Page engagement (top pages by time spent)
- Device usage breakdown
- Daily engagement trends

**Supports CSV export**: Yes

---

### 7. Daily Login Analytics (`daily-analytics.js`)
**Purpose**: Daily login analytics

**Usage**:
```bash
# From project root
./scripts/analytics.sh [date|start-date end-date]

# Or directly
node expressjs-backend/scripts/daily-analytics.js [date|start-date end-date]
```

**Examples**:
```bash
./scripts/analytics.sh                           # All time
./scripts/analytics.sh 2024-01-15                # Specific date
./scripts/analytics.sh 2024-01-01 2024-01-31     # Date range
```

**Shows**:
- Daily login counts
- User emails who logged in
- Login timestamps
- Date range summaries

---

### 8. Learning Assistant Analytics (`learning-assistant-analytics.js`)
**Purpose**: Comprehensive analytics for the AI Learning Assistant chatbot

**Usage**:
```bash
# From project root
./scripts/learning-assistant-analytics.sh [days]

# Or directly
node expressjs-backend/scripts/learning-assistant-analytics.js [days]
```

**Examples**:
```bash
./scripts/learning-assistant-analytics.sh        # Last 7 days (default)
./scripts/learning-assistant-analytics.sh 30     # Last 30 days
```

**Shows**:
- **Overview**: Total messages, unique users, averages
- **Token Usage**: Prompt tokens, completion tokens, totals
- **Cost Estimation**: Based on Gemini 2.0 Flash pricing
- **Daily Breakdown**: Messages, users, opens, tokens per day
- **Top Users**: Most active users by message count
- **Insights**: Peak days, trends, engagement patterns

**Supports CSV export**: Yes (both daily data and user activity)

---

## Setup

### Prerequisites
1. Node.js installed
2. Firebase Admin SDK credentials configured
3. Environment variables set in `expressjs-backend/.env`:
   ```
   FIREBASE_SERVICE_ACCOUNT={"type":"service_account",...}
   FIREBASE_DATABASE_URL=https://your-project.firebaseio.com
   FIREBASE_PROJECT_ID=your-project-id
   ```

### Running Scripts

**Option 1: Using wrapper scripts (recommended)**
```bash
# From project root
./scripts/analytics-overview.sh
./scripts/ai-tool-analytics.sh
./scripts/study-tool-analytics.sh
./scripts/error-analytics.sh
./scripts/survey-results.sh
./scripts/user-engagement-analytics.sh
./scripts/learning-assistant-analytics.sh
./scripts/analytics.sh
```

**Option 2: Direct execution**
```bash
node expressjs-backend/scripts/analytics-overview.js
node expressjs-backend/scripts/ai-tool-analytics.js
node expressjs-backend/scripts/study-tool-analytics.js
node expressjs-backend/scripts/error-analytics.js
node expressjs-backend/scripts/survey-results.js
node expressjs-backend/scripts/user-engagement-analytics.js
node expressjs-backend/scripts/learning-assistant-analytics.js
node expressjs-backend/scripts/daily-analytics.js
```

---

## CSV Export

Most scripts support CSV export. When prompted:
```
Would you like to export this data as a CSV? (y/n):
```

Type `y` or `yes` to export. Files are saved in the `analytics/csv-analytics/` directory with timestamps.

**CSV filenames**:
- `analytics/csv-analytics/ai_tool_{toolname}_{start-date}_to_{end-date}.csv`
- `analytics/csv-analytics/errors_{start-date}_to_{end-date}.csv`
- `analytics/csv-analytics/survey_results_{date}.csv`
- `analytics/csv-analytics/user_engagement_{start-date}_to_{end-date}.csv`
- `analytics/csv-analytics/learning-assistant-analytics_{date}.csv`
- `analytics/csv-analytics/learning-assistant-users_{date}.csv`

---