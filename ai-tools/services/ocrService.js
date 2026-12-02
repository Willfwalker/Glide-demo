const { GoogleGenerativeAI } = require('@google/generative-ai');
const sharp = require('sharp');
const heicConvert = require('heic-convert');
const { GEMINI_API_KEY } = require('../config/env');
const geminiLogger = require('./geminiLogger');

/**
 * OCR Service for extracting text from images
 * Uses Google Gemini Vision API for OCR and Sharp for image preprocessing
 */
class OCRService {
  constructor() {
    this.supportedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/tiff', 'image/bmp', 'image/heic', 'image/heif'];
    this.maxFileSize = 100 * 1024 * 1024; // 100MB limit for images
    this.genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  }

  /**
   * Validate uploaded image file
   * @param {Object} file - Multer file object
   * @throws {Error} If file is invalid
   */
  validateImageFile(file) {
    if (!file) {
      throw new Error('No file provided');
    }

    if (!file.buffer) {
      throw new Error('File buffer is missing');
    }

    if (file.size > this.maxFileSize) {
      throw new Error(`File too large. Maximum size is ${this.maxFileSize / (1024 * 1024)}MB`);
    }

    const ext = file.originalname?.toLowerCase() || '';
    const isHeic = ext.endsWith('.heic') || ext.endsWith('.heif');
    if (!this.supportedFormats.includes(file.mimetype) && !isHeic) {
      throw new Error(`Unsupported file format. Supported formats: ${this.supportedFormats.join(', ')}`);
    }
  }

  /**
   * Preprocess image for better OCR accuracy
   * @param {Buffer} imageBuffer - Original image buffer
   * @returns {Promise<Buffer>} Preprocessed image buffer
   */
  async preprocessImage(imageBuffer, file = {}) {
    try {
      console.log('Preprocessing image for OCR...');

      // Convert HEIC/HEIF to JPEG first since sharp may not have the HEIF codec
      const ext = (file.originalname || '').toLowerCase();
      const isHeic = ext.endsWith('.heic') || ext.endsWith('.heif') || file.mimetype === 'image/heic' || file.mimetype === 'image/heif';
      if (isHeic) {
        console.log('HEIC/HEIF detected, converting to JPEG...');
        const jpegBuffer = await heicConvert({
          buffer: imageBuffer,
          format: 'JPEG',
          quality: 1
        });
        imageBuffer = Buffer.from(jpegBuffer);
        console.log('HEIC converted to JPEG successfully');
      }

      // Get image metadata
      const metadata = await sharp(imageBuffer).metadata();
      console.log(`Original image: ${metadata.width}x${metadata.height}, format: ${metadata.format}`);

      // Preprocess image for better OCR results
      const processedBuffer = await sharp(imageBuffer)
        // Convert to grayscale for better text recognition
        .grayscale()
        // Enhance contrast
        .normalize()
        // Increase sharpness
        .sharpen()
        // Resize if image is too small (min 300px width for good OCR)
        .resize({
          width: Math.max(metadata.width || 300, 300),
          height: Math.max(metadata.height || 300, 300),
          fit: 'inside',
          withoutEnlargement: false
        })
        // Convert to PNG for consistent processing
        .png({
          quality: 100,
          compressionLevel: 0
        })
        .toBuffer();

      console.log('Image preprocessing completed');
      return processedBuffer;
    } catch (error) {
      console.error('Error preprocessing image:', error);
      throw new Error(`Image preprocessing failed: ${error.message}`);
    }
  }

