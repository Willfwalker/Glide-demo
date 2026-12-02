const BaseGeminiService = require('./baseGeminiService');

/**
 * Practice Quiz Service
 * Handles AI-powered practice quiz generation and feedback
 */
class PracticeQuizService extends BaseGeminiService {
  constructor() {
    super();
  }

  /**
   * Generate practice quiz from document content using Gemini AI
   * @param {Array} documents - Array of document objects with content
   * @param {string} quizType - Type of quiz to generate
   * @param {number} questionCount - Number of questions to generate
   * @param {string} difficulty - Difficulty level (easy, medium, hard)
   * @returns {Promise<Object>} Generated practice quiz
   */
  async generatePracticeQuiz(documents, quizType, questionCount = 10, difficulty = 'medium', additionalContext = null) {
    try {
      console.log(`Generating ${quizType} practice quiz with ${questionCount} questions at ${difficulty} difficulty from ${documents.length} documents`);

      // Combine all document content
      const combinedContent = documents.map(doc =>
        `Document: ${doc.name}\nContent: ${doc.content}\n\n`
      ).join('');

      // Create prompt based on quiz type
      const prompt = this.createPracticeQuizPrompt(combinedContent, quizType, questionCount, difficulty, additionalContext);

      console.log('Sending request to Gemini AI for practice quiz...');
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('Received practice quiz response from Gemini AI');

      // Parse the response into a structured practice quiz
      const practiceQuiz = this.parsePracticeQuizResponse(text, documents, quizType, questionCount, difficulty);

      console.log('Successfully generated practice quiz');
      return practiceQuiz;
    } catch (error) {
      console.error('Error generating practice quiz with Gemini:', error);
      throw new Error(`Failed to generate practice quiz: ${error.message}`);
    }
  }

