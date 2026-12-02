import { getIdToken } from './api';
import { isFeatureEnabled } from '../utils/featureFlags';

const AI_TOOLS_API_URL = (process.env.NEXT_PUBLIC_AI_TOOLS_API_URL || 'http://localhost:3002/api').replace(/\/$/, '');
const EXPRESSJS_BACKEND_URL = (process.env.NEXT_PUBLIC_EXPRESSJS_BACKEND_URL || 'http://localhost:3001').replace(/\/$/, '');

console.log(`Lecture Notes Service - API URL: ${AI_TOOLS_API_URL}`);

/**
 * Service for lecture notes functionality
 */
export const lectureNotesService = {
  /**
   * Generate structured lecture notes from transcript using AI
   * @param {string} transcript - Raw transcript text
   * @param {string} title - Lecture title
   * @returns {Promise<Object>} Structured lecture notes
   */
  async generateLectureNotes(transcript, title) {
    // Check if lecture notetaker feature is enabled
    if (!isFeatureEnabled('lectureNotetaker')) {
      throw new Error('Lecture Notetaker feature is currently unavailable.');
    }

    console.log('🎯 [FRONTEND] Starting lecture notes generation:', {
      title,
      transcriptLength: transcript?.length || 0,
      hasTranscript: !!transcript
    });

    if (!transcript || transcript.trim().length === 0) {
      console.warn('⚠️  [FRONTEND] No transcript provided, returning empty notes');
      return {
        title: title,
        summary: 'No transcript available',
        keyPoints: [],
        detailedNotes: 'No content to process',
        timestamp: new Date().toISOString()
      };
    }

    try {
      // Use AI tools API to generate comprehensive lecture notes
      const token = await getIdToken();
      if (!token) {
        console.warn('⚠️  [FRONTEND] FALLBACK TRIGGERED: No authentication token, falling back to basic notes generation');
        return this.generateBasicNotes(transcript, title);
      }

      console.log('🤖 [FRONTEND] Authentication token found, calling AI tools API...');
      console.log('🔗 [FRONTEND] AI Tools API URL:', AI_TOOLS_API_URL);

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          transcript: transcript,
          title: title,
          options: {
            includeKeyPoints: true,
            includeSummary: true,
            includeDetailedNotes: true,
            includeQuestions: true,
            maxKeyPoints: 8,
            summaryLength: 'medium'
          }
        })
      });

      console.log('📡 [FRONTEND] AI API Response status:', response.status, response.statusText);

      if (!response.ok) {
        console.warn('⚠️  [FRONTEND] FALLBACK TRIGGERED: AI notes generation failed');
        console.log('❌ [FRONTEND] Response status:', response.status);
        const errorText = await response.text().catch(() => 'Unable to read response');
        console.log('❌ [FRONTEND] Response text:', errorText);
        return this.generateBasicNotes(transcript, title);
      }

      const aiNotes = await response.json();
      console.log('✅ [FRONTEND] AI-powered lecture notes generated successfully');
      console.log('📊 [FRONTEND] AI Notes structure:', {
        hasSummary: !!aiNotes.summary,
        keyPointsCount: aiNotes.keyPoints?.length || 0,
        hasDetailedNotes: !!aiNotes.detailedNotes,
        studyQuestionsCount: aiNotes.studyQuestions?.length || 0
      });

      return {
        title: aiNotes.title || title || 'Lecture Notes', // Use AI-generated title if available
        summary: aiNotes.summary || this.generateBasicSummary(transcript),
        keyPoints: aiNotes.keyPoints || this.extractKeyPoints(transcript),
        detailedNotes: aiNotes.detailedNotes || this.formatDetailedNotes(transcript),
        studyQuestions: aiNotes.studyQuestions || [],
        timestamp: new Date().toISOString(),
        wordCount: transcript.split(/\s+/).length,
        duration: null, // Will be filled from Whisper response
        generatedBy: 'AI'
      };

    } catch (error) {
      console.error('⚠️  [FRONTEND] FALLBACK TRIGGERED: Error generating AI lecture notes:', error);
      console.log('🔄 [FRONTEND] Falling back to basic notes generation');
      return this.generateBasicNotes(transcript, title);
    }
  },

  /**
   * Generate basic lecture notes (fallback method)
   * @param {string} transcript - Raw transcript text
   * @param {string} title - Lecture title
   * @returns {Object} Basic structured lecture notes
   */
  generateBasicNotes(transcript, title) {
    // Generate a title if none provided
    let finalTitle = title;
    if (!title || title.trim() === '' || title === 'Lecture Notes' || title.includes('Lecture Notes -')) {
      const keyPoints = this.extractKeyPoints(transcript);
      if (keyPoints.length > 0) {
        // Use first key point as basis for title
        const firstPoint = keyPoints[0].substring(0, 50).trim();
        finalTitle = firstPoint.endsWith('.') ? firstPoint.slice(0, -1) : firstPoint;
      } else {
        finalTitle = 'Lecture Notes';
      }
    }

    return {
      title: finalTitle,
      summary: this.generateBasicSummary(transcript),
      keyPoints: this.extractKeyPoints(transcript),
      detailedNotes: this.formatDetailedNotes(transcript),
      timestamp: new Date().toISOString(),
      wordCount: transcript.split(/\s+/).length,
      duration: null,
      generatedBy: 'Basic'
    };
  },

  /**
   * Generate a basic summary from transcript
   */
  generateBasicSummary(transcript) {
    const sentences = transcript.split(/[.!?]+/).filter(s => s.trim().length > 10);
    return sentences.slice(0, 3).join('. ').trim() + '.';
  },

  /**
   * Extract key points from transcript
   */
  extractKeyPoints(transcript) {
    const sentences = transcript.split(/[.!?]+/).filter(s => s.trim().length > 15);
    return sentences.slice(0, 6).map(s => s.trim()).filter(s => s.length > 0);
  },

  /**
   * Format detailed notes with better structure
   */
  formatDetailedNotes(transcript) {
    const sentences = transcript.split(/[.!?]+/).filter(s => s.trim().length > 10);
    const paragraphs = [];

    for (let i = 0; i < sentences.length; i += 4) {
      const paragraph = sentences.slice(i, i + 4).join('. ').trim();
      if (paragraph.length > 0) {
        paragraphs.push(paragraph + '.');
      }
    }

    return paragraphs.join('\n\n') || transcript;
  },

  /**
   * Poll job progress for real-time updates
   * @param {string} jobId - Job ID to poll
   * @param {Function} progressCallback - Progress callback function
   */
  async pollJobProgress(jobId, progressCallback) {
    const pollInterval = 2000; // Poll every 2 seconds
    const maxPolls = 150; // Maximum 5 minutes of polling
    let pollCount = 0;

    const poll = async () => {
      try {
        const status = await this.getJobStatus(jobId);
        
        if (progressCallback) {
          progressCallback(status);
        }

        // Continue polling if job is still processing
        if (status.stage !== 'completed' && status.stage !== 'failed' && pollCount < maxPolls) {
          pollCount++;
          setTimeout(poll, pollInterval);
        }
      } catch (error) {
        console.error('Error polling job progress:', error);
        if (progressCallback) {
          progressCallback({
            jobId,
            stage: 'failed',
            progress: 0,
            message: 'Error checking progress',
            error: error.message
          });
        }
      }
    };

    // Start polling
    setTimeout(poll, pollInterval);
  },

  /**
   * Send an audio chunk for transcription during live recording
   * @param {string} jobId - Job ID for this recording session
   * @param {string} audioUrl - Firebase Storage download URL for the chunk
   * @param {number} chunkIndex - Index of this chunk (0-based)
   * @param {number} duration - Estimated duration of this chunk in seconds
   * @param {boolean} isLastChunk - Whether this is the final chunk
   * @param {string} courseId - Course ID
   * @param {string} courseName - Course name
   * @param {string} lectureTitle - Lecture title
   * @returns {Promise<Object>} Response with transcription result
   */
  async sendChunkForTranscription(jobId, audioUrl, chunkIndex, duration, isLastChunk, courseId, courseName, lectureTitle) {
    try {
      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication required. Please log in.');
      }

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/transcribe-chunk`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          jobId,
          audioUrl,
          chunkIndex,
          duration,
          isLastChunk,
          courseId,
          courseName,
          lectureTitle
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `HTTP error ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`[ChunkTranscription] Error sending chunk ${chunkIndex}:`, error);
      throw error;
    }
  },

  /**
   * Get job status and progress
   * @param {string} jobId - Job ID
   * @returns {Promise<Object>} Job status data
   */
  async getJobStatus(jobId) {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/jobs/${jobId}/status`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting job status:', error);
      throw error;
    }
  },

  /**
   * Get user's lecture notes history
   * @param {string} courseId - Optional course ID filter
   * @param {number} limit - Maximum number of notes to return
   * @returns {Promise<Object>} Response with history data
   */
  async getJobHistory(courseId = null, limit = 20) {
    try {
      const token = await getIdToken();
      
      const params = new URLSearchParams();
      if (courseId) params.append('courseId', courseId);
      params.append('limit', limit.toString());

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/history?${params}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting lecture notes history:', error);
      throw error;
    }
  },

  /**
   * Get user's lecture processing jobs
   * @param {number} limit - Maximum number of jobs to return
   * @returns {Promise<Object>} Response with jobs data
   */
  async getJobs(limit = 20) {
    try {
      const token = await getIdToken();
      
      const params = new URLSearchParams();
      params.append('limit', limit.toString());

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/jobs?${params}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting lecture jobs:', error);
      throw error;
    }
  },

  /**
   * Save completed lecture notes to Google Drive (job-based)
   * @param {string} jobId - Job ID with completed notes
   * @param {string} courseId - Course ID for organization
   * @param {string} courseName - Course name for folder creation
   * @returns {Promise<Object>} Save result
   */
  async saveToGoogleDrive(jobId, courseId, courseName) {
    try {
      const token = await getIdToken();

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/save-to-drive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          jobId,
          courseId,
          courseName
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error saving to Google Drive:', error);
      throw error;
    }
  },

  /**
   * Save lecture notes directly to Google Drive (without job system)
   * @param {Object} lectureNotes - Generated lecture notes object
   * @param {string} courseId - Course ID for organization
   * @param {string} courseName - Course name for folder creation
   * @returns {Promise<Object>} Save result
   */
  async saveDirectNotesToGoogleDrive(lectureNotes, courseId, courseName) {
    try {
      console.log('🔄 [FRONTEND] Saving direct notes to Google Drive...');

      const token = await getIdToken();
      if (!token) {
        throw new Error('Authentication required. Please log in.');
      }

      // Format the lecture notes for the backend
      const formattedNotes = {
        title: lectureNotes.metadata?.lectureTitle || 'Lecture Notes',
        summary: lectureNotes.summary || 'No summary available',
        keyPoints: lectureNotes.keyPoints || [],
        detailedNotes: lectureNotes.detailedNotes || 'No detailed notes available',
        studyQuestions: lectureNotes.studyQuestions || [],
        topics: lectureNotes.topics || [],
        timestamp: lectureNotes.timestamp || new Date().toISOString(),
        generatedBy: lectureNotes.generatedBy || 'AI',
        wordCount: lectureNotes.wordCount || 0,
        duration: lectureNotes.duration || null,
        contentAnalysis: lectureNotes.contentAnalysis || null,
        definitions: lectureNotes.definitions || [],
        examples: lectureNotes.examples || [],
        timeline: lectureNotes.timeline || [],
        causeEffect: lectureNotes.causeEffect || []
      };

      console.log('📤 [FRONTEND] Sending formatted notes to backend:', {
        title: formattedNotes.title,
        courseId,
        courseName,
        keyPointsCount: formattedNotes.keyPoints.length,
        hasDetailedNotes: !!formattedNotes.detailedNotes
      });

      // Call the expressjs-backend directly for Google Drive integration
      const response = await fetch(`${EXPRESSJS_BACKEND_URL}/api/google/docs/lecture-notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'X-Internal-Service': 'lecture-notetaker' // Add header to identify internal service call
        },
        body: JSON.stringify({
          lectureNotes: formattedNotes,
          courseId,
          courseName
        })
      });

      console.log('📡 [FRONTEND] Backend response status:', response.status);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('❌ [FRONTEND] Backend error:', errorData);
        throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log('✅ [FRONTEND] Notes saved to Google Drive successfully:', result);

      return result;
    } catch (error) {
      console.error('❌ [FRONTEND] Error saving direct notes to Google Drive:', error);
      throw error;
    }
  },

  /**
   * Delete a lecture job and its associated data
   * @param {string} jobId - Job ID to delete
   * @returns {Promise<Object>} Delete result
   */
  async deleteJob(jobId) {
    try {
      const token = await getIdToken();
      
      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/jobs/${jobId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error deleting job:', error);
      throw error;
    }
  },

  /**
   * Format file size for display
   * @param {number} bytes - File size in bytes
   * @returns {string} Formatted file size
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  },

  /**
   * Format duration for display
   * @param {number} seconds - Duration in seconds
   * @returns {string} Formatted duration
   */
  formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  },

  /**
   * Get user's lecture notes history
   * @param {number} limit - Maximum number of notes to return
   * @param {string} courseId - Optional course ID filter
   * @returns {Promise<Object>} Response with notes history
   */
  async getHistory(limit = 50, courseId = null) {
    try {
      const token = await getIdToken();

      const params = new URLSearchParams();
      params.append('limit', limit.toString());
      if (courseId) {
        params.append('courseId', courseId);
      }

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/history?${params}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting lecture notes history:', error);
      throw error;
    }
  },

  /**
   * Get combined transcript for a lecture job (used for chunked recording)
   * @param {string} jobId - Job ID to get transcript for
   * @returns {Promise<Object>} Combined transcript data
   */
  async getCombinedTranscript(jobId) {
    try {
      const token = await getIdToken();

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/jobs/${jobId}/transcript`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log(`[getCombinedTranscript] Retrieved transcript for job ${jobId}: ${result.transcript?.length} chars`);
      return result;
    } catch (error) {
      console.error('Error getting combined transcript:', error);
      throw error;
    }
  },

  /**
   * Clean up a cancelled lecture job (delete partial transcripts and data)
   * @param {string} jobId - Job ID to clean up
   * @returns {Promise<Object>} Cleanup result
   */
  async cleanupCancelledJob(jobId) {
    try {
      const token = await getIdToken();

      const response = await fetch(`${AI_TOOLS_API_URL}/lecture-notes/jobs/${jobId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
      }

      console.log(`[cleanupCancelledJob] Cleaned up job ${jobId}`);
      return await response.json();
    } catch (error) {
      console.error('Error cleaning up cancelled job:', error);
      throw error;
    }
  }
};
