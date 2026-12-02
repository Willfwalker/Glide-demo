# Glide API Architecture Documentation

## Shortened Architecture Overviewasdfas

### System Design
Glide implements a **hybrid two-phase architecture** that balances performance with data completeness:

- **Phase 1 (Legacy)**: Direct Canvas API calls for comprehensive data
- **Phase 2 (Database-First)**: Firebase-cached responses for sub-second performance

### Core Flow
```
Request → Auth → Controller → Freshness Check →
  ├─ FAST PATH: Firebase Database (~200ms)
  └─ SLOW PATH: Canvas API + Store (~3-8s)
```

### Key Components
- **Frontend**: Next.js with React components
- **Backend**: Express.js with specialized controllers
- **Database**: Firebase Firestore with intelligent caching
- **External**: Canvas LMS API integration

### Endpoint Categories
1. **Dashboard Endpoints** (Phase 2): Fast database-first responses
2. **Detailed Endpoints** (Phase 1): Comprehensive Canvas API data
3. **Management Endpoints**: User preferences and course customization

---

## Detailed Architecture Documentation

### Authentication Layer
All endpoints require Firebase authentication via Bearer token. The `authMiddleware` validates tokens and extracts user ID (uid) for subsequent operations.

### Phase 1 Endpoints (Canvas API Direct)

#### Two-Stage Data Controller
**Endpoint**: `GET /api/two-stage-data`
**Purpose**: Dashboard initialization with progressive loading
**Flow**:
- Validates Canvas credentials from Firebase user collection
- Fetches current courses from Canvas API with enrollment data
- Retrieves recent assignments (last 7 days) with submission status
- Returns combined dataset with comprehensive timing metrics
- **Usage**: Initial dashboard load, provides basic data quickly

#### Detailed Course Data Controller
**Endpoint**: `GET /api/courses/detailed`
**Purpose**: Comprehensive course data for detailed views
**Flow**:
- Fetches ALL courses (current + past) from Canvas API with grades and teachers
- Retrieves assignments for each course (30 days past to 60 days future)
- Fetches announcements across all courses using individual course endpoints
- Processes grade calculations and enrollment data
- **Background Operation**: Stores all fetched data to Firebase collections for Phase 2 usage
- Returns complete dataset with course assignments mapping
- **Usage**: Courses page, calendar integration, comprehensive data needs

### Phase 2 Endpoints (Database-First)

#### Current Courses Controller
**Endpoint**: `GET /api/courses/current`
**Purpose**: Fast dashboard current courses with intelligent caching
**Flow**:
- Checks data freshness using `isCoursesDataFresh(uid)` (30-minute window)
- **FAST PATH** (if fresh): Retrieves courses from Firebase `users/{uid}/courses` collection
- **SLOW PATH** (if stale): Fetches from Canvas API + stores using `storeCoursesWithFreshness()`
- Background refresh triggered if data expires within 5 minutes
- Filters for current enrollment status only
- **Usage**: Dashboard current courses section

#### Recent Announcements Controller
**Endpoint**: `GET /api/announcements/recent`
**Purpose**: Fast dashboard announcements with database-first approach
**Flow**:
- Checks announcement freshness using stored metadata (30-minute window)
- **FAST PATH**: Retrieves from Firebase `users/{uid}/announcements` collection
- **SLOW PATH**: Fetches from Canvas API + stores using `storeAnnouncementsWithFreshness()`
- **Canvas API Fix**: Always includes explicit `start_date` (2024-08-01) and `end_date` (2025-12-31) to avoid Canvas's 14-day default filter
- **URL Construction**: Uses URLSearchParams for proper encoding of multiple `context_codes[]` parameters
- **Debugging**: Includes single-course fallback testing when multi-course calls return empty
- Supports `limit` query parameter for announcement count
- Sorts by `posted_at` timestamp (newest first)
- **Usage**: Dashboard announcements panel

#### Upcoming Assignments Controller
**Endpoint**: `GET /api/assignments/upcoming`
**Purpose**: Fast dashboard upcoming assignments with intelligent filtering
**Flow**:
- Checks assignment data freshness (30-minute window)
- **FAST PATH**: Retrieves from Firebase `users/{uid}/assignments` collection
- **SLOW PATH**: Fetches from Canvas API + stores using `storeAssignmentsWithFreshness()`
- Filters for assignments with due dates in the future
- Sorts by due date (earliest first)
- **Usage**: Dashboard upcoming assignments section

### Course Management Endpoints

