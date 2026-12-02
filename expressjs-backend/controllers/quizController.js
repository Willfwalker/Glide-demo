const firebaseService = require('../services/firebaseService');
const { getCanvasCredentialsFromRequest } = require('../services/firebaseService');
const { fetchAllPages } = require('../utils/canvasAPI');
const { processQuizQuestions } = require('../utils/textNormalization');

const quizController = {
  getQuiz: async (req, res) => {
    try {
      const { courseId, quizId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Getting quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}`;
      const quiz = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // console.log(`[QUIZ API] Quiz data:`, quiz);
      // console.log(`[QUIZ API] Quiz submission types:`, quiz.submission_types);

      // If quiz is linked to an assignment, get assignment details to check submission types
      if (quiz.assignment_id) {
        // console.log(`[QUIZ API] Quiz is linked to assignment ${quiz.assignment_id}, fetching assignment details...`);
        try {
          const assignmentUrl = `/api/v1/courses/${courseId}/assignments/${quiz.assignment_id}`;
          const assignment = await fetchAllPages(assignmentUrl, {
            canvasUrl: credentials.canvasUrl,
            canvasApiKey: credentials.canvasApiKey
          });
          // console.log(`[QUIZ API] Assignment submission types:`, assignment.submission_types);
          // console.log(`[QUIZ API] Full assignment data:`, assignment);
        } catch (assignmentError) {
          // console.error(`[QUIZ API] Error fetching assignment details:`, assignmentError);
        }
      }

      res.json({ quiz });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  startQuiz: async (req, res) => {
    try {
      const { courseId, quizId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Starting quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      // Start quiz submission
      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/submissions`;

      const response = await fetch(`${credentials.canvasUrl}${url}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${credentials.canvasApiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[QUIZ ERROR] Failed to start quiz: ${response.status} - ${errorText}`);
        return res.status(response.status).json({ error: `Failed to start quiz: ${errorText}` });
      }

      const submission = await response.json();
      // console.log(`[QUIZ API] Quiz started:`, submission);

      res.json({ submission });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  finishQuiz: async (req, res) => {
    try {
      const { courseId, quizId, submissionId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Finishing quiz submission ${submissionId} for quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      // Complete quiz submission
      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/submissions/${submissionId}/complete`;

      const response = await fetch(`${credentials.canvasUrl}${url}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${credentials.canvasApiKey}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[QUIZ ERROR] Failed to finish quiz: ${response.status} - ${errorText}`);
        return res.status(response.status).json({ error: `Failed to finish quiz: ${errorText}` });
      }

      const result = await response.json();
      // console.log(`[QUIZ API] Quiz finished:`, result);

      res.json({ result });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  getQuizSubmission: async (req, res) => {
    try {
      const { courseId, quizId, submissionId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Getting submission ${submissionId} for quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/submissions/${submissionId}`;
      const submission = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // console.log(`[QUIZ API] Submission data:`, submission);

      res.json({ submission });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  getQuizQuestions: async (req, res) => {
    try {
      const { courseId, quizId } = req.params;
      const { quiz_submission_id, quiz_submission_attempt } = req.query;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Getting questions for quiz ${quizId} from course ${courseId} for user ${uid}`);
      // console.log(`[QUIZ API] Quiz submission ID:`, quiz_submission_id);
      // console.log(`[QUIZ API] Quiz submission attempt:`, quiz_submission_attempt);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      if (quiz_submission_id && quiz_submission_attempt) {
        // ChatGPT Method 1: Questions with submission parameters
        let url = `/api/v1/courses/${courseId}/quizzes/${quizId}/questions?quiz_submission_id=${quiz_submission_id}&quiz_submission_attempt=${quiz_submission_attempt}`;
        // console.log(`[QUIZ API] Questions with params URL:`, url);

        try {
          const questions = await fetchAllPages(url, {
            canvasUrl: credentials.canvasUrl,
            canvasApiKey: credentials.canvasApiKey
          });

          // console.log(`[QUIZ API] Questions with params data:`, questions);

          // Process questions to normalize Arabic question names
          const processedQuestions = Array.isArray(questions) ? processQuizQuestions(questions) : questions;

          return res.json({ method: 'questions_with_params', questions: processedQuestions });
        } catch (error) {
          // console.log(`[QUIZ API] Questions with params failed:`, error.message);
        }
      }

      // Fallback to original method
      let url = `/api/v1/courses/${courseId}/quizzes/${quizId}/questions`;
      // console.log(`[QUIZ API] Fallback questions URL:`, url);

      const questions = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // console.log(`[QUIZ API] Fallback questions data:`, questions);

      // Process questions to normalize Arabic question names
      const processedQuestions = Array.isArray(questions) ? processQuizQuestions(questions) : questions;

      res.json({ method: 'fallback', questions: processedQuestions });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  getQuizSubmissionQuestions: async (req, res) => {
    try {
      const { submissionId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Getting submission questions for submission ${submissionId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      // ChatGPT Method 2: Quiz submission questions endpoint
      const url = `/api/v1/quiz_submissions/${submissionId}/questions?include[]=quiz_question`;
      // console.log(`[QUIZ API] Submission questions URL:`, url);

      const questions = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // console.log(`[QUIZ API] Submission questions data:`, questions);

      // Process questions to normalize Arabic question names
      let processedQuestions = questions;
      if (questions.quiz_submission_questions) {
        processedQuestions = {
          ...questions,
          quiz_submission_questions: processQuizQuestions(questions.quiz_submission_questions)
        };
      } else if (Array.isArray(questions)) {
        processedQuestions = processQuizQuestions(questions);
      }

      res.json({ method: 'submission_questions', questions: processedQuestions });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  takeQuiz: async (req, res) => {
    try {
      const { courseId, quizId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Taking quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/take?preview=1`;
      // console.log(`[QUIZ API] Take quiz URL:`, url);

      const quizData = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // console.log(`[QUIZ API] Take quiz data:`, quizData);

      res.json({ quizData });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  submitQuizAnswers: async (req, res) => {
    try {
      const { submissionId } = req.params;
      const { attempt, validation_token, quiz_questions } = req.body;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Submitting answers for submission ${submissionId} for user ${uid}`);
      // console.log(`[QUIZ API] Attempt: ${attempt}, Validation token: ${validation_token}`);
      // console.log(`[QUIZ API] Quiz questions:`, quiz_questions);
      // console.log(`[QUIZ API] Full request body:`, JSON.stringify(req.body, null, 2));

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      const url = `/api/v1/quiz_submissions/${submissionId}/questions`;

      const requestPayload = {
        attempt: attempt,
        validation_token: validation_token,
        quiz_questions: quiz_questions
      };

      // console.log(`[QUIZ API] Canvas API URL: ${credentials.canvasUrl}${url}`);
      // console.log(`[QUIZ API] Canvas request payload:`, JSON.stringify(requestPayload, null, 2));

      const response = await fetch(`${credentials.canvasUrl}${url}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${credentials.canvasApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestPayload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[QUIZ ERROR] Failed to submit answers: ${response.status} - ${errorText}`);
        return res.status(response.status).json({ error: `Failed to submit answers: ${errorText}` });
      }

      const result = await response.json();
      // console.log(`[QUIZ API] Submit answers result:`, result);

      res.json({ result });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  completeQuizSubmission: async (req, res) => {
    try {
      const { courseId, quizId, submissionId } = req.params;
      const { attempt, validation_token } = req.body;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Completing quiz submission ${submissionId} for user ${uid}`);
      // console.log(`[QUIZ API] Attempt: ${attempt}, Validation token: ${validation_token}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      // Guard: check current submission state to avoid 400s on already-completed/pending submissions
      try {
        const statusUrl = `/api/v1/courses/${courseId}/quizzes/${quizId}/submission?include[]=quiz`;
        const status = await fetchAllPages(statusUrl, {
          canvasUrl: credentials.canvasUrl,
          canvasApiKey: credentials.canvasApiKey
        });
        const subs = status.quiz_submissions || [];
        const current = subs.find(s => String(s.id) === String(submissionId));
        if (current) {
          // console.log(`[QUIZ API] Current submission state before complete:`, current.workflow_state);
          if (['complete', 'pending_review'].includes(current.workflow_state)) {
            return res.json({ result: { status: 'noop', reason: 'already_complete_or_pending', submission: current } });
          }
        }
      } catch (precheckErr) {
        // console.warn(`[QUIZ WARN] Could not pre-check submission state before complete:`, precheckErr);
      }

      // Proceed to complete
      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/submissions/${submissionId}/complete`;

      // Canvas often expects URL-encoded bodies for completion
      const form = new URLSearchParams();
      if (typeof attempt !== 'undefined') form.append('attempt', String(attempt));
      if (validation_token) form.append('validation_token', String(validation_token));

      const response = await fetch(`${credentials.canvasUrl}${url}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${credentials.canvasApiKey}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: form
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[QUIZ ERROR] Failed to complete submission: ${response.status} - ${errorText}`);
        return res.status(response.status).json({ error: `Failed to complete submission: ${errorText}` });
      }

      // Some Canvas instances may return 204 No Content on completion
      if (response.status === 204) {
        // console.log(`[QUIZ API] Complete submission returned 204 No Content`);
        return res.json({ result: { status: 'completed' } });
      }

      // Try to parse JSON; if not JSON, return text payload
      const contentType = response.headers.get('content-type') || '';
      let result;
      if (contentType.includes('application/json')) {
        result = await response.json();
      } else {
        const text = await response.text();
        result = { status: 'completed', raw: text };
      }
      // console.log(`[QUIZ API] Complete submission result:`, result);

      res.json({ result });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  getCurrentSubmissionStatus: async (req, res) => {
    try {
      const { courseId, quizId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Getting current submission status for quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/submission?include[]=quiz`;
      // console.log(`[QUIZ API] Submission status URL:`, url);

      const submissionStatus = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // console.log(`[QUIZ API] Submission status data:`, submissionStatus);

      // Analyze submission state
      if (submissionStatus.quiz_submissions && submissionStatus.quiz_submissions.length > 0) {
        const latestSubmission = submissionStatus.quiz_submissions[submissionStatus.quiz_submissions.length - 1];
        // console.group(`[QUIZ STATUS] Analysis`);
        console.log(`Submission ID: ${latestSubmission.id}`);
        console.log(`Current Attempt: ${latestSubmission.attempt}`);
        console.log(`Workflow State: ${latestSubmission.workflow_state}`);
        console.log(`Attempts Left: ${latestSubmission.attempts_left}`);
        console.log(`Can Modify: ${['untaken', 'pending_review'].includes(latestSubmission.workflow_state)}`);
        console.log(`Need New Attempt: ${latestSubmission.workflow_state === 'complete' && latestSubmission.attempts_left > 0}`);
        // console.groupEnd();
      }

      res.json({ submissionStatus });
    } catch (error) {
      console.error(`[QUIZ ERROR]`, error);
      res.status(500).json({ error: error.message });
    }
  },

  // Get quiz questions specifically for extracting Canvas variable names
  getQuizQuestionsForVariables: async (req, res) => {
    try {
      const { courseId, quizId } = req.params;
      const { uid } = req.user;

      // console.log(`[QUIZ API] Getting quiz questions for variable extraction - quiz ${quizId} from course ${courseId} for user ${uid}`);

      const credentials = await getCanvasCredentialsFromRequest(req);
      if (!credentials) {
        return res.status(401).json({ error: 'Canvas credentials not found' });
      }

      // Use the standard questions endpoint to get variable names
      const url = `/api/v1/courses/${courseId}/quizzes/${quizId}/questions`;
      // console.log(`[QUIZ API] Variable extraction URL:`, url);

      const questions = await fetchAllPages(url, {
        canvasUrl: credentials.canvasUrl,
        canvasApiKey: credentials.canvasApiKey
      });

      // Process questions to extract variable names for fill-in-multiple-blanks
      const processedQuestions = questions.map(question => {
        if (question.question_type === 'fill_in_multiple_blanks_question') {
          // console.log(`[QUIZ API] ===== FILL-IN-BLANK QUESTION DEBUG =====`);
          // console.log(`[QUIZ API] Question ID: ${question.id}`);
          // console.log(`[QUIZ API] Question answers:`, question.answers);
          // console.log(`[QUIZ API] Question variables:`, question.variables);
          // console.log(`[QUIZ API] Question answer object:`, question.answer);
          // console.log(`[QUIZ API] Answer object type:`, typeof question.answer);
          if (question.answer && typeof question.answer === 'object') {
            // console.log(`[QUIZ API] Answer object keys:`, Object.keys(question.answer));
            // console.log(`[QUIZ API] Answer object values:`, Object.values(question.answer));
            // console.log(`[QUIZ API] Full answer object:`, JSON.stringify(question.answer, null, 2));
          }

          // Also check if there are any other fields that might contain variable info
          // console.log(`[QUIZ API] Question object keys:`, Object.keys(question));
          if (question.answers) {
            // console.log(`[QUIZ API] Question answers field:`, JSON.stringify(question.answers, null, 2));
          }
          // console.log(`[QUIZ API] ===== END FILL-IN-BLANK DEBUG =====`);

          // Extract variable names from answers array
          const variableNames = [];
          if (question.answers && Array.isArray(question.answers)) {
            question.answers.forEach(answer => {
              if (answer.answer_text && !variableNames.includes(answer.answer_text)) {
                variableNames.push(answer.answer_text);
              }
            });
          }

          // console.log(`[QUIZ API] Extracted variable names for question ${question.id}:`, variableNames);

          return {
            id: question.id,
            question_type: question.question_type,
            canvas_variable_names: variableNames
          };
        }

        return {
          id: question.id,
          question_type: question.question_type
        };
      });

      // console.log(`[QUIZ API] Variable extraction complete:`, processedQuestions);
      res.json(processedQuestions);
    } catch (error) {
      console.error(`[QUIZ ERROR] Error extracting variable names:`, error);
      res.status(500).json({ error: 'Failed to extract variable names' });
    }
  }
};

module.exports = quizController;
