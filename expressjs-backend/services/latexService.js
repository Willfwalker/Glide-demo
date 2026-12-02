const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { promisify } = require('util');

const execAsync = promisify(exec);

/**
 * LaTeX Compilation Service
 * Compiles LaTeX source code to PDF using pdflatex
 */
class LatexService {
  /**
   * Compile LaTeX source code to PDF
   * @param {string} latexContent - The LaTeX source code
   * @param {string} filename - Base filename (without extension)
   * @returns {Promise<Buffer>} PDF file buffer
   */
  async compileToPDF(latexContent, filename = 'document') {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'latex-'));
    const texFile = path.join(tempDir, `${filename}.tex`);
    const pdfFile = path.join(tempDir, `${filename}.pdf`);

    try {
      // Write LaTeX content to temporary file
      await fs.writeFile(texFile, latexContent, 'utf8');

      // Compile with pdflatex (run twice for references and TOC)
      // -interaction=nonstopmode: don't stop for errors
      // -halt-on-error: exit on first error
      // -output-directory: specify output location
      const pdflatexCommand = `pdflatex -interaction=nonstopmode -halt-on-error -output-directory="${tempDir}" "${texFile}"`;

      try {
        // First pass
        await execAsync(pdflatexCommand, {
          cwd: tempDir,
          timeout: 30000, // 30 second timeout
        });

        // Second pass for references
        await execAsync(pdflatexCommand, {
          cwd: tempDir,
          timeout: 30000,
        });
      } catch (execError) {
        // Read the log file for better error messages
        const logFile = path.join(tempDir, `${filename}.log`);
        let errorMessage = 'LaTeX compilation failed';

        try {
          const logContent = await fs.readFile(logFile, 'utf8');
          // Extract the actual error from log
          const errorMatch = logContent.match(/! (.+)/);
          if (errorMatch) {
            errorMessage = errorMatch[1];
          }
        } catch (logError) {
          // If we can't read the log, use the exec error
          errorMessage = execError.message;
        }

        throw new Error(`LaTeX compilation error: ${errorMessage}`);
      }

      // Read the generated PDF
      const pdfBuffer = await fs.readFile(pdfFile);

      return pdfBuffer;
    } finally {
      // Clean up temporary files
      try {
        await fs.rm(tempDir, { recursive: true, force: true });
      } catch (cleanupError) {
        console.error('Error cleaning up temp directory:', cleanupError);
      }
    }
  }

  /**
   * Check if pdflatex is available on the system
   * @returns {Promise<boolean>}
   */
  async isPdflatexAvailable() {
    try {
      await execAsync('pdflatex --version');
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Wrap content in a minimal LaTeX document if it's not already a full document
   * @param {string} content - LaTeX content
   * @returns {string} Full LaTeX document
   */
  ensureFullDocument(content) {
    // Check if content already has document structure
    if (content.includes('\\documentclass')) {
      return content;
    }

    // Wrap in minimal document
    return `\\documentclass[11pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage{amsmath}
\\usepackage{amssymb}
\\usepackage{graphicx}
\\usepackage[margin=1in]{geometry}

\\begin{document}

${content}

\\end{document}`;
  }
}

module.exports = new LatexService();
