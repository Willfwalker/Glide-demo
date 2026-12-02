# Controllers

Request handlers organized by domain.

## Auth & Users

| Controller | Purpose |
|------------|---------|
| `authController.js` | Registration, Canvas credentials, phone verification |
| `userController.js` | Profile, todo items, name storage |
| `accountController.js` | Account deletion |

## Courses

| Controller | Purpose |
|------------|---------|
| `currentCoursesControllerOptimized.js` | Fast course listing with caching |
| `courseController.js` | Calendar events |
| `detailedCourseController.js` | Comprehensive course data |
| `favoriteCoursesController.js` | Favorites management |

## Academic Content

| Controller | Purpose |
|------------|---------|
| `assignmentController.js` | Ultra-optimized assignments |
| `gradeController.js` | Grade information |
| `quizController.js` | Quiz data and submissions |
| `announcementController.js` | Course announcements |
| `materialsController.js` | Course files |

## Study Tools

| Controller | Purpose |
|------------|---------|
| `dashboardController.js` | Aggregated data |
| `outlineController.js` | Outline generation |
| `documentAnalyzerController.js` | Document analysis |
| `citationController.js` | Citation generation |

## External

| Controller | Purpose |
|------------|---------|
| `googleController.js` | Google OAuth |
| `googleCalendarController.js` | Calendar sync |
