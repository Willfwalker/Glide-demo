# Quiz Endpoints

All endpoints require auth.

## Get Quiz

```http
GET /api/courses/:courseId/quizzes/:quizId
```

## Check Submission Status

```http
GET /api/courses/:courseId/quizzes/:quizId/submission
```

## Start Quiz

```http
POST /api/courses/:courseId/quizzes/:quizId/submissions
```

Returns `submission.id` and `validation_token`.

## Get Questions

```http
GET /api/quiz_submissions/:submissionId/questions
```

## Submit Answers

```http
POST /api/quiz_submissions/:submissionId/questions
```

```json
{
  "attempt": 1,
  "validation_token": "token123",
  "quiz_questions": [
    { "id": "44444", "answer": 2 }
  ]
}
```

## Complete Quiz

```http
POST /api/courses/:courseId/quizzes/:quizId/submissions/:submissionId/complete
```

```json
{
  "attempt": 1,
  "validation_token": "token123"
}
```
