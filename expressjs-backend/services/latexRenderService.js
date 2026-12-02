const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

class LaTeXRenderService {
  constructor() {
    this.browser = null;
  }

  /**
   * Initialize Puppeteer browser
   */
  async initBrowser() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
      });
    }
    return this.browser;
  }

  /**
   * Close browser
   */
  async closeBrowser() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Extract LaTeX expressions from text content
   * @param {string} content - Text content with LaTeX expressions
   * @returns {Array} Array of LaTeX expressions with their positions
   */
  extractLatexExpressions(content) {
    const expressions = [];

    // Match display math: $$...$$
    const displayMathRegex = /\$\$([\s\S]*?)\$\$/g;
    let match;
    while ((match = displayMathRegex.exec(content)) !== null) {
      expressions.push({
        latex: match[1].trim(),
        fullMatch: match[0],
        startIndex: match.index,
        endIndex: match.index + match[0].length,
        display: true
      });
    }

    // Reset regex for inline math - match anything between single $ that's not part of $$
    const inlineMathRegex = /\$([^$\n]+?)\$/g;
    while ((match = inlineMathRegex.exec(content)) !== null) {
      // Skip if this is part of a display math expression
      const isPartOfDisplay = expressions.some(expr =>
        match.index >= expr.startIndex && match.index < expr.endIndex
      );

      if (!isPartOfDisplay) {
        expressions.push({
          latex: match[1].trim(),
          fullMatch: match[0],
          startIndex: match.index,
          endIndex: match.index + match[0].length,
          display: false
        });
      }
    }

    // Sort by start index (descending) for replacement from end to beginning
    return expressions.sort((a, b) => b.startIndex - a.startIndex);
  }

  /**
   * Render LaTeX expression to PNG image
   * @param {string} latex - LaTeX expression
   * @param {boolean} display - Whether it's display math (true) or inline (false)
   * @returns {Promise<Buffer>} PNG image buffer
   */
  async renderLatexToPng(latex, display = false) {
    const browser = await this.initBrowser();
    const page = await browser.newPage();

    try {
      // Set viewport for consistent rendering
      await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: 2 });

      // Create HTML with KaTeX
      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
          <script src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js"></script>
          <style>
            body {
              margin: 0;
              padding: 20px;
              font-family: 'Times New Roman', serif;
              background: white;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
            }
            .math-container {
              background: white;
              padding: ${display ? '20px' : '10px'};
              border-radius: 4px;
              display: inline-block;
              font-size: ${display ? '18px' : '16px'};
            }
            .katex {
              font-size: inherit !important;
            }
          </style>
        </head>
        <body>
          <div class="math-container" id="math-output"></div>
          <script>
            try {
              katex.render(${JSON.stringify(latex)}, document.getElementById('math-output'), {
                displayMode: ${display},
                throwOnError: false,
                errorColor: '#cc0000',
                strict: false,
                trust: true
              });
            } catch (error) {
              document.getElementById('math-output').innerHTML = 
                '<span style="color: red; font-family: monospace;">LaTeX Error: ' + error.message + '</span>';
            }
          </script>
        </body>
        </html>
      `;

      await page.setContent(html);

      // Wait for KaTeX to render
      await page.waitForSelector('.math-container', { timeout: 5000 });
      await new Promise(resolve => setTimeout(resolve, 500));

      // Get the rendered element
      const element = await page.$('.math-container');
      if (!element) {
        throw new Error('Math container not found');
      }

      // Take screenshot of the math expression
      const imageBuffer = await element.screenshot({
        type: 'png',
        omitBackground: true
      });

      return imageBuffer;

    } finally {
      await page.close();
    }
  }

  /**
   * Process math content and return image data for expressions
   * @param {string} content - Content with LaTeX expressions
   * @returns {Promise<Object>} Processed content with image data
   */
  async processMathContent(content) {
    if (!content || typeof content !== 'string') {
      return { processedContent: content || '', mathImages: [] };
    }

    const expressions = this.extractLatexExpressions(content);
    const mathImages = [];
    let processedContent = content;

    // Process expressions in reverse order (from end to beginning) to maintain indices
    for (const expr of expressions) {
      try {
        const imageBuffer = await this.renderLatexToPng(expr.latex, expr.display);

        // Create a unique placeholder for the image
        const placeholder = `[MATH_IMAGE_${mathImages.length}]`;

        mathImages.push({
          latex: expr.latex,
          display: expr.display,
          imageBuffer: imageBuffer,
          placeholder: placeholder,
          originalText: expr.fullMatch
        });

        // Replace the LaTeX expression with placeholder using simple string replacement
        // Since expressions are sorted in reverse order, indices remain valid
        processedContent = processedContent.substring(0, expr.startIndex) +
                          placeholder +
                          processedContent.substring(expr.endIndex);

      } catch (error) {
        console.error('Error rendering LaTeX expression:', expr.latex, error);
        // Keep original LaTeX if rendering fails
      }
    }

    return {
      processedContent,
      mathImages: mathImages.reverse() // Reverse to match original order in content
    };
  }

  /**
   * Upload math image to Google Drive and return public URL
   * @param {Buffer} imageBuffer - PNG image buffer
   * @param {string} latex - Original LaTeX expression
   * @param {Object} googleService - Google service instance
   * @param {string} uid - User ID
   * @returns {Promise<string>} Public URL of uploaded image
   */
  async uploadMathImage(imageBuffer, latex, googleService, uid) {
    try {
      // Create a filename based on LaTeX content
      const sanitizedLatex = latex.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 50);
      const filename = `math_${sanitizedLatex}_${Date.now()}.png`;

      const result = await googleService.uploadMathNotesFile(uid, {
        buffer: imageBuffer,
        originalname: filename,
        mimetype: 'image/png',
        size: imageBuffer.length
      });

      return result.publicUrl;
    } catch (error) {
      console.error('Error uploading math image:', error);
      throw error;
    }
  }
}

module.exports = new LaTeXRenderService();
