# Weekly Plan Calendar Integration

## Overviewadfsdfsadfasdafsadfadfasdfas

The Weekly Plan Calendar Integration feature allows users to add their AI-generated weekly study plan tasks directly to their calendar as events. This helps users visualize their study schedule and ensures they don't miss important tasks.

## Features

### Add to Calendar Button
- Located in the Weekly Plan Modal footer
- Appears alongside "Request Changes" and "Approve & Save Plan" buttons
- Purple-themed button with CalendarPlus icon
- Shows loading state while adding events
- Disabled when user is not authenticated

### Calendar Event Creation
- Each task in the weekly plan becomes a calendar event
- Events are created as all-day events on the specified day
- Event title matches the task title
- Event description includes:
  - Task type (homework, study, etc.)
  - Estimated time duration
  - Related assignment information (if available)
- Events use purple color (#8b5cf6) to distinguish from regular calendar events

### Success/Error Handling
- Success message shows number of tasks successfully added
- Partial success handling (some tasks succeed, others fail)
- Error messages for failed operations
- Console logging for debugging

## Technical Implementation

### Files Modified

1. **frontend/src/services/weeklyPlanService.js**
   - Added `eventService` import
   - Added `addPlanToCalendar(plan, userId)` function
   - Converts weekly plan tasks to calendar events
   - Handles date calculations based on current week

2. **frontend/src/components/WeeklyPlanModal.tsx**
   - Added `useAuth` hook for user authentication
   - Added `CalendarPlus` icon import
   - Added state for calendar operations (`addingToCalendar`, `calendarSuccess`)
   - Added `handleAddToCalendar()` function
   - Added "Add to Calendar" button to footer
   - Added success message display

### Key Functions

#### `addPlanToCalendar(plan, userId)`
```javascript
// Converts weekly plan tasks to calendar events
// Parameters:
// - plan: WeeklyPlan object with tasks array
// - userId: Firebase user ID for event creation
// Returns: Promise<Object> with success status and results
```

#### `handleAddToCalendar()`
```javascript
// React component handler for the Add to Calendar button
// - Validates user authentication and plan data
// - Calls weeklyPlanService.addPlanToCalendar()
// - Updates UI state with success/error messages
```

### Date Calculation
- Uses `getWeekStart()` to find Monday of current week
- Maps day names to date offsets
- Creates events on correct dates within the current week

### Event Data Structure
```javascript
{
  title: "Task Title",
  description: "homework - Estimated time: 2h\n\nRelated Assignment: Assignment Name",
  start: "2024-01-15", // Date only for all-day events
  allDay: true,
  color: "#8b5cf6" // Purple color
}
```

## User Experience

1. User generates a weekly plan using AI
2. Reviews the plan in the modal
3. Clicks "Add to Calendar" button
4. System creates calendar events for each task
5. Success message confirms number of events created
6. User can view events in their calendar

## Error Handling

- Authentication check before creating events
- Individual task error handling (continues with other tasks if one fails)
- Network error handling with user-friendly messages
- Validation of plan data structure

## Future Enhancements

- Option to customize event times instead of all-day events
- Bulk delete functionality for plan-generated events
- Integration with external calendar services (Google Calendar, Outlook)
- Recurring event support for multi-week plans
- Event editing capabilities from within the plan modal