#### Favorite Courses Management
**Endpoints**:
- `GET /api/favorite-courses` - Retrieve user's course preferences
- `POST /api/favorite-courses` - Add course to favorites with metadata
- `DELETE /api/favorite-courses/:courseId` - Remove from favorites
- `PATCH /api/favorite-courses/:courseId/color` - Update course color theme
- `PATCH /api/favorite-courses/:courseId/display-name` - Update custom display name

**Data Storage**: Firebase `users/{uid}/favorite_courses` collection
**Integration**: Merges with current courses data for dashboard display

#### Removed Courses Management
**Endpoints**:
- `GET /api/removed-courses` - Get explicitly hidden courses
- `DELETE /api/removed-courses` - Clear removed courses list

**Purpose**: Allow users to hide courses from dashboard without affecting Canvas enrollment

### Individual Course Data Endpoints

#### Course-Specific Operations
- `GET /api/courses/:courseId/assignments` - All assignments for specific course (Phase 2)
- `GET /api/courses/:courseId/announcements` - Course-specific announcements (Phase 2)
- `GET /api/courses/:courseId/assignments/:assignmentId/details` - Detailed assignment info
- `POST /api/courses/:courseId/assignments/:assignmentId/submit` - Assignment submission
- `GET /api/courses/:courseId/quizzes/:quizId` - Native quiz interface with Canvas API integration

**Flow**: Database-first for assignments/announcements, direct Canvas API calls for detailed operations and submissions

### Data Storage Architecture

#### Firebase Collections Structure
```
users/{uid}/
├── courses/                 # Course data with freshness metadata
│   ├── _metadata           # Freshness timestamps and sync status
│   └── {courseId}          # Individual course documents
├── assignments/            # Assignment data by course
│   ├── _metadata          # Assignment sync metadata
│   └── {courseId}/        # Course-specific assignments
├── announcements/         # Announcement data
│   ├── _metadata         # Announcement sync metadata
│   └── {announcementId}  # Individual announcements
├── favorite_courses/     # User course preferences
├── canvas_credentials/   # Canvas API access tokens
└── removed_courses/      # Hidden course preferences
```

#### Freshness Management System
Each data type implements independent freshness tracking:
- `lastSyncedAt`: Timestamp of last Canvas API fetch
- `dataFreshUntil`: Calculated expiry time (lastSyncedAt + 30 minutes)
- `isDataFresh()`: Boolean check against current time
- Background refresh triggered 5 minutes before expiry

### Performance Optimization Strategies

#### Database-First Approach Benefits
- **Sub-second responses**: Firebase queries typically complete in 100-300ms
- **Reduced Canvas API load**: Minimizes rate limiting issues
- **Offline capability**: Cached data available during Canvas API outages
- **Consistent performance**: Database response times more predictable than external API

#### Canvas API Architecture Updates
- **Explicit date ranges**: All announcement calls include `start_date` and `end_date` to avoid Canvas's 14-day default filter
- **Proper URL encoding**: Uses URLSearchParams for correct handling of multiple context codes
- **Enhanced debugging**: Single-course fallback testing and comprehensive logging

#### Intelligent Refresh Logic
- **Freshness windows**: 30-minute cache validity balances speed vs accuracy
- **Background refresh**: Prevents users from experiencing slow responses
- **Graceful degradation**: Falls back to cached data on Canvas API failures
- **Parallel processing**: Multiple data types fetched concurrently

#### Error Handling Patterns
- **Comprehensive logging**: All operations include timing and error metrics
- **User-friendly responses**: Consistent error format across all endpoints
- **Fallback mechanisms**: Database serves stale data when Canvas API unavailable
- **Retry logic**: Exponential backoff for transient Canvas API failures

### Debug and Monitoring Endpoints

#### Development Debug Endpoints
- `GET /api/courses/debug` - Database state inspection for courses
- `GET /api/announcements/debug` - Cache status verification for announcements
- `GET /api/assignments/debug` - Data freshness analysis for assignments

**Response Format**: Includes metadata timestamps, data counts, freshness status, and current time for troubleshooting

### Response Format Standardization
All endpoints return consistent structure:
```json
{
  "status": "complete|error",
  "source": "database|canvas_api|error",
  "data": {...},
  "timing": {
    "totalTimeMs": number,
    "totalTimeSec": string,
    "formattedTime": string
  },
  "error": "error message if applicable"
}
```

This architecture provides a robust, scalable system that prioritizes user experience through fast response times while maintaining data accuracy through intelligent synchronization with Canvas LMS.
