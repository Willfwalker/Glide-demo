const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');

class LearnService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    this.openaiApiKey = process.env.OPENAI_API_KEY;
  }

  /**
   * Generate a lesson plan for a specific topic
   * @param {string} topic - The topic to create a lesson for
   * @param {string} difficulty - Difficulty level (beginner, intermediate, advanced)
   * @param {string} learningStyle - Learning style preference (visual, auditory, kinesthetic, reading)
   * @param {Array} documents - Optional related documents for context
   * @returns {Promise<Object>} Generated lesson plan
   */
  async generateLesson(topic, difficulty = 'beginner', learningStyle = 'visual', documents = []) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Generating lesson for topic: ${topic}, difficulty: ${difficulty}, style: ${learningStyle} (attempt ${attempt}/${maxRetries})`);

        // Combine document content if provided
        const contextContent = documents.length > 0
          ? documents.map(doc => `Document: ${doc.name}\nContent: ${doc.content}\n\n`).join('')
          : '';

        const prompt = this.createLessonPrompt(topic, difficulty, learningStyle, contextContent);

        console.log('Sending lesson generation request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received lesson response from Gemini AI');

        // Parse the response into a structured lesson
        const lesson = this.parseLessonResponse(text, topic, difficulty, learningStyle);

        // Get YouTube video recommendations for all learning styles
        console.log('Getting YouTube video recommendations for enhanced learning...');
        try {
          const VideoRecommenderService = require('./videoRecommenderService');
          const videoRecommenderService = new VideoRecommenderService();
          const videoRecommendations = await videoRecommenderService.getVideoRecommendations(
            topic,
            'undergraduate', // Default academic level
            'educational',
            5 // Limit to 5 videos
          );

          if (videoRecommendations.success && videoRecommendations.videos.length > 0) {
            // Add video recommendations to the lesson
            lesson.videoRecommendations = videoRecommendations.videos;

            // Add videos to each section for context-specific learning
            lesson.sections.forEach(section => {
              // Find videos most relevant to this section
              const sectionVideos = videoRecommendations.videos.filter(video =>
                video.title.toLowerCase().includes(section.title.toLowerCase()) ||
                section.title.toLowerCase().includes(video.title.toLowerCase().split(' ')[0])
              ).slice(0, 2); // Max 2 videos per section

              if (sectionVideos.length > 0) {
                section.relatedVideos = sectionVideos;
              }
            });
          }
        } catch (videoError) {
          console.warn('Failed to get video recommendations, continuing with text-only lesson:', videoError.message);
        }

        console.log('Successfully generated lesson');
        return lesson;
      } catch (error) {
        console.error(`Error generating lesson with Gemini (attempt ${attempt}/${maxRetries}):`, error);
        lastError = error;

        // If it's a 503 (overloaded) error and we have retries left, wait and try again
        if (error.status === 503 && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`Gemini API overloaded, waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        // If it's the last attempt or a different error, break
        break;
      }
    }

    // If all retries failed, provide a fallback lesson
    console.warn('All Gemini AI attempts failed, providing fallback lesson');
    return this.createFallbackLesson(topic, difficulty, learningStyle);
  }

  /**
   * Answer a question about a specific topic or lesson
   * @param {string} question - The user's question
   * @param {Object} lessonContext - Current lesson context
   * @param {Array} documents - Related documents for context
   * @returns {Promise<Object>} Answer with explanations
   */
  async answerQuestion(question, lessonContext = null, documents = []) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Answering question: ${question.substring(0, 100)}... (attempt ${attempt}/${maxRetries})`);

        // Combine document content if provided
        const contextContent = documents.length > 0
          ? documents.map(doc => `Document: ${doc.name}\nContent: ${doc.content}\n\n`).join('')
          : '';

        const prompt = this.createQuestionPrompt(question, lessonContext, contextContent);

        console.log('Sending question to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received answer from Gemini AI');

        // Parse the response into a structured answer
        const answer = this.parseAnswerResponse(text, question);

        console.log('Successfully generated answer');
        return answer;
      } catch (error) {
        console.error(`Error answering question with Gemini (attempt ${attempt}/${maxRetries}):`, error);
        lastError = error;

        // If it's a 503 (overloaded) error and we have retries left, wait and try again
        if (error.status === 503 && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`Gemini API overloaded, waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        // If it's the last attempt or a different error, break
        break;
      }
    }

    // If all retries failed, provide a fallback answer
    console.warn('All Gemini AI attempts failed, providing fallback answer');
    return this.createFallbackAnswer(question, lessonContext);
  }

  /**
   * Generate a personalized learning path for a topic
   * @param {string} topic - The main topic
   * @param {string} currentLevel - User's current knowledge level
   * @param {string} goalLevel - Desired knowledge level
   * @param {number} timeAvailable - Available study time in hours
   * @returns {Promise<Object>} Personalized learning path
   */
  async generateLearningPath(topic, currentLevel = 'beginner', goalLevel = 'intermediate', timeAvailable = 10) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Generating learning path for ${topic}: ${currentLevel} → ${goalLevel} (${timeAvailable}h) (attempt ${attempt}/${maxRetries})`);

        const prompt = this.createLearningPathPrompt(topic, currentLevel, goalLevel, timeAvailable);

        console.log('Sending learning path request to Gemini AI...');
        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        console.log('Received learning path response from Gemini AI');

        // Parse the response into a structured learning path
        const learningPath = this.parseLearningPathResponse(text, topic, currentLevel, goalLevel, timeAvailable);

        console.log('Successfully generated learning path');
        return learningPath;
      } catch (error) {
        console.error(`Error generating learning path with Gemini (attempt ${attempt}/${maxRetries}):`, error);
        lastError = error;

        // If it's a 503 (overloaded) error and we have retries left, wait and try again
        if (error.status === 503 && attempt < maxRetries) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 2s, 4s, 8s
          console.log(`Gemini API overloaded, waiting ${waitTime}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
          continue;
        }

        // If it's the last attempt or a different error, break
        break;
      }
    }

    // If all retries failed, provide a fallback learning path
    console.warn('All Gemini AI attempts failed, providing fallback learning path');
    return this.createFallbackLearningPath(topic, currentLevel, goalLevel, timeAvailable);
  }

  /**
   * Create prompt for lesson generation with adaptive teaching approaches
   */
  createLessonPrompt(topic, difficulty, learningStyle, contextContent) {
    const skillLevelPrompt = this.getSkillLevelPrompt(difficulty);
    const learningStylePrompt = this.getLearningStylePrompt(learningStyle);
    const combinedApproach = this.getCombinedTeachingApproach(difficulty, learningStyle);

    return `
You are an expert tutor teaching a student about "${topic}". ${skillLevelPrompt.introduction} ${learningStylePrompt.introduction}

${contextContent ? `Context from user's documents:\n${contextContent}\n` : ''}

TEACHING APPROACH:
${combinedApproach}

SKILL LEVEL CONSIDERATIONS (${difficulty.toUpperCase()}):
${skillLevelPrompt.considerations}

LEARNING STYLE ADAPTATIONS (${learningStyle.toUpperCase()}):
${learningStylePrompt.adaptations}

Create a lesson with the following structure in JSON format:

{
  "title": "Lesson title",
  "topic": "${topic}",
  "difficulty": "${difficulty}",
  "learningStyle": "${learningStyle}",
  "estimatedDuration": "Duration in minutes",
  "objectives": ["Learning objective 1", "Learning objective 2"],
  "sections": [
    {
      "title": "Section title",
      "type": "introduction|explanation|example|practice|summary",
      "content": "Detailed content following the teaching approach above",
      "videoTopics": ["Specific video topics that would help explain this section"],
      "activities": ["${learningStylePrompt.activities}"],
      "keyPoints": ["Key point 1", "Key point 2"],
      "visualAids": ["${learningStylePrompt.visualElements}"],
      "practiceExercises": ["${skillLevelPrompt.practiceType}"]
    }
  ],
  "assessmentQuestions": [
    {
      "question": "Question text (${skillLevelPrompt.questionComplexity})",
      "type": "multiple-choice|short-answer|true-false",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Correct answer",
      "explanation": "Why this is correct with ${skillLevelPrompt.explanationDepth}"
    }
  ],
  "nextSteps": ["What to study next", "Additional resources"],
  "prerequisites": ["What should be known before this lesson"]
}

${skillLevelPrompt.contentGuidelines}
${learningStylePrompt.contentGuidelines}
`;
  }

  /**
   * Get skill level specific prompting approach
   */
  getSkillLevelPrompt(difficulty) {
    const prompts = {
      beginner: {
        introduction: "You are teaching someone who is completely new to this topic.",
        considerations: `
- Start with fundamental concepts and basic definitions
- Use simple, clear language without jargon
- Provide step-by-step explanations
- Include plenty of analogies and real-world connections
- Break complex ideas into smaller, digestible parts
- Encourage and reassure the student frequently
- Assume no prior knowledge of the subject`,
        questionComplexity: "simple, foundational questions",
        explanationDepth: "detailed, step-by-step explanations",
        practiceType: "basic exercises with guided solutions",
        contentGuidelines: "Focus on building confidence and foundational understanding. Use encouraging language and celebrate small wins."
      },
      intermediate: {
        introduction: "You are teaching someone who has some basic knowledge but wants to deepen their understanding.",
        considerations: `
- Build on existing knowledge and make connections
- Introduce more complex concepts and terminology
- Provide examples that show practical applications
- Challenge the student with moderate complexity
- Include some problem-solving scenarios
- Connect new concepts to previously learned material
- Encourage critical thinking and analysis`,
        questionComplexity: "moderately challenging questions that require application",
        explanationDepth: "thorough explanations with reasoning",
        practiceType: "application exercises with some independence",
        contentGuidelines: "Balance challenge with support. Encourage deeper thinking and connections between concepts."
      },
      advanced: {
        introduction: "You are teaching someone who already has solid knowledge and wants to master advanced concepts.",
        considerations: `
- Dive into complex theories and advanced applications
- Use technical terminology appropriately
- Present challenging scenarios and edge cases
- Encourage independent problem-solving
- Discuss current research and developments
- Explore interdisciplinary connections
- Challenge assumptions and encourage innovation`,
        questionComplexity: "complex, analytical questions requiring synthesis",
        explanationDepth: "concise but comprehensive explanations",
        practiceType: "challenging problems requiring independent analysis",
        contentGuidelines: "Push boundaries and encourage mastery. Focus on nuanced understanding and practical expertise."
      }
    };
    return prompts[difficulty] || prompts.beginner;
  }

  /**
   * Get learning style specific adaptations
   */
  getLearningStylePrompt(learningStyle) {
    const prompts = {
      visual: {
        introduction: "This student learns best through visual content and spatial understanding.",
        adaptations: `
- Include detailed descriptions of diagrams, charts, and visual representations
- Use spatial metaphors and visual analogies
- Suggest mind maps, flowcharts, and concept maps
- Describe visual patterns and relationships
- Include color-coding and visual organization strategies
- Reference visual media and demonstrations`,
        activities: "Create visual diagrams, draw concept maps, use color-coding systems",
        visualElements: "Diagrams, charts, infographics, visual metaphors, spatial layouts",
        contentGuidelines: "Emphasize visual descriptions and spatial relationships. Suggest visual study techniques."
      },
      auditory: {
        introduction: "This student learns best through listening and verbal processing.",
        adaptations: `
- Use conversational tone and verbal explanations
- Include discussion questions and verbal reasoning
- Suggest listening to lectures, podcasts, or audio content
- Use rhythm, rhymes, or verbal patterns when helpful
- Encourage reading aloud and verbal repetition
- Include opportunities for verbal explanation and discussion`,
        activities: "Explain concepts aloud, create verbal mnemonics, discuss with others",
        visualElements: "Audio descriptions, verbal cues, discussion prompts",
        contentGuidelines: "Use conversational language and encourage verbal processing. Include listening-based activities."
      },
      kinesthetic: {
        introduction: "This student learns best through hands-on activities and physical engagement.",
        adaptations: `
- Include hands-on experiments and practical activities
- Use physical metaphors and movement-based analogies
- Suggest building, creating, or manipulating objects
- Include real-world applications and practical examples
- Encourage active participation and experimentation
- Break learning into active, engaging segments`,
        activities: "Build models, conduct experiments, create physical representations, practice skills",
        visualElements: "Physical demonstrations, hands-on activities, interactive elements",
        contentGuidelines: "Emphasize doing and experiencing. Include plenty of practical, hands-on activities."
      },
      reading: {
        introduction: "This student learns best through reading, writing, and text-based activities.",
        adaptations: `
- Provide detailed written explanations and descriptions
- Include extensive reading materials and references
- Suggest note-taking and written reflection activities
- Use lists, outlines, and structured text formats
- Encourage written practice and documentation
- Include vocabulary building and definition work`,
        activities: "Take detailed notes, create written summaries, make lists and outlines",
        visualElements: "Text-based materials, written exercises, structured documents",
        contentGuidelines: "Provide rich textual content and encourage written engagement. Use clear, well-organized text."
      }
    };
    return prompts[learningStyle] || prompts.visual;
  }

  /**
   * Get combined teaching approach based on skill level and learning style
   */
  getCombinedTeachingApproach(difficulty, learningStyle) {
    const approaches = {
      'beginner-visual': "Use simple visual aids and diagrams to introduce basic concepts. Start with clear, labeled illustrations and build complexity gradually.",
      'beginner-auditory': "Use conversational explanations with simple language. Include verbal repetition and encourage the student to explain concepts back.",
      'beginner-kinesthetic': "Start with hands-on activities and physical demonstrations. Use tangible examples and encourage active participation from the beginning.",
      'beginner-reading': "Provide clear, well-structured text with definitions and step-by-step written instructions. Use bullet points and organized layouts.",

      'intermediate-visual': "Use more complex diagrams and visual relationships. Show connections between concepts through visual mapping and advanced graphics.",
      'intermediate-auditory': "Engage in deeper discussions and verbal analysis. Use questioning techniques to guide discovery and understanding.",
      'intermediate-kinesthetic': "Include problem-solving activities and practical applications. Encourage experimentation and hands-on exploration.",
      'intermediate-reading': "Provide comprehensive reading materials with analysis questions. Encourage written reflection and detailed note-taking.",

      'advanced-visual': "Use sophisticated visual representations and complex diagrams. Show advanced relationships and system-level thinking.",
      'advanced-auditory': "Engage in expert-level discussions and debates. Encourage verbal analysis of complex scenarios and theories.",
      'advanced-kinesthetic': "Include advanced practical applications and real-world problem-solving. Encourage innovation and creative solutions.",
      'advanced-reading': "Provide in-depth written analysis and research-based content. Encourage critical written evaluation and synthesis."
    };

    const key = `${difficulty}-${learningStyle}`;
    return approaches[key] || "Adapt teaching approach to student's needs with appropriate complexity and learning style considerations.";
  }

  /**
   * Get learning path strategy based on current and goal levels
   */
  getLearningPathStrategy(currentLevel, goalLevel) {
    const strategies = {
      'beginner-beginner': "Focus on building solid foundational knowledge with plenty of practice and reinforcement.",
      'beginner-intermediate': "Start with fundamentals and gradually introduce more complex concepts. Include bridge topics that connect basic and intermediate knowledge.",
      'beginner-advanced': "Design a comprehensive journey from basics to mastery. Include multiple intermediate milestones and extensive practice at each level.",
      'intermediate-intermediate': "Deepen existing knowledge and fill any gaps. Focus on practical applications and real-world scenarios.",
      'intermediate-advanced': "Build on existing knowledge to reach expert level. Include advanced theory, complex applications, and independent problem-solving.",
      'advanced-advanced': "Focus on mastery, specialization, and cutting-edge developments. Include research, innovation, and expert-level challenges."
    };

    const key = `${currentLevel}-${goalLevel}`;
    return strategies[key] || "Create a progressive learning path that builds systematically from current knowledge to desired expertise level.";
  }

  /**
   * Create prompt for question answering
   */
  createQuestionPrompt(question, lessonContext, contextContent) {
    const contextInfo = lessonContext ? `
Current lesson context:
- Topic: ${lessonContext.topic}
- Difficulty: ${lessonContext.difficulty}
- Learning Style: ${lessonContext.learningStyle}
- Current section: ${lessonContext.currentSection || 'N/A'}
` : '';

    // Get adaptive prompting if we have lesson context
    let adaptiveGuidance = '';
    if (lessonContext && lessonContext.difficulty && lessonContext.learningStyle) {
      const skillPrompt = this.getSkillLevelPrompt(lessonContext.difficulty);
      const stylePrompt = this.getLearningStylePrompt(lessonContext.learningStyle);
      adaptiveGuidance = `
ANSWER APPROACH:
- Skill Level (${lessonContext.difficulty}): ${skillPrompt.explanationDepth}
- Learning Style (${lessonContext.learningStyle}): ${stylePrompt.adaptations}
`;
    }

    return `
You are an expert tutor answering a student's question. Provide a clear, educational response tailored to their learning needs.

${contextInfo}
${adaptiveGuidance}

${contextContent ? `Related documents:\n${contextContent}\n` : ''}

Student's question: "${question}"

Provide your response in JSON format:

{
  "answer": "Clear, comprehensive answer adapted to the student's level and learning style",
  "explanation": "Step-by-step explanation following the approach above",
  "examples": ["Relevant example 1", "Relevant example 2"],
  "analogies": ["Helpful analogy tailored to learning style"],
  "visualAids": ["Visual descriptions if visual learner", "Diagrams or charts to suggest"],
  "activities": ["Hands-on activities if kinesthetic learner", "Practice exercises"],
  "relatedConcepts": ["Related concept 1", "Related concept 2"],
  "furtherReading": ["Suggested topic 1", "Suggested topic 2"],
  "difficulty": "beginner|intermediate|advanced",
  "confidence": "high|medium|low"
}

Make your answer educational, encouraging, and perfectly adapted to the student's skill level and learning style.
`;
  }

  /**
   * Create prompt for learning path generation
   */
  createLearningPathPrompt(topic, currentLevel, goalLevel, timeAvailable) {
    const currentLevelPrompt = this.getSkillLevelPrompt(currentLevel);
    const goalLevelPrompt = this.getSkillLevelPrompt(goalLevel);
    const pathStrategy = this.getLearningPathStrategy(currentLevel, goalLevel);

    return `
You are an expert learning coach creating a personalized learning journey for a student who wants to learn "${topic}". Design this path to guide the student step-by-step through their learning process.

STUDENT PROFILE:
- Current level: ${currentLevel} - ${currentLevelPrompt.introduction}
- Goal level: ${goalLevel} - ${goalLevelPrompt.introduction}
- Available time: ${timeAvailable} hours

LEARNING PATH STRATEGY:
${pathStrategy}

PROGRESSION APPROACH:
- Start with: ${currentLevelPrompt.considerations}
- Progress toward: ${goalLevelPrompt.considerations}
- Ensure smooth transitions between complexity levels

Create a structured learning path in JSON format:

{
  "title": "Learning Path Title",
  "topic": "${topic}",
  "currentLevel": "${currentLevel}",
  "goalLevel": "${goalLevel}",
  "totalHours": ${timeAvailable},
  "estimatedCompletion": "X weeks",
  "milestones": [
    {
      "title": "Milestone title",
      "description": "What will be achieved",
      "estimatedHours": 2,
      "lessons": [
        {
          "title": "Lesson title",
          "duration": "30 minutes",
          "type": "theory|practice|assessment",
          "description": "Brief description"
        }
      ]
    }
  ],
  "prerequisites": ["Prerequisite 1", "Prerequisite 2"],
  "resources": [
    {
      "type": "video|article|practice|book",
      "title": "Resource title",
      "description": "Brief description",
      "estimatedTime": "Duration"
    }
  ],
  "assessments": [
    {
      "milestone": "After which milestone",
      "type": "quiz|project|assignment",
      "description": "Assessment description"
    }
  ]
}

Make the path progressive, achievable, and well-structured for the available time. Write descriptions and content that speak directly to the student, encouraging them throughout their learning journey.
`;
  }

  /**
   * Parse lesson response from Gemini
   */
  parseLessonResponse(text, topic, difficulty, learningStyle) {
    try {
      // Try to extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);

        // Format content in all sections for better readability
        if (parsed.sections && Array.isArray(parsed.sections)) {
          parsed.sections = parsed.sections.map(section => ({
            ...section,
            content: this.formatExplanationText(section.content || '')
          }));
        }

        return {
          ...parsed,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
          source: 'ai_generated'
        };
      }
    } catch (error) {
      console.warn('Failed to parse lesson JSON, using fallback');
    }

    // Fallback lesson structure
    return {
      id: Date.now().toString(),
      title: `Introduction to ${topic}`,
      topic,
      difficulty,
      learningStyle,
      estimatedDuration: "45 minutes",
      objectives: [`Understand the basics of ${topic}`, `Apply key concepts`],
      sections: [
        {
          title: "Introduction",
          type: "introduction",
          content: `Welcome to learning about ${topic}. This lesson will cover the fundamental concepts.`,
          keyPoints: [`${topic} is an important concept`, "We'll explore practical applications"]
        }
      ],
      assessmentQuestions: [],
      nextSteps: ["Practice with examples", "Explore advanced topics"],
      prerequisites: ["Basic understanding recommended"],
      createdAt: new Date().toISOString(),
      source: 'ai_fallback'
    };
  }

  /**
   * Parse answer response from Gemini
   */
  parseAnswerResponse(text, question) {
    try {
      // Try to extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);

        // Format the explanation text for better readability
        if (parsed.explanation) {
          parsed.explanation = this.formatExplanationText(parsed.explanation);
        }

        return {
          ...parsed,
          id: Date.now().toString(),
          question,
          createdAt: new Date().toISOString(),
          source: 'ai_generated'
        };
      }
    } catch (error) {
      console.warn('Failed to parse answer JSON, using fallback');
    }

    // Fallback answer structure with formatted text
    const formattedText = this.formatExplanationText(text);
    return {
      id: Date.now().toString(),
      question,
      answer: formattedText.substring(0, 500) + (formattedText.length > 500 ? '...' : ''),
      explanation: "This is a general response to your question.",
      examples: [],
      analogies: [],
      relatedConcepts: [],
      furtherReading: [],
      difficulty: "intermediate",
      confidence: "medium",
      createdAt: new Date().toISOString(),
      source: 'ai_fallback'
    };
  }

  /**
   * Format explanation text for better readability
   * @param {string} text - Raw explanation text
   * @returns {string} Formatted explanation text
   */
  formatExplanationText(text) {
    if (!text || typeof text !== 'string') {
      return text;
    }

    let formatted = text;

    // Add line breaks before numbered points (1., 2., 3., etc.)
    formatted = formatted.replace(/(\*\*)?(\d+\.\s)/g, '\n\n$1$2');

    // Add line breaks before lettered points (a., b., c., etc.) - only at start of line or after whitespace
    formatted = formatted.replace(/(^|\n)(\*\*)?([a-z]\.\s)/gm, '$1\n$2$3');

    // Add line breaks before bullet points (•, -, *)
    formatted = formatted.replace(/(\*\*)?([•\-\*]\s)/g, '\n\n$1$2');

    // Add line breaks before bold headers (**Header:**)
    formatted = formatted.replace(/(\*\*[^*]+:\*\*)/g, '\n\n$1');

    // Add line breaks before step indicators (Step 1:, Phase 1:, etc.)
    formatted = formatted.replace(/(\*\*)?(Step|Phase|Stage)\s+\d+:/gi, '\n\n$1$2 $3:');

    // Clean up multiple consecutive line breaks
    formatted = formatted.replace(/\n{3,}/g, '\n\n');

    // Remove leading/trailing whitespace
    formatted = formatted.trim();

    return formatted;
  }

  /**
   * Parse learning path response from Gemini
   */
  parseLearningPathResponse(text, topic, currentLevel, goalLevel, timeAvailable) {
    try {
      // Try to extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          ...parsed,
          id: Date.now().toString(),
          createdAt: new Date().toISOString(),
          source: 'ai_generated'
        };
      }
    } catch (error) {
      console.warn('Failed to parse learning path JSON, using fallback');
    }

    // Fallback learning path structure
    return {
      id: Date.now().toString(),
      title: `${topic} Learning Path`,
      topic,
      currentLevel,
      goalLevel,
      totalHours: timeAvailable,
      estimatedCompletion: "2-4 weeks",
      milestones: [
        {
          title: "Foundation",
          description: `Build basic understanding of ${topic}`,
          estimatedHours: Math.ceil(timeAvailable * 0.4),
          lessons: [
            {
              title: `Introduction to ${topic}`,
              duration: "45 minutes",
              type: "theory",
              description: "Core concepts and terminology"
            }
          ]
        }
      ],
      prerequisites: ["Basic knowledge recommended"],
      resources: [],
      assessments: [],
      createdAt: new Date().toISOString(),
      source: 'ai_fallback'
    };
  }

  /**
   * Get video recommendations for a topic using the video recommender service
   * @param {string} topic - The topic to get videos for
   * @param {string} academicLevel - Academic level for the videos
   * @param {number} maxResults - Maximum number of videos to return
   * @returns {Promise<Array>} Array of video recommendations
   */
  async getVideoRecommendations(topic, academicLevel = 'undergraduate', maxResults = 5) {
    try {
      const VideoRecommenderService = require('./videoRecommenderService');
      const videoRecommenderService = new VideoRecommenderService();
      const videoRecommendations = await videoRecommenderService.getVideoRecommendations(
        topic,
        academicLevel,
        'educational',
        maxResults
      );

      if (videoRecommendations.success && videoRecommendations.videos.length > 0) {
        return videoRecommendations.videos;
      }

      return [];
    } catch (error) {
      console.error('Error getting video recommendations:', error);
      return [];
    }
  }



  /**
   * Create a fallback answer when AI is unavailable
   * @param {string} question - The user's question
   * @param {Object} lessonContext - Current lesson context
   * @returns {Object} Fallback answer structure
   */
  createFallbackAnswer(question, lessonContext = null) {
    console.log('Creating fallback answer for:', question.substring(0, 100));

    // Extract topic from question or lesson context
    const topic = lessonContext?.topic || this.extractTopicFromQuestion(question);

    return {
      id: Date.now().toString(),
      question,
      answer: `I apologize, but our AI assistant is currently experiencing high demand and is temporarily unavailable.

However, I can provide some general guidance about your question: "${question}"

This is an excellent question about ${topic}. To get a comprehensive answer, I recommend:

1. **Research reliable sources**: Look for academic articles, textbooks, or educational websites that cover this topic in detail.

2. **Break down the question**: Try to identify the key concepts or components within your question and research each one separately.

3. **Seek expert guidance**: Consider reaching out to teachers, professors, or subject matter experts who can provide detailed explanations.

4. **Try again later**: Our AI assistant will be back online soon and can provide a much more detailed, personalized answer to your question.

In the meantime, you might find it helpful to explore related topics or create a lesson on this subject using our Learn tool.`,
      explanation: "This is a general response provided when our AI service is temporarily unavailable due to high demand.",
      examples: [
        "Try breaking your question into smaller, more specific parts",
        "Look for educational videos or articles on this topic",
        "Consider creating a lesson about this topic to explore it systematically"
      ],
      analogies: [
        "Think of learning like building a house - you need a strong foundation before adding the details"
      ],
      relatedConcepts: [
        `Core concepts related to ${topic}`,
        "Fundamental principles",
        "Practical applications"
      ],
      furtherReading: [
        `Introduction to ${topic}`,
        `Advanced concepts in ${topic}`,
        `Real-world applications of ${topic}`
      ],
      difficulty: "intermediate",
      confidence: "low",
      createdAt: new Date().toISOString(),
      source: 'fallback_answer'
    };
  }

  /**
   * Extract topic from question text
   * @param {string} question - The user's question
   * @returns {string} Extracted topic
   */
  extractTopicFromQuestion(question) {
    // Simple topic extraction - look for key phrases
    const lowerQuestion = question.toLowerCase();

    if (lowerQuestion.includes('neural network') || lowerQuestion.includes('machine learning')) {
      return 'machine learning and neural networks';
    } else if (lowerQuestion.includes('photosynthesis')) {
      return 'photosynthesis';
    } else if (lowerQuestion.includes('math') || lowerQuestion.includes('algebra') || lowerQuestion.includes('calculus')) {
      return 'mathematics';
    } else if (lowerQuestion.includes('history')) {
      return 'history';
    } else if (lowerQuestion.includes('physics')) {
      return 'physics';
    } else if (lowerQuestion.includes('chemistry')) {
      return 'chemistry';
    } else if (lowerQuestion.includes('biology')) {
      return 'biology';
    } else {
      return 'this subject';
    }
  }

  /**
   * Create a fallback learning path when AI is unavailable
   * @param {string} topic - The main topic
   * @param {string} currentLevel - User's current knowledge level
   * @param {string} goalLevel - Desired knowledge level
   * @param {number} timeAvailable - Available study time in hours
   * @returns {Object} Fallback learning path structure
   */
  createFallbackLearningPath(topic, currentLevel, goalLevel, timeAvailable) {
    console.log('Creating fallback learning path for:', topic);

    const foundationHours = Math.ceil(timeAvailable * 0.4);
    const practiceHours = Math.ceil(timeAvailable * 0.4);
    const advancedHours = timeAvailable - foundationHours - practiceHours;

    return {
      id: Date.now().toString(),
      title: `${topic} Learning Path (${currentLevel} → ${goalLevel})`,
      topic,
      currentLevel,
      goalLevel,
      totalHours: timeAvailable,
      estimatedCompletion: timeAvailable <= 10 ? "2-3 weeks" : timeAvailable <= 20 ? "4-6 weeks" : "6-8 weeks",
      milestones: [
        {
          title: "Foundation Building",
          description: `Establish a solid understanding of ${topic} fundamentals and core concepts.`,
          estimatedHours: foundationHours,
          lessons: [
            {
              title: `Introduction to ${topic}`,
              duration: "45 minutes",
              type: "theory",
              description: "Overview of key concepts and terminology"
            },
            {
              title: "Core Principles",
              duration: "60 minutes",
              type: "theory",
              description: "Understanding the fundamental principles"
            },
            {
              title: "Basic Applications",
              duration: "45 minutes",
              type: "practice",
              description: "Simple examples and exercises"
            }
          ]
        },
        {
          title: "Skill Development",
          description: `Build practical skills and deepen understanding of ${topic} through hands-on practice.`,
          estimatedHours: practiceHours,
          lessons: [
            {
              title: "Practical Exercises",
              duration: "90 minutes",
              type: "practice",
              description: "Hands-on practice with guided exercises"
            },
            {
              title: "Problem Solving",
              duration: "60 minutes",
              type: "practice",
              description: "Apply concepts to solve real problems"
            },
            {
              title: "Review and Reinforcement",
              duration: "45 minutes",
              type: "assessment",
              description: "Test understanding and identify gaps"
            }
          ]
        }
      ],
      prerequisites: [
        "Basic reading comprehension",
        "Willingness to learn and practice",
        currentLevel === 'beginner' ? "No prior knowledge required" : `Basic understanding of ${topic}`
      ],
      resources: [
        {
          type: "article",
          title: `Introduction to ${topic}`,
          description: "Foundational reading material",
          estimatedTime: "30 minutes"
        },
        {
          type: "video",
          title: `${topic} Explained`,
          description: "Visual explanation of key concepts",
          estimatedTime: "45 minutes"
        },
        {
          type: "practice",
          title: "Practice Exercises",
          description: "Hands-on activities to reinforce learning",
          estimatedTime: "60 minutes"
        }
      ],
      assessments: [
        {
          milestone: "Foundation Building",
          type: "quiz",
          description: "Test understanding of basic concepts"
        },
        {
          milestone: "Skill Development",
          type: "project",
          description: "Apply skills in a practical project"
        }
      ],
      createdAt: new Date().toISOString(),
      source: 'fallback_path'
    };
  }

  /**
   * Create a fallback lesson when AI is unavailable
   * @param {string} topic - The topic to create a lesson for
   * @param {string} difficulty - Difficulty level
   * @param {string} learningStyle - Learning style preference
   * @returns {Object} Fallback lesson structure
   */
  createFallbackLesson(topic, difficulty, learningStyle) {
    console.log('Creating fallback lesson for:', topic);

    return {
      id: Date.now().toString(),
      title: `Introduction to ${topic}`,
      topic,
      difficulty,
      learningStyle,
      estimatedDuration: "45 minutes",
      objectives: [
        `Understand the fundamental concepts of ${topic}`,
        `Identify key principles and terminology`,
        `Apply basic concepts in practical scenarios`
      ],
      sections: [
        {
          title: "Welcome to Your Lesson",
          type: "introduction",
          content: `Welcome to your lesson on ${topic}!

We're sorry that our AI tutor is temporarily unavailable due to high demand. Don't worry - we've prepared this foundational lesson to get you started on your learning journey.

${topic} is an important subject that will build foundational knowledge for your further learning. In this lesson, you'll discover the core concepts and gain a solid understanding of the basics.`,
          keyPoints: [
            `${topic} is a fundamental concept worth understanding`,
            "This lesson provides a solid foundation for further learning",
            "You can always regenerate a more detailed lesson when our AI is available"
          ],
          videoTopics: [
            `Introduction to ${topic}`,
            `${topic} explained simply`,
            `${topic} examples and applications`
          ],
          activities: learningStyle === 'kinesthetic' ? [
            "Take notes by hand while reading",
            "Create flashcards for key terms",
            "Practice explaining concepts out loud"
          ] : []
        },
        {
          title: "Core Concepts",
          type: "explanation",
          content: `Let's explore the fundamental aspects of ${topic}.

Key areas to focus on:
• Definition and basic principles
• Historical context and development
• Real-world applications and examples
• Common terminology and vocabulary

Take your time to understand each concept before moving on to the next section.`,
          keyPoints: [
            "Focus on understanding rather than memorization",
            "Connect new concepts to what you already know",
            "Ask questions and seek additional resources when needed"
          ]
        },
        {
          title: "Next Steps",
          type: "summary",
          content: `Congratulations on completing this introductory lesson on ${topic}!

To continue your learning journey:
1. Try regenerating this lesson when our AI is available for a more personalized experience
2. Look for additional resources on this topic
3. Practice applying what you've learned
4. Consider exploring related subjects

Remember, learning is a process. Take your time and don't hesitate to revisit concepts as needed.`,
          keyPoints: [
            "This is just the beginning of your learning journey",
            "Regular practice and review will help reinforce your understanding",
            "Our AI will provide more detailed, personalized lessons when available"
          ]
        }
      ],
      assessmentQuestions: [
        {
          question: `What are the main areas of focus when learning about ${topic}?`,
          type: "short-answer",
          options: [],
          correctAnswer: "Definition and principles, historical context, real-world applications, and terminology",
          explanation: "These four areas provide a comprehensive foundation for understanding any new topic."
        }
      ],
      nextSteps: [
        "Try regenerating this lesson when AI is available",
        `Search for additional resources about ${topic}`,
        "Practice explaining the concepts to someone else",
        "Look for real-world examples and applications"
      ],
      prerequisites: ["Basic reading comprehension", "Willingness to learn"],
      createdAt: new Date().toISOString(),
      source: 'fallback_lesson'
    };
  }

  /**
   * Test the Gemini connection
   * @returns {Promise<boolean>} Connection status
   */
  async testConnection() {
    try {
      const result = await this.model.generateContent('Say "Hello" if you can hear me.');
      const response = await result.response;
      const text = response.text();

      console.log('Learn service test response:', text);
      return text.toLowerCase().includes('hello');
    } catch (error) {
      console.error('Learn service connection test failed:', error);
      return false;
    }
  }
}

module.exports = new LearnService();
