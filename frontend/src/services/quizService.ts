import { auth } from '../config/firebase';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface QuizQuestion {
  id: number;
  question_name: string;
  question_text: string;
  question_type: string;
  position: number;
  answers: Array<{
    id: number;
    answer_text?: string;
    text?: string;
    html?: string;
    answer_weight: number;
    blank_id?: number;
  }>;
  matches?: Array<{
    match_id: string;
    text: string;
  }>;
  answer?: string;
  flagged?: boolean;
  canvas_variable_names?: string[]; // Canvas variable names for fill-in-multiple-blanks
}

const joinUrl = (base: string, path: string): string => {
  const baseUrl = base.endsWith('/') ? base.slice(0, -1) : base;
  const pathUrl = path.startsWith('/') ? path.slice(1) : path;
  return `${baseUrl}/${pathUrl}`;
};

const getIdToken = async () => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return user.getIdToken();
};

export const quizService = {
  async getQuiz(courseId: number, assignmentId: number) {
    // Quiz API call

    const token = await getIdToken();

    // First get the assignment to get the quiz_id
    const assignmentUrl = joinUrl(API_URL, `courses/${courseId}/assignments/${assignmentId}/details`);
    // Quiz API call

    const assignmentResponse = await fetch(assignmentUrl, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!assignmentResponse.ok) {
      throw new Error(`Assignment API error: ${assignmentResponse.status}`);
    }

    const assignmentData = await assignmentResponse.json();
    // Quiz API call

    // Extract the assignment from the response
    const assignment = assignmentData.assignment || assignmentData;

    if (!assignment.quiz_id) {
      // Quiz API call
      return assignmentData;
    }

    // Now get the actual quiz data with allowed_attempts
    const quizUrl = joinUrl(API_URL, `courses/${courseId}/quizzes/${assignment.quiz_id}`);
    // Quiz API call

    const quizResponse = await fetch(quizUrl, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!quizResponse.ok) {
      // Quiz API call
      return assignmentData;
    }

    const quizData = await quizResponse.json();
    // Quiz API call
    // Quiz API call
    // Quiz API call
    // Quiz API call

    // Check if it's nested in a quiz property
    if (quizData.quiz) {
      // Quiz API call
      // Quiz API call
    }

    // Extract quiz data - it might be nested in a quiz property
    const actualQuizData = quizData.quiz || quizData;

    // Merge assignment and quiz data, with quiz data taking precedence for quiz-specific fields
    const mergedData = {
      ...assignmentData,
      assignment: {
        ...assignment,
        // Override with quiz-specific data
        allowed_attempts: actualQuizData.allowed_attempts,
        time_limit: actualQuizData.time_limit,
        scoring_policy: actualQuizData.scoring_policy,
        shuffle_answers: actualQuizData.shuffle_answers,
        one_question_at_a_time: actualQuizData.one_question_at_a_time,
        quiz_type: actualQuizData.quiz_type,
        question_count: actualQuizData.question_count,
        points_possible: actualQuizData.points_possible || assignment.points_possible,
        // Keep assignment fields
        name: assignment.name,
        description: assignment.description || actualQuizData.description,
        due_at: assignment.due_at,
        quiz_id: assignment.quiz_id,
        grade_info: assignment.grade_info
      }
    };

    // Quiz API call
    // Quiz API call
    // Quiz API call
    return mergedData;
  },

  async startQuiz(courseId: number, quizId: number) {
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/submissions`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Start quiz API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    return data;
  },

  async finishQuiz(courseId: number, quizId: number, submissionId: number) {
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/submissions/${submissionId}/complete`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Finish quiz API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    return data;
  },

  async getQuizQuestions(courseId: number, quizId: number, submissionId?: number) {
    // Quiz API call

    const token = await getIdToken();

    if (submissionId) {
      // Quiz API call

      // Method 1: Get questions via quiz submissions endpoint with include parameter
      const submissionQuestionsUrl = joinUrl(API_URL, `quiz_submissions/${submissionId}/questions?include[]=quiz_question`);
      // Quiz API call

      try {
        const submissionQuestionsResponse = await fetch(submissionQuestionsUrl, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          cache: 'no-store'
        });

        if (submissionQuestionsResponse.ok) {
          const submissionQuestionsData = await submissionQuestionsResponse.json();
          // Quiz API call

          return { method: 'submission_questions', data: submissionQuestionsData };
        } else {
          // Quiz API call
        }
      } catch (error) {
        // Quiz API call
      }

      // Method 2: Get questions with quiz_submission_id and quiz_submission_attempt parameters
      const questionsWithParamsUrl = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/questions?quiz_submission_id=${submissionId}&quiz_submission_attempt=1`);
      // Quiz API call

      try {
        const questionsWithParamsResponse = await fetch(questionsWithParamsUrl, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          cache: 'no-store'
        });

        if (questionsWithParamsResponse.ok) {
          const questionsWithParamsData = await questionsWithParamsResponse.json();
          // Quiz API call
          return { method: 'questions_with_params', data: questionsWithParamsData };
        } else {
          // Quiz API call
        }
      } catch (error) {
        // Quiz API call
      }

      return { method: 'both_failed', data: null };
    } else {
      // Original questions endpoint without submission
      const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/questions`);
      const response = await fetch(url, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        cache: 'no-store'
      });

      if (!response.ok) {
        throw new Error(`Quiz questions API error: ${response.status}`);
      }

      const data = await response.json();
      // Quiz API call

      return data;
    }
  },

  async takeQuiz(courseId: number, quizId: number, submissionId: number) {
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/take?preview=1`);

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Take quiz API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    return data;
  },

  async getCurrentSubmissionStatus(courseId: number, quizId: number) {
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/submission?include[]=quiz`);

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Get submission status API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    // Analyze the submission state
    if (data.quiz_submissions && data.quiz_submissions.length > 0) {
      const latestSubmission = data.quiz_submissions[data.quiz_submissions.length - 1];
      console.group(`[QUIZ STATUS] Submission Analysis`);
    }

    return data;
  },

  async submitQuizAnswers(submissionId: number, attempt: number, validationToken: string, quizQuestions: Array<{id: number; answer: string | number | string[] | number[] | Record<string, string> | Array<{answer_id: number; match_id: string}>}>) {
    // Quiz API call
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `quiz_submissions/${submissionId}/questions`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        attempt: attempt,
        validation_token: validationToken,
        quiz_questions: quizQuestions
      }),
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Submit answers API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    // ChatGPT Step 1: Immediately verify answers were saved
    // Quiz API call
    try {
      const verificationUrl = joinUrl(API_URL, `quiz_submissions/${submissionId}/questions?include[]=quiz_question`);
      const verificationResponse = await fetch(verificationUrl, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        cache: 'no-store'
      });

      if (verificationResponse.ok) {
        const verificationData = await verificationResponse.json();
        // Quiz API call

        // Check if answers are present
        // Verification data loaded
      }
    } catch (verifyError) {
      console.error(`[QUIZ API] Error verifying answers:`, verifyError);
    }

    return data;
  },

  async completeQuizSubmission(courseId: number, quizId: number, submissionId: number, attempt: number, validationToken: string) {
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/submissions/${submissionId}/complete`);

    // Send JSON to our backend; backend will encode for Canvas
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ attempt, validation_token: validationToken }),
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Complete submission API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    return data;
  },

  async getQuizQuestionsForVariables(courseId: number, quizId: number) {
    // Quiz API call

    const token = await getIdToken();
    const url = joinUrl(API_URL, `courses/${courseId}/quizzes/${quizId}/questions/variables`);

    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Get quiz variables API error: ${response.status}`);
    }

    const data = await response.json();
    // Quiz API call

    return data;
  }
};