  /**
   * Extract text from image using OCR
   * @param {Buffer} imageBuffer - Image buffer
   * @param {Object} options - OCR options
   * @returns {Promise<Object>} OCR result with text and confidence
   */
  async extractTextFromImage(imageBuffer, options = {}, file = {}) {
    try {
      console.log('Starting OCR text extraction with Gemini Vision...');

      // Validate image buffer
      if (!imageBuffer || !Buffer.isBuffer(imageBuffer)) {
        throw new Error('Invalid image buffer provided');
      }

      // Preprocess image for better OCR accuracy
      const preprocessedBuffer = await this.preprocessImage(imageBuffer, file);

      // Convert buffer to base64 for Gemini
      const base64Image = preprocessedBuffer.toString('base64');

      // Use Gemini Vision for OCR
      console.log('Running Gemini Vision OCR...');
      const model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const prompt = `Extract all text from this image. Return ONLY the extracted text, preserving the original formatting, line breaks, and structure as much as possible. Do not add any explanations, comments, or additional text - just return the exact text you see in the image.`;

      // Log detailed request information
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📤 GEMINI OCR REQUEST');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('Model:', 'gemini-2.5-flash');
      console.log('Prompt:', prompt);
      console.log('Image Size:', base64Image.length, 'bytes (base64)');
      console.log('Image MIME:', 'image/png');
      console.log('Timestamp:', new Date().toISOString());
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

      // Start Gemini logger
      const requestLog = geminiLogger.logRequestStart(
        prompt,
        {
          model: 'gemini-2.5-flash',
          hasImage: true,
          imageSize: base64Image.length,
          mimeType: 'image/png'
        },
        options.userId || 'anonymous',
        'OCR'
      );

      try {
        const result = await model.generateContent([
          prompt,
          {
            inlineData: {
              mimeType: 'image/png',
              data: base64Image
            }
          }
        ]);

        const response = await result.response;
        const extractedText = response.text().trim();

        // Log detailed response information
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('📥 GEMINI OCR RESPONSE');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('Response Length:', extractedText.length, 'characters');
        console.log('Response Preview (first 500 chars):');
        console.log(extractedText.substring(0, 500) + (extractedText.length > 500 ? '...' : ''));
        console.log('\nFull Response:');
        console.log(extractedText);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        // Log completion to Gemini logger
        await geminiLogger.logRequestComplete(requestLog, extractedText, {
          candidateCount: result.response.candidates?.length || 1,
          finishReason: result.response.candidates?.[0]?.finishReason || 'unknown',
          hasImage: true
        });

        console.log(`OCR completed. Extracted ${extractedText.length} characters`);

        // Clean up the extracted text
        const cleanedText = this.cleanExtractedText(extractedText);

        return {
          text: cleanedText,
          originalText: extractedText,
          confidence: 95, // Gemini doesn't provide confidence, use a high default
          wordCount: cleanedText.split(/\s+/).filter(word => word.length > 0).length,
          characterCount: cleanedText.length,
          processingTime: Date.now()
        };
      } catch (geminiError) {
        // Log error to Gemini logger
        await geminiLogger.logRequestError(requestLog, geminiError);

        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ GEMINI OCR ERROR');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('Error:', geminiError.message);
        console.error('Stack:', geminiError.stack);
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        throw geminiError;
      }
    } catch (error) {
      console.error('Error during OCR processing:', error);
      throw new Error(`OCR processing failed: ${error.message}`);
    }
  }

  /**
   * Clean and format extracted text
   * @param {string} text - Raw OCR text
   * @returns {string} Cleaned text
   */
  cleanExtractedText(text) {
    if (!text || typeof text !== 'string') {
      return '';
    }

    return text
      // Remove leading/trailing whitespace
      .trim()
      // Normalize line breaks
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      // Remove excessive line breaks (more than 2 consecutive)
      .replace(/\n{3,}/g, '\n\n');
  }

  /**
   * Process image file and extract text
   * @param {Object} file - Multer file object
   * @param {Object} options - Processing options
   * @returns {Promise<Object>} OCR result
   */
  async processImageFile(file, options = {}) {
    try {
      console.log(`Processing image file: ${file.originalname} (${file.size} bytes)`);
      
      // Validate the file
      this.validateImageFile(file);

      // Extract text from image
      const ocrResult = await this.extractTextFromImage(file.buffer, options, file);

      // Add file metadata to result
      return {
        ...ocrResult,
        fileName: file.originalname,
        fileSize: file.size,
        mimeType: file.mimetype,
        processedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error processing image file:', error);
      throw error;
    }
  }
}

module.exports = new OCRService();
