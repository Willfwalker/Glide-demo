const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Service for video recommendations using Gemini AI and YouTube API
 */
class VideoRecommenderService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    this.youtubeApiKey = process.env.YOUTUBE_API_KEY;
    this.youtubeBaseUrl = 'https://www.googleapis.com/youtube/v3';
  }

  /**
   * Get video recommendations based on topic and academic level
   * @param {string} topic - The topic to search for
   * @param {string} academicLevel - Academic level (high school, undergraduate, graduate, etc.)
   * @param {string} videoType - Type of videos (lecture, tutorial, explanation, etc.)
   * @param {number} maxResults - Maximum number of results to return
   * @returns {Promise<Object>} Video recommendations with metadata
   */
  async getVideoRecommendations(topic, academicLevel = 'undergraduate', videoType = 'educational', maxResults = 10) {
    console.log(`[Video Recommender] Getting recommendations for topic: ${topic}, level: ${academicLevel}, type: ${videoType}`);

    // Step 1: Use Gemini AI to generate optimized search queries
    const searchQueries = await this.generateSearchQueries(topic, academicLevel, videoType);
    console.log(`[Video Recommender] Generated ${searchQueries.length} search queries`);

    // Step 2: Search YouTube for each query
    const allVideos = [];
    const searchErrors = [];

    for (const query of searchQueries) {
      try {
        const videos = await this.searchYouTube(query, Math.ceil(maxResults / searchQueries.length));
        allVideos.push(...videos);
      } catch (error) {
        console.error(`[Video Recommender] Failed to search for query: ${query}`, error.message);
        searchErrors.push({ query, error: error.message });
      }
    }

    // If all searches failed, throw an error
    if (allVideos.length === 0 && searchErrors.length === searchQueries.length) {
      throw new Error(`All YouTube searches failed. Errors: ${searchErrors.map(e => `"${e.query}": ${e.error}`).join('; ')}`);
    }

    // Step 3: Remove duplicates and filter results
    const uniqueVideos = this.removeDuplicateVideos(allVideos);

    if (uniqueVideos.length === 0) {
      throw new Error(`No videos found for topic "${topic}". Try different search terms or check your YouTube API configuration.`);
    }

    // Step 4: Use Gemini AI to rank and filter videos based on educational quality
    const rankedVideos = await this.rankVideosByQuality(uniqueVideos, topic, academicLevel);

    // Step 5: Limit results and add additional metadata
    const finalVideos = rankedVideos.slice(0, maxResults);
    const enhancedVideos = await this.enhanceVideoMetadata(finalVideos);

    console.log(`[Video Recommender] Successfully found ${enhancedVideos.length} video recommendations`);

    return {
      success: true,
      topic,
      academicLevel,
      videoType,
      totalResults: enhancedVideos.length,
      videos: enhancedVideos,
      searchQueries: searchQueries,
      searchErrors: searchErrors.length > 0 ? searchErrors : undefined
    };
  }

  /**
   * Generate optimized search queries using Gemini AI
   * @param {string} topic - The main topic
   * @param {string} academicLevel - Academic level
   * @param {string} videoType - Type of videos
   * @returns {Promise<Array>} Array of search queries
   */
  async generateSearchQueries(topic, academicLevel, videoType) {
    if (!this.genAI || !process.env.GEMINI_API_KEY) {
      throw new Error('Gemini AI not configured. Please set GEMINI_API_KEY environment variable.');
    }

    const prompt = `
You are an expert educational content curator. Generate 3-4 optimized YouTube search queries for finding high-quality educational videos.

Topic: ${topic}
Academic Level: ${academicLevel}
Video Type: ${videoType}

Requirements:
- Focus on reputable educational channels (Khan Academy, MIT, Stanford, Coursera, edX, etc.)
- Include relevant academic keywords
- Vary the search terms to capture different perspectives
- Prioritize content appropriate for ${academicLevel} level
- Each query should be 3-8 words maximum

Return ONLY a JSON array of search query strings, no other text.

Example format: ["machine learning basics tutorial", "MIT machine learning course", "supervised learning explained"]
`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();

      // Parse the JSON response (handle markdown code blocks)
      let queries;
      try {
        // Remove markdown code blocks if present
        let cleanText = text;
        if (text.includes('```json')) {
          cleanText = text.replace(/```json\s*/, '').replace(/\s*```$/, '');
        } else if (text.includes('```')) {
          cleanText = text.replace(/```\s*/, '').replace(/\s*```$/, '');
        }

        queries = JSON.parse(cleanText.trim());
      } catch (parseError) {
        throw new Error(`Failed to parse Gemini AI response: ${parseError.message}. Response: ${text}`);
      }

      // Validate the response
      if (!Array.isArray(queries) || queries.length === 0) {
        throw new Error(`Invalid Gemini AI response format. Expected array of strings, got: ${typeof queries}`);
      }

      // Validate each query is a string
      for (const query of queries) {
        if (typeof query !== 'string' || query.trim().length === 0) {
          throw new Error(`Invalid search query format. Expected non-empty string, got: ${typeof query}`);
        }
      }

      return queries.slice(0, 4); // Limit to 4 queries max

    } catch (error) {
      console.error('[Video Recommender] Error generating search queries:', error);
      throw new Error(`Failed to generate search queries: ${error.message}`);
    }
  }

  /**
   * Search YouTube API for videos
   * @param {string} query - Search query
   * @param {number} maxResults - Maximum results per query
   * @returns {Promise<Array>} Array of video objects
   */
  async searchYouTube(query, maxResults = 5) {
    if (!this.youtubeApiKey) {
      throw new Error('YouTube API key not configured. Please set YOUTUBE_API_KEY environment variable.');
    }

    const searchUrl = `${this.youtubeBaseUrl}/search`;
    const params = {
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: maxResults,
      order: 'relevance',
      videoDuration: 'medium', // 4-20 minutes
      videoDefinition: 'high',
      key: this.youtubeApiKey,
      safeSearch: 'strict'
    };

    console.log(`[Video Recommender] Searching YouTube for: "${query}"`);

    try {
      const response = await axios.get(searchUrl, {
        params,
        timeout: 10000,
        headers: {
          'User-Agent': 'Glide Video Recommender'
        }
      });

      if (!response.data) {
        throw new Error('Invalid response from YouTube API - no data received');
      }

      if (!response.data.items) {
        console.warn(`[Video Recommender] No videos found for query: ${query}`);
        return [];
      }

      // Validate response structure
      if (!Array.isArray(response.data.items)) {
        throw new Error('Invalid YouTube API response format - items is not an array');
      }

      // Transform YouTube API response to our format
      const videos = response.data.items.map(item => {
        if (!item.id?.videoId || !item.snippet) {
          throw new Error('Invalid video item structure from YouTube API');
        }

        return {
          id: item.id.videoId,
          title: item.snippet.title,
          description: item.snippet.description,
          thumbnail: {
            default: item.snippet.thumbnails?.default?.url,
            medium: item.snippet.thumbnails?.medium?.url,
            high: item.snippet.thumbnails?.high?.url,
            maxres: item.snippet.thumbnails?.maxres?.url
          },
          channelTitle: item.snippet.channelTitle,
          channelId: item.snippet.channelId,
          publishedAt: item.snippet.publishedAt,
          url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
          embedUrl: `https://www.youtube.com/embed/${item.id.videoId}`,
          searchQuery: query
        };
      });

      console.log(`[Video Recommender] Found ${videos.length} videos for query: "${query}"`);
      return videos;

    } catch (error) {
      console.error(`[Video Recommender] Error searching YouTube for "${query}":`, error.message);

      if (error.response?.status === 403) {
        throw new Error('YouTube API quota exceeded. Please check your API key and quota limits.');
      } else if (error.response?.status === 400) {
        throw new Error(`YouTube API bad request: ${error.response.data?.error?.message || 'Invalid request parameters'}`);
      } else if (error.response?.status === 401) {
        throw new Error('YouTube API authentication failed. Please check your API key.');
      } else if (error.code === 'ECONNABORTED') {
        throw new Error('YouTube API request timeout. Please try again.');
      }

      throw new Error(`YouTube API error: ${error.message}`);
    }
  }

  /**
   * Remove duplicate videos based on video ID
   * @param {Array} videos - Array of video objects
   * @returns {Array} Array of unique videos
   */
  removeDuplicateVideos(videos) {
    const seen = new Set();
    return videos.filter(video => {
      if (seen.has(video.id)) {
        return false;
      }
      seen.add(video.id);
      return true;
    });
  }

  /**
   * Rank videos by educational quality using Gemini AI
   * @param {Array} videos - Array of video objects
   * @param {string} topic - Original topic
   * @param {string} academicLevel - Academic level
   * @returns {Promise<Array>} Ranked videos
   */
  async rankVideosByQuality(videos, topic, academicLevel) {
    if (videos.length === 0) return videos;

    if (!this.genAI || !process.env.GEMINI_API_KEY) {
      throw new Error('Gemini AI not configured for video ranking. Please set GEMINI_API_KEY environment variable.');
    }

    // For performance, limit AI ranking to top 20 videos
    const videosToRank = videos.slice(0, 20);

    const videoSummaries = videosToRank.map((video, index) => ({
      index,
      title: video.title,
      description: video.description?.substring(0, 200) || '',
      channel: video.channelTitle
    }));

    const prompt = `
You are an expert educational content evaluator. Rank these YouTube videos by educational quality for the topic "${topic}" at ${academicLevel} level.

Videos to evaluate:
${JSON.stringify(videoSummaries, null, 2)}

Ranking criteria:
1. Educational value and accuracy
2. Appropriate difficulty level for ${academicLevel}
3. Reputable educational channels (universities, Khan Academy, etc.)
4. Clear explanations and good production quality
5. Relevance to the specific topic

Return ONLY a JSON array of indices in order of quality (best first).
Example: [2, 0, 1, 3] means video at index 2 is best, then 0, then 1, then 3.
`;

    try {
      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();

      let rankedIndices;
      try {
        // Remove markdown code blocks if present
        let cleanText = text;
        if (text.includes('```json')) {
          cleanText = text.replace(/```json\s*/, '').replace(/\s*```$/, '');
        } else if (text.includes('```')) {
          cleanText = text.replace(/```\s*/, '').replace(/\s*```$/, '');
        }

        rankedIndices = JSON.parse(cleanText.trim());
      } catch (parseError) {
        throw new Error(`Failed to parse Gemini AI ranking response: ${parseError.message}. Response: ${text}`);
      }

      // Validate the response
      if (!Array.isArray(rankedIndices)) {
        throw new Error(`Invalid Gemini AI ranking response format. Expected array of numbers, got: ${typeof rankedIndices}`);
      }

      // Validate indices are within range
      for (const index of rankedIndices) {
        if (typeof index !== 'number' || index < 0 || index >= videosToRank.length) {
          throw new Error(`Invalid ranking index: ${index}. Must be number between 0 and ${videosToRank.length - 1}`);
        }
      }

      // Reorder videos based on AI ranking
      const rankedVideos = [];
      for (const index of rankedIndices) {
        rankedVideos.push(videosToRank[index]);
      }

      // Add any remaining videos that weren't ranked
      const rankedSet = new Set(rankedIndices);
      for (let i = 0; i < videosToRank.length; i++) {
        if (!rankedSet.has(i)) {
          rankedVideos.push(videosToRank[i]);
        }
      }

      // Add any videos beyond the first 20 that weren't ranked
      if (videos.length > 20) {
        rankedVideos.push(...videos.slice(20));
      }

      return rankedVideos;

    } catch (error) {
      console.error('[Video Recommender] Error ranking videos:', error);
      throw new Error(`Failed to rank videos: ${error.message}`);
    }
  }

  /**
   * Enhance video metadata with additional information
   * @param {Array} videos - Array of video objects
   * @returns {Promise<Array>} Enhanced videos
   */
  async enhanceVideoMetadata(videos) {
    try {
      // Add educational quality score and tags
      const enhancedVideos = videos.map(video => ({
        ...video,
        educationalScore: this.calculateEducationalScore(video),
        tags: this.generateVideoTags(video),
        estimatedDuration: this.estimateDuration(video),
        difficultyLevel: this.estimateDifficultyLevel(video)
      }));

      return enhancedVideos;

    } catch (error) {
      console.error('[Video Recommender] Error enhancing video metadata:', error);
      return videos;
    }
  }

  /**
   * Calculate educational score based on channel and title
   * @param {Object} video - Video object
   * @returns {number} Educational score (0-100)
   */
  calculateEducationalScore(video) {
    let score = 50; // Base score

    // Boost score for educational channels
    const educationalChannels = [
      'khan academy', 'mit', 'stanford', 'harvard', 'coursera', 'edx',
      'crash course', '3blue1brown', 'professor leonard', 'organic chemistry tutor',
      'patrickjmt', 'bozeman science', 'veritasium', 'minutephysics'
    ];

    const channelLower = video.channelTitle?.toLowerCase() || '';
    for (const eduChannel of educationalChannels) {
      if (channelLower.includes(eduChannel)) {
        score += 30;
        break;
      }
    }

    // Boost for educational keywords in title
    const educationalKeywords = [
      'tutorial', 'explained', 'introduction', 'basics', 'fundamentals',
      'course', 'lecture', 'lesson', 'guide', 'learn'
    ];

    const titleLower = video.title?.toLowerCase() || '';
    for (const keyword of educationalKeywords) {
      if (titleLower.includes(keyword)) {
        score += 10;
        break;
      }
    }

    return Math.min(score, 100);
  }

  /**
   * Generate tags for video categorization
   * @param {Object} video - Video object
   * @returns {Array} Array of tags
   */
  generateVideoTags(video) {
    const tags = [];
    const title = video.title?.toLowerCase() || '';
    const channel = video.channelTitle?.toLowerCase() || '';

    // Add channel type tags
    if (channel.includes('khan academy')) tags.push('khan-academy');
    if (channel.includes('mit') || channel.includes('stanford') || channel.includes('harvard')) {
      tags.push('university');
    }
    if (channel.includes('crash course')) tags.push('crash-course');

    // Add content type tags
    if (title.includes('tutorial')) tags.push('tutorial');
    if (title.includes('introduction') || title.includes('basics')) tags.push('beginner');
    if (title.includes('advanced')) tags.push('advanced');
    if (title.includes('lecture')) tags.push('lecture');

    return tags;
  }

  /**
   * Estimate video duration category
   * @param {Object} video - Video object
   * @returns {string} Duration category
   */
  estimateDuration(video) {
    // This would ideally use YouTube API's duration data
    // For now, return a default estimate
    return 'medium'; // short (< 5 min), medium (5-20 min), long (> 20 min)
  }

  /**
   * Estimate difficulty level based on title and channel
   * @param {Object} video - Video object
   * @returns {string} Difficulty level
   */
  estimateDifficultyLevel(video) {
    const title = video.title?.toLowerCase() || '';

    if (title.includes('introduction') || title.includes('basics') || title.includes('beginner')) {
      return 'beginner';
    }
    if (title.includes('advanced') || title.includes('graduate')) {
      return 'advanced';
    }
    return 'intermediate';
  }
}

module.exports = VideoRecommenderService;