  /**
   * Create prompt for practice quiz generation
   * @param {string} content - Combined document content
   * @param {string} quizType - Type of quiz
   * @param {number} questionCount - Number of questions
   * @param {string} difficulty - Difficulty level
   * @returns {string} Formatted prompt
   */
  createPracticeQuizPrompt(content, quizType, questionCount, difficulty, additionalContext = null) {
    const basePrompt = `You are creating a practice quiz to test the student's understanding of their course materials. Your task is to generate ${questionCount} questions at ${difficulty} difficulty level.

CRITICAL REQUIREMENTS:
1. ALL questions MUST test concepts, facts, and information that are present in the provided materials
2. Questions should focus on what the student learned from these specific notes, not about the notes themselves
3. You may use general knowledge to create better explanations, context, and plausible distractors
4. Prioritize the most important and frequently mentioned concepts in the materials
5. If the provided content is insufficient for ${questionCount} questions, create as many high-quality questions as possible from the available material

Student's Notes and Materials:
${content}

Quiz Type: ${quizType}
Difficulty: ${difficulty}
Number of Questions: ${questionCount}

INSTRUCTIONS:
- Read the provided content carefully and identify key concepts, definitions, facts, and relationships
- Create questions that test understanding of the material covered in these notes
- Use the student's materials as the primary source for what to test, but you can enhance questions with proper context
- For multiple choice questions, create plausible distractors that test common misconceptions or related concepts
- For explanations, reference the concepts from the provided material and add helpful context where appropriate
- Ensure questions cover different sections/topics from the provided content for comprehensive coverage

Please generate a practice quiz in the following JSON format:
{
  "title": "Practice Quiz Title",
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice|true_false|short_answer|essay",
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Exact answer text without option labels",
      "explanation": "Brief explanation referencing the provided material",
      "difficulty": "easy|medium|hard",
      "topic": "Main topic this question covers",
      "points": 1
    }
  ]
}

IMPORTANT: For multiple choice questions, the "correctAnswer" field must contain ONLY the exact text of the correct option, NOT the option letter or label. For example:
- If options are ["Photosynthesis", "Respiration", "Digestion", "Circulation"]
- And "Photosynthesis" is correct, then "correctAnswer" should be "Photosynthesis"
- NOT "A. Photosynthesis" or "A" or "Option A"

For true/false questions, use exactly "True" or "False" as the correctAnswer.`;

    // Add specific instructions based on quiz type
    let typeInstructions;
    switch (quizType) {
      case 'multiple_choice':
        typeInstructions = `

QUIZ TYPE SPECIFIC INSTRUCTIONS:
Focus on creating multiple choice questions with 4 options each that test the concepts from the provided material.
- Extract key facts, concepts, and details from the student's notes to form questions
- Create plausible distractors that test understanding (you can use general knowledge to make them realistic)
- Include a mix of factual recall, comprehension, and application questions based on what's covered in the notes
- Each question should test something the student learned from the provided content

CRITICAL: For multiple choice questions, ensure the "correctAnswer" field contains ONLY the exact text of the correct option, without any prefixes like "A.", "B.", etc. The user will select from the options array, so the correctAnswer must match exactly what they can select.`;
        break;

      case 'true_false':
        typeInstructions = `

QUIZ TYPE SPECIFIC INSTRUCTIONS:
Create true/false questions that test understanding of key concepts from the provided material.
- Base each statement on specific facts or principles mentioned in the student's notes
- Avoid trick questions and focus on important information covered in the content
- Test what the student learned, not trivia about the notes themselves`;
        break;

      case 'short_answer':
        typeInstructions = `

QUIZ TYPE SPECIFIC INSTRUCTIONS:
Generate short answer questions that require 1-3 sentence responses testing concepts from the provided material.
- Focus on definitions, explanations of concepts, and brief analysis of topics covered in the notes
- Questions should ask students to recall or explain information they learned from their materials
- Answers should demonstrate understanding of the content covered`;
        break;

      case 'essay':
        typeInstructions = `

QUIZ TYPE SPECIFIC INSTRUCTIONS:
Create essay questions that require longer, analytical responses about concepts from the provided material.
- Focus on synthesis, analysis, comparison, and critical thinking about topics covered in the student's notes
- Questions should require students to connect ideas and themes they learned from the content
- Test deep understanding of the material, not just surface-level facts`;
        break;

      case 'mixed':
        typeInstructions = `

QUIZ TYPE SPECIFIC INSTRUCTIONS:
Create a mix of question types including multiple choice, true/false, short answer, and essay questions.
- All questions should test concepts and information from the provided material
- Distribute question types evenly and ensure comprehensive coverage of the topics in the student's notes
- Each question should test different aspects or sections of what the student learned`;
        break;

      default:
        typeInstructions = `

QUIZ TYPE SPECIFIC INSTRUCTIONS:
Create a balanced mix of question types appropriate for the content and difficulty level.
- Questions should test what the student learned from the provided material
- Ensure comprehensive coverage of the topics present in the student's notes`;
        break;
    }

    let finalPrompt = basePrompt + typeInstructions;

    if (additionalContext && additionalContext.trim()) {
      finalPrompt += `

ADDITIONAL USER INSTRUCTIONS:
${additionalContext.trim()}`;
    }

    return finalPrompt;
  }

  /**
   * Parse practice quiz response from Gemini AI
   * @param {string} response - Raw response from Gemini
   * @param {Array} documents - Source documents
   * @param {string} quizType - Type of quiz
   * @param {number} questionCount - Number of questions
   * @param {string} difficulty - Difficulty level
   * @returns {Object} Parsed practice quiz
   */
  parsePracticeQuizResponse(response, documents, quizType, questionCount, difficulty) {
    try {
      console.log('Parsing practice quiz response...');

      // Clean up the response
      let jsonText = response.trim();

      // Remove markdown code blocks if present
      jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*/g, '');

      // Remove any text before the first {
      const startIndex = jsonText.indexOf('{');
      if (startIndex > 0) {
        jsonText = jsonText.substring(startIndex);
      }

      // Remove any text after the last }
      const endIndex = jsonText.lastIndexOf('}');
      if (endIndex > 0) {
        jsonText = jsonText.substring(0, endIndex + 1);
      }

      // Try to find JSON object in the response
      const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonText = jsonMatch[0];
      }

