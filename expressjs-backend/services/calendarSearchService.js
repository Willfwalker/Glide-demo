const canvasService = require('./canvasService');
const firebaseService = require('./firebaseService');
const googleService = require('./googleService');
const BaseGeminiService = require('./baseGeminiService');

/**
 * Calendar Search Service
 * Comprehensive search for class schedules across multiple sources:
 * 1. Canvas course data
 * 2. Syllabus documents (Google Docs)
 * 3. Canvas course files (uploaded by teachers)
 */
class CalendarSearchService extends BaseGeminiService {
  constructor() {
    super();
    this.timePatterns = [
      // Standard time formats
      /(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)/g,
      /(\d{1,2}):(\d{2})/g,
      // Time ranges
      /(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)/g,
      /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g,
      // Military time
      /(\d{4})\s*-\s*(\d{4})/g,
    ];

    this.dayPatterns = [
      // Full day names
      /(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/gi,
      // Abbreviated day names
      /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/gi,
      // Single letter abbreviations
      /\b([MTWRFSU])\b/g,
      // Multiple days patterns
      /(M\s*W\s*F|T\s*R|MW|TR|MWF|TTH)/gi,
    ];

    this.classroomPatterns = [
      // Building and room patterns
      /([A-Z]{2,4})\s*(\d{2,4}[A-Z]?)/g,
      /Room\s*(\d+[A-Z]?)/gi,
      /Building\s*([A-Z]+)/gi,
      // Online patterns
      /(Online|Virtual|Remote|Zoom)/gi,
    ];
  }

  /**
   * Main function to search for class schedules across all sources
   * @param {string} uid - User ID
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Comprehensive class schedule data
   */
  async searchClassSchedules(uid, options = {}) {
    try {
      console.log('Starting comprehensive class schedule search for user:', uid);
      
      const results = {
        success: true,
        sources: {
          canvas: { found: false, data: [], error: null },
          syllabus: { found: false, data: [], error: null },
          classFiles: { found: false, data: [], error: null }
        },
        consolidatedSchedule: [],
        searchTimestamp: new Date().toISOString()
      };

      // Step 1: Search Canvas for course data and schedules
      try {
        console.log('Searching Canvas for class schedules...');
        const canvasSchedules = await this.searchCanvasSchedules(uid, options);
        results.sources.canvas = canvasSchedules;
      } catch (error) {
        console.error('Error searching Canvas schedules:', error);
        results.sources.canvas.error = error.message;
      }

      // Step 2: Search syllabus documents
      try {
        console.log('Searching syllabus documents for class schedules...');
        const syllabusSchedules = await this.searchSyllabusSchedules(uid, options);
        results.sources.syllabus = syllabusSchedules;
      } catch (error) {
        console.error('Error searching syllabus schedules:', error);
        results.sources.syllabus.error = error.message;
      }

      // Step 3: Search Canvas course files
      try {
        console.log('Searching Canvas course files for schedules...');
        const fileSchedules = await this.searchClassFileSchedules(uid, options);
        results.sources.classFiles = fileSchedules;
      } catch (error) {
        console.error('Error searching Canvas file schedules:', error);
        results.sources.classFiles.error = error.message;
      }

      // Step 4: Consolidate and deduplicate results
      results.consolidatedSchedule = this.consolidateScheduleData(results.sources);

      console.log(`Class schedule search completed. Found ${results.consolidatedSchedule.length} total schedules.`);
      return results;

    } catch (error) {
      console.error('Error in comprehensive class schedule search:', error);
      throw new Error('Failed to search class schedules: ' + error.message);
    }
  }

  /**
   * Search Canvas for course schedules and meeting times
   * @param {string} uid - User ID
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Canvas schedule data
   */
  async searchCanvasSchedules(uid, options = {}) {
    try {
      // Get user's Canvas credentials
      const credentials = await firebaseService.getCanvasCredentials(uid);
      
      // Get all user courses
      const courses = await canvasService.getAllCourses({
        includeTerms: true,
        includeTeachers: true,
        uid,
        ...credentials
      });

      const scheduleData = [];

      for (const course of courses) {
        try {
          // Extract schedule information from course data
          const courseSchedule = this.extractCanvasCourseSchedule(course);
          if (courseSchedule) {
            scheduleData.push(courseSchedule);
          }

          // Try to get additional course details that might contain schedule info
          const courseDetails = await this.getCanvasCourseDetails(course.id, credentials);
          if (courseDetails && courseDetails.schedule) {
            scheduleData.push({
              ...courseSchedule,
              ...courseDetails.schedule,
              source: 'canvas_details'
            });
          }

        } catch (courseError) {
          console.warn(`Error processing course ${course.id}:`, courseError.message);
        }
      }

      return {
        found: scheduleData.length > 0,
        data: scheduleData,
        error: null,
        searchedCourses: courses.length
      };

    } catch (error) {
      console.error('Error searching Canvas schedules:', error);
      return {
        found: false,
        data: [],
        error: error.message
      };
    }
  }

  /**
   * Extract schedule information from Canvas course data
   * @param {Object} course - Canvas course object
   * @returns {Object|null} Extracted schedule data
   */
  extractCanvasCourseSchedule(course) {
    try {
      const schedule = {
        courseId: course.id,
        courseName: course.name,
        courseCode: course.course_code,
        term: course.term ? course.term.name : null,
        source: 'canvas_course',
        meetingTimes: [],
        location: null,
        instructor: null
      };

      // Extract instructor information
      if (course.teachers && course.teachers.length > 0) {
        schedule.instructor = course.teachers[0].display_name;
      }

      // Look for schedule information in course name or description
      const searchText = `${course.name} ${course.course_code} ${course.public_description || ''}`;
      
      // Extract meeting times
      const times = this.extractTimesFromText(searchText);
      if (times.length > 0) {
        schedule.meetingTimes = times;
      }

      // Extract days
      const days = this.extractDaysFromText(searchText);
      if (days.length > 0) {
        schedule.days = days;
      }

      // Extract location
      const location = this.extractLocationFromText(searchText);
      if (location) {
        schedule.location = location;
      }

      // Only return if we found some schedule information
      if (schedule.meetingTimes.length > 0 || schedule.days || schedule.location) {
        return schedule;
      }

      return null;
    } catch (error) {
      console.error('Error extracting Canvas course schedule:', error);
      return null;
    }
  }

  /**
   * Get additional Canvas course details
   * @param {number} courseId - Course ID
   * @param {Object} credentials - Canvas credentials
   * @returns {Promise<Object|null>} Course details
   */
  async getCanvasCourseDetails(courseId, credentials) {
    try {
      // This would require additional Canvas API calls
      // For now, return null as Canvas doesn't typically store detailed schedule info
      return null;
    } catch (error) {
      console.error('Error getting Canvas course details:', error);
      return null;
    }
  }

  /**
   * Search syllabus documents for class schedules
   * @param {string} uid - User ID
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Syllabus schedule data
   */
  async searchSyllabusSchedules(uid, options = {}) {
    try {
      const scheduleData = [];
      
      // Get user's courses to search for syllabus documents
      const courses = await firebaseService.getUserCourses(uid);
      
      for (const course of courses) {
        try {
          // Search for syllabus documents in Google Drive
          const syllabusDocuments = await this.findSyllabusDocuments(uid, course);
          
          for (const doc of syllabusDocuments) {
            try {
              // Extract content from the document
              const content = await this.extractDocumentContent(uid, doc);
              
              // Parse schedule information from content
              const scheduleInfo = await this.parseScheduleFromContent(content, course);
              
              if (scheduleInfo) {
                scheduleData.push({
                  ...scheduleInfo,
                  source: 'syllabus',
                  documentId: doc.id,
                  documentName: doc.name
                });
              }
            } catch (docError) {
              console.warn(`Error processing syllabus document ${doc.id}:`, docError.message);
            }
          }
        } catch (courseError) {
          console.warn(`Error searching syllabus for course ${course.id}:`, courseError.message);
        }
      }

      return {
        found: scheduleData.length > 0,
        data: scheduleData,
        error: null,
        searchedCourses: courses.length
      };

    } catch (error) {
      console.error('Error searching syllabus schedules:', error);
      return {
        found: false,
        data: [],
        error: error.message
      };
    }
  }

  /*
  // Temporarily commented out due to syntax issues - these methods need proper comma separation
  async findSyllabusDocuments(uid, course) { ... }
  async extractDocumentContent(uid, doc) { ... }
  async parseScheduleFromContent(content, course) { ... }
  */

  /**
   * Extract schedule using regex patterns
   * @param {string} content - Document content
   * @param {Object} course - Course object
   * @returns {Object|null} Extracted schedule
   */
  extractScheduleWithRegex(content, course) {
    try {
      const schedule = {
        courseId: course.id,
        courseName: course.name,
        courseCode: course.course_code,
        meetingTimes: [],
        days: [],
        location: null,
        instructor: null
      };

      // Extract times
      schedule.meetingTimes = this.extractTimesFromText(content);

      // Extract days
      schedule.days = this.extractDaysFromText(content);

      // Extract location
      schedule.location = this.extractLocationFromText(content);

      // Extract instructor
      schedule.instructor = this.extractInstructorFromText(content);

      // Only return if we found meaningful schedule information
      if (schedule.meetingTimes.length > 0 || schedule.days.length > 0) {
        return schedule;
      }

      return null;
    } catch (error) {
      console.error('Error extracting schedule with regex:', error);
      return null;
    }
  }

  /**
   * Extract schedule using AI
   * @param {string} content - Document content
   * @param {Object} course - Course object
   * @returns {Promise<Object|null>} AI-extracted schedule
   */
  async extractScheduleWithAI(content, course) {
    try {
      const prompt = `
        Analyze the following course document and extract class schedule information.

        Course: ${course.name} (${course.course_code})

        Document Content:
        ${content}

        Please extract and return a JSON object with the following structure:
        {
          "meetingTimes": [
            {
              "startTime": "HH:MM AM/PM",
              "endTime": "HH:MM AM/PM",
              "days": ["Monday", "Wednesday", "Friday"]
            }
          ],
          "location": "Building Room or Online",
          "instructor": "Instructor Name",
          "additionalInfo": "Any other relevant schedule information"
        }

        Only include information that is clearly stated in the document. If no schedule information is found, return null.
      `;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const responseText = response.text();

      // Parse the AI response
      const aiResult = this.parseAIScheduleResponse(responseText, course);

      return aiResult;
    } catch (error) {
      console.error('Error extracting schedule with AI:', error);
      return null;
    }
  }

  /**
   * Parse AI response for schedule information
   * @param {string} response - AI response
   * @param {Object} course - Course object
   * @returns {Object|null} Parsed schedule
   */
  parseAIScheduleResponse(response, course) {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return null;
      }

      const parsed = JSON.parse(jsonMatch[0]);

      if (!parsed || parsed === null) {
        return null;
      }

      return {
        courseId: course.id,
        courseName: course.name,
        courseCode: course.course_code,
        meetingTimes: parsed.meetingTimes || [],
        location: parsed.location || null,
        instructor: parsed.instructor || null,
        additionalInfo: parsed.additionalInfo || null,
        source: 'ai_extraction'
      };
    } catch (error) {
      console.error('Error parsing AI schedule response:', error);
      return null;
    }
  }

  /**
   * Search Canvas course files for schedules
   * @param {string} uid - User ID
   * @param {Object} options - Search options
   * @returns {Promise<Object>} Canvas file schedule data
   */
  async searchClassFileSchedules(uid, options = {}) {
    try {
      const scheduleData = [];

      // Get user's Canvas credentials
      const credentials = await firebaseService.getCanvasCredentials(uid);

      // Get user's courses
      const courses = await canvasService.getAllCourses({
        includeTerms: true,
        includeTeachers: true,
        uid,
        ...credentials
      });

      for (const course of courses) {
        try {
          console.log(`Searching Canvas files for course ${course.id} (${course.name})`);

          // Get course files from Canvas
          const courseFiles = await canvasService.getCourseFiles(course.id, credentials);

          // Filter for files that might contain schedule information
          const scheduleFiles = this.filterScheduleRelevantFiles(courseFiles);

          for (const file of scheduleFiles) {
            try {
              // Download and extract content from the file
              const fileContent = await this.extractCanvasFileContent(file, credentials);

              if (fileContent) {
                // Parse schedule information from file content
                const scheduleInfo = await this.parseScheduleFromContent(fileContent, course);

                if (scheduleInfo) {
                  scheduleData.push({
                    ...scheduleInfo,
                    source: 'canvas_file',
                    fileId: file.id,
                    fileName: file.display_name || file.filename,
                    fileType: file['content-type'] || 'unknown',
                    fileSize: file.size
                  });
                }
              }
            } catch (fileError) {
              console.warn(`Error processing Canvas file ${file.id}:`, fileError.message);
            }
          }

        } catch (courseError) {
          console.warn(`Error searching Canvas files for course ${course.id}:`, courseError.message);
        }
      }

      return {
        found: scheduleData.length > 0,
        data: scheduleData,
        error: null,
        searchedCourses: courses.length,
        totalFilesProcessed: scheduleData.length
      };

    } catch (error) {
      console.error('Error searching Canvas file schedules:', error);
      return {
        found: false,
        data: [],
        error: error.message
      };
    }
  }

  /**
   * Combine schedule results from regex and AI extraction
   * @param {Object} regexSchedule - Regex-extracted schedule
   * @param {Object} aiSchedule - AI-extracted schedule
   * @param {Object} course - Course object
   * @returns {Object|null} Combined schedule
   */
  combineScheduleResults(regexSchedule, aiSchedule, course) {
    try {
      // If neither found anything, return null
      if (!regexSchedule && !aiSchedule) {
        return null;
      }

      // Start with base course information
      const combined = {
        courseId: course.id,
        courseName: course.name,
        courseCode: course.course_code,
        meetingTimes: [],
        days: [],
        location: null,
        instructor: null,
        confidence: 'medium'
      };

      // Combine meeting times (prefer AI if available, fallback to regex)
      if (aiSchedule && aiSchedule.meetingTimes && aiSchedule.meetingTimes.length > 0) {
        combined.meetingTimes = aiSchedule.meetingTimes;
        combined.confidence = 'high';
      } else if (regexSchedule && regexSchedule.meetingTimes && regexSchedule.meetingTimes.length > 0) {
        combined.meetingTimes = regexSchedule.meetingTimes.map(time => ({
          startTime: time.start,
          endTime: time.end,
          days: regexSchedule.days || []
        }));
      }

      // Combine days
      if (aiSchedule && aiSchedule.meetingTimes && aiSchedule.meetingTimes.length > 0) {
        combined.days = aiSchedule.meetingTimes[0].days || [];
      } else if (regexSchedule && regexSchedule.days) {
        combined.days = regexSchedule.days;
      }

      // Combine location (prefer AI)
      combined.location = aiSchedule?.location || regexSchedule?.location || null;

      // Combine instructor (prefer AI)
      combined.instructor = aiSchedule?.instructor || regexSchedule?.instructor || null;

      // Add additional info if available
      if (aiSchedule?.additionalInfo) {
        combined.additionalInfo = aiSchedule.additionalInfo;
      }

      // Only return if we have meaningful schedule information
      if (combined.meetingTimes.length > 0 || combined.days.length > 0 || combined.location) {
        return combined;
      }

      return null;
    } catch (error) {
      console.error('Error combining schedule results:', error);
      return null;
    }
  }

  /**
   * Filter Canvas files that might contain schedule information
   * @param {Array} files - Array of Canvas file objects
   * @returns {Array} Filtered files likely to contain schedules
   */
  filterScheduleRelevantFiles(files) {
    const scheduleKeywords = [
      'syllabus', 'schedule', 'calendar', 'course outline', 'class times',
      'meeting times', 'course info', 'course information', 'timetable'
    ];

    const relevantFileTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/html',
      'application/rtf'
    ];

    return files.filter(file => {
      // Check if filename contains schedule-related keywords
      const fileName = (file.display_name || file.filename || '').toLowerCase();
      const hasScheduleKeyword = scheduleKeywords.some(keyword =>
        fileName.includes(keyword)
      );

      // Check if file type is readable
      const isReadableType = relevantFileTypes.includes(file['content-type']) ||
                            fileName.endsWith('.pdf') ||
                            fileName.endsWith('.doc') ||
                            fileName.endsWith('.docx') ||
                            fileName.endsWith('.txt');

      // Prioritize files with schedule keywords, but also include other readable files
      return hasScheduleKeyword || (isReadableType && file.size < 100 * 1024 * 1024); // Max 100MB
    });
  }

  /**
   * Extract content from a Canvas file
   * @param {Object} file - Canvas file object
   * @param {Object} credentials - Canvas credentials
   * @returns {Promise<string|null>} Extracted text content
   */
  async extractCanvasFileContent(file, credentials) {
    try {
      const contentType = file['content-type'] || '';

      // Only process text-based files for now
      if (!this.isTextBasedFile(contentType, file.filename)) {
        console.log(`Skipping non-text file: ${file.display_name} (${contentType})`);
        return null;
      }

      // Download the file from Canvas
      const fileData = await canvasService.downloadSubmissionFile(file.id, credentials);

      if (!fileData || !fileData.buffer) {
        console.warn(`No content received for file ${file.id}`);
        return null;
      }

      // Convert buffer to text based on content type
      let textContent = '';

      if (contentType.includes('text/') || file.filename.endsWith('.txt')) {
        // Plain text files
        textContent = fileData.buffer.toString('utf-8');
      } else if (contentType.includes('html')) {
        // HTML files - strip tags for basic text extraction
        textContent = fileData.buffer.toString('utf-8').replace(/<[^>]*>/g, ' ');
      } else {
        // For other file types (PDF, Word docs), we'd need additional libraries
        // For now, return null and log that we need additional processing
        console.log(`File type ${contentType} requires additional processing: ${file.display_name}`);
        return null;
      }

      console.log(`Extracted ${textContent.length} characters from ${file.display_name}`);
      return textContent;

    } catch (error) {
      console.error(`Error extracting content from Canvas file ${file.id}:`, error);
      return null;
    }
  }

  /**
   * Check if a file is text-based and can be processed
   * @param {string} contentType - MIME content type
   * @param {string} filename - File name
   * @returns {boolean} True if file can be processed as text
   */
  isTextBasedFile(contentType, filename) {
    const textTypes = [
      'text/plain',
      'text/html',
      'text/rtf'
    ];

    const textExtensions = ['.txt', '.html', '.htm', '.rtf'];

    return textTypes.includes(contentType) ||
           textExtensions.some(ext => filename.toLowerCase().endsWith(ext));
  }

  /**
   * Consolidate schedule data from all sources
   * @param {Object} sources - All source data
   * @returns {Array} Consolidated schedule array
   */
  consolidateScheduleData(sources) {
    try {
      const allSchedules = [];

      // Collect all schedules from different sources
      if (sources.canvas.found) {
        allSchedules.push(...sources.canvas.data.map(s => ({ ...s, priority: 1 })));
      }

      if (sources.syllabus.found) {
        allSchedules.push(...sources.syllabus.data.map(s => ({ ...s, priority: 2 })));
      }

      if (sources.classFiles.found) {
        allSchedules.push(...sources.classFiles.data.map(s => ({ ...s, priority: 3 })));
      }

      // Deduplicate by course ID, keeping highest priority (lowest number)
      const deduplicatedSchedules = [];
      const seenCourses = new Set();

      // Sort by priority first
      allSchedules.sort((a, b) => a.priority - b.priority);

      for (const schedule of allSchedules) {
        if (!seenCourses.has(schedule.courseId)) {
          seenCourses.add(schedule.courseId);
          deduplicatedSchedules.push(schedule);
        }
      }

      return deduplicatedSchedules;
    } catch (error) {
      console.error('Error consolidating schedule data:', error);
      return [];
    }
  }

  /**
   * Extract times from text using regex patterns
   * @param {string} text - Text to search
   * @returns {Array} Array of time objects
   */
  extractTimesFromText(text) {
    const times = [];

    try {
      // Try each time pattern
      for (const pattern of this.timePatterns) {
        let match;
        while ((match = pattern.exec(text)) !== null) {
          if (match[0]) {
            times.push({
              raw: match[0],
              start: this.normalizeTime(match[1], match[2], match[3]),
              end: match[4] ? this.normalizeTime(match[4], match[5], match[6]) : null
            });
          }
        }
      }

      // Remove duplicates
      return times.filter((time, index, self) =>
        index === self.findIndex(t => t.raw === time.raw)
      );
    } catch (error) {
      console.error('Error extracting times from text:', error);
      return [];
    }
  }

  /**
   * Extract days from text using regex patterns
   * @param {string} text - Text to search
   * @returns {Array} Array of day strings
   */
  extractDaysFromText(text) {
    const days = new Set();

    try {
      for (const pattern of this.dayPatterns) {
        let match;
        while ((match = pattern.exec(text)) !== null) {
          if (match[1]) {
            days.add(this.normalizeDay(match[1]));
          }
        }
      }

      return Array.from(days);
    } catch (error) {
      console.error('Error extracting days from text:', error);
      return [];
    }
  }

  /**
   * Extract location from text using regex patterns
   * @param {string} text - Text to search
   * @returns {string|null} Location string
   */
  extractLocationFromText(text) {
    try {
      for (const pattern of this.classroomPatterns) {
        const match = pattern.exec(text);
        if (match) {
          return match[0];
        }
      }
      return null;
    } catch (error) {
      console.error('Error extracting location from text:', error);
      return null;
    }
  }

  /**
   * Extract instructor from text
   * @param {string} text - Text to search
   * @returns {string|null} Instructor name
   */
  extractInstructorFromText(text) {
    try {
      // Look for common instructor patterns
      const instructorPatterns = [
        /Instructor:\s*([A-Za-z\s\.]+)/i,
        /Professor:\s*([A-Za-z\s\.]+)/i,
        /Dr\.\s*([A-Za-z\s\.]+)/i,
        /Prof\.\s*([A-Za-z\s\.]+)/i
      ];

      for (const pattern of instructorPatterns) {
        const match = pattern.exec(text);
        if (match && match[1]) {
          return match[1].trim();
        }
      }

      return null;
    } catch (error) {
      console.error('Error extracting instructor from text:', error);
      return null;
    }
  }

  /**
   * Normalize time format
   * @param {string} hour - Hour string
   * @param {string} minute - Minute string
   * @param {string} period - AM/PM period
   * @returns {string} Normalized time
   */
  normalizeTime(hour, minute, period) {
    try {
      let h = parseInt(hour);
      const m = minute || '00';

      if (period) {
        const p = period.toUpperCase();
        if (p === 'PM' && h !== 12) {
          h += 12;
        } else if (p === 'AM' && h === 12) {
          h = 0;
        }
      }

      return `${h.toString().padStart(2, '0')}:${m}`;
    } catch (error) {
      console.error('Error normalizing time:', error);
      return `${hour}:${minute || '00'}`;
    }
  }

  /**
   * Normalize day format
   * @param {string} day - Day string
   * @returns {string} Normalized day
   */
  normalizeDay(day) {
    const dayMap = {
      'M': 'Monday', 'T': 'Tuesday', 'W': 'Wednesday', 'R': 'Thursday', 'F': 'Friday', 'S': 'Saturday', 'U': 'Sunday',
      'MON': 'Monday', 'TUE': 'Tuesday', 'WED': 'Wednesday', 'THU': 'Thursday', 'FRI': 'Friday', 'SAT': 'Saturday', 'SUN': 'Sunday',
      'MW': 'Monday,Wednesday', 'TR': 'Tuesday,Thursday', 'MWF': 'Monday,Wednesday,Friday', 'TTH': 'Tuesday,Thursday'
    };

    const upperDay = day.toUpperCase();
    return dayMap[upperDay] || day;
  }
}

module.exports = new CalendarSearchService();
