const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Base class for all Gemini AI services
 * Provides common functionality like model initialization and error handling
 */
class BaseGeminiService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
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

      console.log('Gemini test response:', text);
      return text.toLowerCase().includes('hello');
    } catch (error) {
      console.error('Gemini connection test failed:', error);
      return false;
    }
  }
}

module.exports = BaseGeminiService;