      const parsedQuiz = JSON.parse(jsonText);

      // Add metadata to the practice quiz — derive fields the AI no longer generates
      const primaryDoc = documents[0];
      const questions = parsedQuiz.questions || [];
      const totalPoints = questions.reduce((sum, q) => sum + (q.points || 1), 0);
      const topics = [...new Set(questions.map(q => q.topic).filter(Boolean))];

      const practiceQuiz = {
        id: `practice_quiz_${Date.now()}`,
        title: parsedQuiz.title || 'Generated Practice Quiz',
        description: `${questions.length} question practice quiz`,
        questions: questions,
        totalPoints: totalPoints,
        estimatedTime: `${Math.ceil(questions.length * 1.5)} min`,
        topics: topics,
        type: quizType,
        difficulty: difficulty,
        questionCount: questionCount,
        courseId: primaryDoc.courseId,
        courseName: primaryDoc.courseName || `Course ${primaryDoc.courseId}`,
        documentIds: documents.map(doc => doc.id),
        createdAt: new Date().toISOString(),
        source: 'ai_generated'
      };

      return practiceQuiz;
    } catch (error) {
      console.error('Error parsing practice quiz response:', error);
      console.log('Raw response:', response);

      // Fallback: create a basic practice quiz
      return this.createFallbackPracticeQuiz(documents, quizType, questionCount, difficulty);
    }
  }

  /**
   * Create fallback practice quiz if AI parsing fails
   * @param {Array} documents - Source documents
   * @param {string} quizType - Type of quiz
   * @param {number} questionCount - Number of questions
   * @param {string} difficulty - Difficulty level
   * @returns {Object} Basic practice quiz
   */
  createFallbackPracticeQuiz(documents, quizType, questionCount, difficulty) {
    console.log('Creating fallback practice quiz');

    const primaryDoc = documents[0];

    return {
      id: `fallback_quiz_${Date.now()}`,
      title: `Practice Quiz: ${primaryDoc.courseName}`,
      description: 'Basic practice quiz created from your documents',
      questions: [
        {
          id: 'q1',
          type: 'short_answer',
          question: `What are the main concepts covered in ${primaryDoc.name}?`,
          correctAnswer: 'Review the document content for key concepts and themes.',
          explanation: 'This question tests your understanding of the main ideas in the material.',
          difficulty: difficulty,
          topic: 'General Understanding',
          points: 1
        }
      ],
      totalPoints: 1,
      estimatedTime: '5 minutes',
      topics: ['General Understanding'],
      type: quizType,
      difficulty: difficulty,
      questionCount: 1,
      courseId: primaryDoc.courseId,
      courseName: primaryDoc.courseName || `Course ${primaryDoc.courseId}`,
      documentIds: documents.map(doc => doc.id),
      createdAt: new Date().toISOString(),
      source: 'fallback'
    };
  }

  /**
   * Generate personalized feedback for practice quiz answers
   * @param {Object} practiceQuiz - The practice quiz object
   * @param {Object} userAnswers - User's answers to the questions
   * @param {Object} preGradedResults - Optional pre-graded results to avoid re-grading
   * @returns {Promise<Object>} Generated feedback
   */
  async generateQuizFeedback(practiceQuiz, userAnswers, preGradedResults = null) {
    try {
      console.log(`Generating feedback for practice quiz with ${practiceQuiz.questions.length} questions`);

      // Create detailed analysis for each question
      const questionAnalysis = await Promise.all(
        practiceQuiz.questions.map(async question => {
          const userAnswer = userAnswers[question.id] || 'No answer provided';

          // Use pre-graded result if available, otherwise grade the question
          let isCorrect;
          if (preGradedResults && question.id in preGradedResults) {
            isCorrect = preGradedResults[question.id];
            console.log(`Using pre-graded result for question ${question.id}: ${isCorrect}`);
          } else {
            isCorrect = await this.isAnswerCorrect(question, userAnswer);
            console.log(`Graded question ${question.id} on-demand: ${isCorrect}`);
          }

          return {
            question: question.question,
            correctAnswer: question.correctAnswer,
            userAnswer: userAnswer,
            isCorrect: isCorrect,
            topic: question.topic,
            difficulty: question.difficulty,
            type: question.type,
            explanation: question.explanation
          };
        })
      );

      // Calculate score
      const correctCount = questionAnalysis.filter(q => q.isCorrect).length;
      const totalQuestions = questionAnalysis.length;
      const percentage = Math.round((correctCount / totalQuestions) * 100);

      // Create prompt for personalized feedback
      const prompt = this.createFeedbackPrompt(practiceQuiz, questionAnalysis, percentage);

      console.log('Sending request to Gemini AI for quiz feedback...');
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text();

      console.log('Received feedback response from Gemini AI');

      // Parse the response into structured feedback
      const feedback = this.parseFeedbackResponse(text, questionAnalysis, percentage);

      console.log('Successfully generated quiz feedback');
      return feedback;
    } catch (error) {
      console.error('Error generating quiz feedback with Gemini:', error);
      throw new Error(`Failed to generate quiz feedback: ${error.message}`);
    }
  }

  /**
   * Check if user's answer is correct
   * @param {Object} question - Question object
   * @param {string} userAnswer - User's answer
   * @returns {Promise<boolean>} Whether the answer is correct
   */
  async isAnswerCorrect(question, userAnswer) {
    if (!userAnswer || userAnswer.trim() === '') return false;

    const correctAnswer = question.correctAnswer.toLowerCase().trim();
    const userAnswerLower = userAnswer.toLowerCase().trim();

    // For multiple choice and true/false, handle both exact match and option prefix formats
    if (question.type === 'multiple_choice' || question.type === 'true_false') {
      // Direct exact match
      if (userAnswerLower === correctAnswer) {
        return true;
      }

      // Handle case where correctAnswer might have option prefix (e.g., "B. Photosynthesis")
      // Extract the answer text after the option label
      const optionPrefixRegex = /^[a-d]\.\s*/i;
      const cleanCorrectAnswer = correctAnswer.replace(optionPrefixRegex, '');

      // Check if user answer matches the cleaned correct answer
      if (userAnswerLower === cleanCorrectAnswer) {
        return true;
      }

      // Handle case where user answer might have option prefix
      const cleanUserAnswer = userAnswerLower.replace(optionPrefixRegex, '');

      // Check various combinations
      return cleanUserAnswer === correctAnswer ||
             cleanUserAnswer === cleanCorrectAnswer;
    }

    // For short answer and essay, use AI-powered grading
    if (question.type === 'short_answer' || question.type === 'essay') {
      try {
        return await this.gradeWrittenAnswer(question, userAnswer);
      } catch (error) {
        console.error('Error grading written answer with AI, falling back to keyword matching:', error);
        // Fallback to simple keyword matching if AI grading fails
        return this.fallbackKeywordGrading(question, userAnswer);
      }
    }

    return false;
  }

  /**
   * Grade written answer using AI
   * @param {Object} question - Question object
   * @param {string} userAnswer - User's answer
   * @returns {Promise<boolean>} Whether the answer is correct
   */
  async gradeWrittenAnswer(question, userAnswer) {
    const prompt = this.createGradingPrompt(question, userAnswer);

    console.log('Grading written answer with AI...');
    const result = await this.model.generateContent(prompt);
    const response = await result.response;
    const text = response.text().toLowerCase().trim();

    // Parse the AI response - look for "correct" or "incorrect"
    const isCorrect = text.includes('correct') && !text.includes('incorrect');

    console.log(`AI grading result: ${isCorrect ? 'correct' : 'incorrect'}`);
    return isCorrect;
  }

  /**
   * Create optimized prompt for grading written answers
   * @param {Object} question - Question object
   * @param {string} userAnswer - User's answer
   * @returns {string} Grading prompt
   */
  createGradingPrompt(question, userAnswer) {
    return `Grade this student answer. Respond with only "correct" or "incorrect".

Question: ${question.question}

Expected Answer: ${question.correctAnswer}

Student Answer: ${userAnswer}

Instructions:
- If the student answer demonstrates understanding of the main concepts, respond "correct"
- Be generous with partial credit - if they show they understand the topic, mark it correct
- Accept different wording, synonyms, and simplified explanations
- Only mark "incorrect" if the answer is clearly wrong, irrelevant, or shows no understanding
- Ignore minor spelling, grammar, or formatting issues
- Focus on whether the student grasps the core concept, not perfect accuracy

Response:`;
  }

  /**
   * Fallback keyword grading for written answers
   * @param {Object} question - Question object
   * @param {string} userAnswer - User's answer
   * @returns {boolean} Whether the answer is correct
   */
  fallbackKeywordGrading(question, userAnswer) {
    const correctAnswer = question.correctAnswer.toLowerCase().trim();
    const userAnswerLower = userAnswer.toLowerCase().trim();

    // Simple keyword matching as fallback
    const correctKeywords = correctAnswer.split(/\s+/).filter(word => word.length > 3);
    const userKeywords = userAnswerLower.split(/\s+/);

    const matchCount = correctKeywords.filter(keyword =>
      userKeywords.some(userWord => userWord.includes(keyword) || keyword.includes(userWord))
    ).length;

    // Consider correct if at least 50% of key concepts are mentioned
    return matchCount >= Math.ceil(correctKeywords.length * 0.5);
  }

  /**
   * Create prompt for feedback generation
   * @param {Object} practiceQuiz - Practice quiz object
   * @param {Array} questionAnalysis - Analysis of each question
   * @param {number} percentage - Overall score percentage
   * @returns {string} Formatted prompt
   */
  createFeedbackPrompt(practiceQuiz, questionAnalysis, percentage) {
    const questionsData = questionAnalysis.map((q, index) =>
      `Question ${index + 1}: ${q.question}
      Correct Answer: ${q.correctAnswer}
      User Answer: ${q.userAnswer}
      Result: ${q.isCorrect ? 'Correct' : 'Incorrect'}
      Topic: ${q.topic}
      Difficulty: ${q.difficulty}
      Type: ${q.type}`
    ).join('\n\n');

    return `You are an AI tutor providing personalized feedback on a practice quiz. Analyze the student's performance and provide constructive, encouraging feedback.

Quiz Information:
- Title: ${practiceQuiz.title}
- Course: ${practiceQuiz.courseName}
- Total Questions: ${questionAnalysis.length}
- Score: ${percentage}% (${questionAnalysis.filter(q => q.isCorrect).length}/${questionAnalysis.length} correct)
- Difficulty Level: ${practiceQuiz.difficulty}
- Topics Covered: ${practiceQuiz.topics.join(', ')}

Question Analysis:
${questionsData}

Please provide feedback in the following JSON format:
{
  "overallFeedback": "General assessment of performance with encouragement",
  "strengths": ["List of topics/areas where student performed well"],
  "areasForImprovement": ["List of topics/areas that need more study"],
  "specificFeedback": [
    {
      "questionNumber": 1,
      "feedback": "Specific feedback for this question",
      "studyTip": "Suggestion for improvement"
    }
  ],
  "studyRecommendations": ["General study recommendations based on performance"],
  "nextSteps": ["Suggested next actions for the student"],
  "encouragement": "Motivational message based on performance level"
}

Guidelines:
- Be encouraging and constructive
- Provide specific, actionable feedback
- Identify patterns in mistakes
- Suggest concrete study strategies
- Acknowledge what the student did well
- Tailor recommendations to the difficulty level and topics
- Keep feedback concise but helpful
- Be honest if the user has a lot of work they need to do or if they have made good progress`;
  }

  /**
   * Parse feedback response from Gemini AI
   * @param {string} response - Raw response from Gemini
   * @param {Array} questionAnalysis - Analysis of each question
   * @param {number} percentage - Overall score percentage
   * @returns {Object} Parsed feedback
   */
  parseFeedbackResponse(response, questionAnalysis, percentage) {
    try {
      console.log('Parsing feedback response...');

      // Clean up the response
      let jsonText = response.trim();

      // Remove markdown code blocks if present
      jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*/g, '');

      // Remove any text before the first {
      const startIndex = jsonText.indexOf('{');
      if (startIndex > 0) {
        jsonText = jsonText.substring(startIndex);
      }

      // Remove any text after the last }
      const endIndex = jsonText.lastIndexOf('}');
      if (endIndex > 0) {
        jsonText = jsonText.substring(0, endIndex + 1);
      }

      // Try to find JSON object in the response
      const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonText = jsonMatch[0];
      }

      const parsedFeedback = JSON.parse(jsonText);

      // Add metadata to the feedback
      const feedback = {
        id: `feedback_${Date.now()}`,
        score: {
          correct: questionAnalysis.filter(q => q.isCorrect).length,
          total: questionAnalysis.length,
          percentage: percentage
        },
        overallFeedback: parsedFeedback.overallFeedback || 'Great effort on completing the practice quiz!',
        strengths: parsedFeedback.strengths || [],
        areasForImprovement: parsedFeedback.areasForImprovement || [],
        specificFeedback: parsedFeedback.specificFeedback || [],
        studyRecommendations: parsedFeedback.studyRecommendations || [],
        nextSteps: parsedFeedback.nextSteps || [],
        encouragement: parsedFeedback.encouragement || 'Keep up the great work!',
        generatedAt: new Date().toISOString(),
        questionAnalysis: questionAnalysis
      };

      return feedback;
    } catch (error) {
      console.error('Error parsing feedback response:', error);
      console.log('Raw response:', response);

      // Fallback: create basic feedback
      return this.createFallbackFeedback(questionAnalysis, percentage);
    }
  }

  /**
   * Create fallback feedback if AI parsing fails
   * @param {Array} questionAnalysis - Analysis of each question
   * @param {number} percentage - Overall score percentage
   * @returns {Object} Basic feedback
   */
  createFallbackFeedback(questionAnalysis, percentage) {
    console.log('Creating fallback feedback');

    const correctCount = questionAnalysis.filter(q => q.isCorrect).length;
    const totalQuestions = questionAnalysis.length;

    let overallFeedback = '';
    let encouragement = '';

    if (percentage >= 90) {
      overallFeedback = 'Excellent work! You demonstrated strong understanding of the material.';
      encouragement = 'Outstanding performance! You\'re well-prepared in this subject area.';
    } else if (percentage >= 80) {
      overallFeedback = 'Good job! You have a solid grasp of most concepts.';
      encouragement = 'Great work! With a little more review, you\'ll master this material completely.';
    } else if (percentage >= 70) {
      overallFeedback = 'You\'re on the right track! There are some areas that could use more attention.';
      encouragement = 'Keep studying! You\'re making good progress and improvement is within reach.';
    } else if (percentage >= 60) {
      overallFeedback = 'You have some understanding of the material, but more study is needed.';
      encouragement = 'Don\'t give up! Focus on the areas you missed and you\'ll see improvement.';
    } else {
      overallFeedback = 'This material needs more attention. Consider reviewing the source material thoroughly.';
      encouragement = 'Every expert was once a beginner. Use this as motivation to dive deeper into the material.';
    }

    return {
      id: `fallback_feedback_${Date.now()}`,
      score: {
        correct: correctCount,
        total: totalQuestions,
        percentage: percentage
      },
      overallFeedback: overallFeedback,
      strengths: correctCount > 0 ? ['Answered some questions correctly'] : [],
      areasForImprovement: ['Review the material more thoroughly', 'Practice more questions'],
      specificFeedback: [],
      studyRecommendations: [
        'Review the source material',
        'Take notes on key concepts',
        'Practice with similar questions'
      ],
      nextSteps: [
        'Identify specific topics that need more attention',
        'Create a study schedule',
        'Take another practice quiz after reviewing'
      ],
      encouragement: encouragement,
      generatedAt: new Date().toISOString(),
      questionAnalysis: questionAnalysis,
      source: 'fallback'
    };
  }
}

module.exports = new PracticeQuizService();
