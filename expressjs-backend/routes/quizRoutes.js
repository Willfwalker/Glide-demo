const express = require('express');
const quizController = require('../controllers/quizController');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

router.get('/courses/:courseId/quizzes/:quizId', authMiddleware, quizController.getQuiz);
router.get('/courses/:courseId/quizzes/:quizId/submission', authMiddleware, quizController.getCurrentSubmissionStatus);
router.post('/courses/:courseId/quizzes/:quizId/submissions', authMiddleware, quizController.startQuiz);
router.post('/courses/:courseId/quizzes/:quizId/submissions/:submissionId/complete', authMiddleware, quizController.completeQuizSubmission);
router.get('/courses/:courseId/quizzes/:quizId/submissions/:submissionId', authMiddleware, quizController.getQuizSubmission);
router.get('/courses/:courseId/quizzes/:quizId/take', authMiddleware, quizController.takeQuiz);
router.get('/courses/:courseId/quizzes/:quizId/questions', authMiddleware, quizController.getQuizQuestions);
router.get('/courses/:courseId/quizzes/:quizId/questions/variables', authMiddleware, quizController.getQuizQuestionsForVariables);
router.get('/quiz_submissions/:submissionId/questions', authMiddleware, quizController.getQuizSubmissionQuestions);
router.post('/quiz_submissions/:submissionId/questions', authMiddleware, quizController.submitQuizAnswers);

module.exports = router;
