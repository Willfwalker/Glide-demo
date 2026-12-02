const fs = require('fs').promises;
const path = require('path');
const yaml = require('js-yaml');
const Handlebars = require('handlebars');

/**
 * Service for managing and rendering prompt templates with versioning support
 */
class PromptTemplateService {
  constructor() {
    this.templatesPath = path.join(__dirname, '../templates/prompts');
    this.templateCache = new Map();
    this.compiledTemplates = new Map();
    
    // Register Handlebars helpers
    this.registerHelpers();
  }

  /**
   * Register custom Handlebars helpers for prompt templates
   */
  registerHelpers() {
    // Format date helper
    Handlebars.registerHelper('formatDate', (dateStr) => {
      if (!dateStr) return 'No date';
      
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    });

    // Join array helper
    Handlebars.registerHelper('join', (array, separator) => {
      if (!Array.isArray(array)) return '';
      return array.join(separator || ', ');
    });

    // Conditional helper for assignments
    Handlebars.registerHelper('hasAssignments', (assignments) => {
      return Array.isArray(assignments) && assignments.length > 0;
    });

    // Count helper
    Handlebars.registerHelper('count', (array) => {
      return Array.isArray(array) ? array.length : 0;
    });
  }

  /**
   * Load and cache a prompt template
   * @param {string} templateName - Name of the template (without extension)
   * @param {string} version - Template version (default: latest)
   * @returns {Promise<Object>} Template configuration
   */
  async loadTemplate(templateName, version = 'v1') {
    const cacheKey = `${templateName}-${version}`;
    
    if (this.templateCache.has(cacheKey)) {
      return this.templateCache.get(cacheKey);
    }

    try {
      const templateFile = `${templateName}-${version}.yaml`;
      const templatePath = path.join(this.templatesPath, templateFile);
      
      const templateContent = await fs.readFile(templatePath, 'utf8');
      const templateConfig = yaml.load(templateContent);
      
      // Validate template structure
      this.validateTemplate(templateConfig);
      
      // Cache the template
      this.templateCache.set(cacheKey, templateConfig);
      
      return templateConfig;
    } catch (error) {
      throw new Error(`Failed to load template ${templateName}-${version}: ${error.message}`);
    }
  }

  /**
   * Validate template configuration structure
   * @param {Object} template - Template configuration
   */
  validateTemplate(template) {
    const requiredFields = ['version', 'name', 'template'];
    
    for (const field of requiredFields) {
      if (!template[field]) {
        throw new Error(`Template missing required field: ${field}`);
      }
    }

    if (template.parameters && !Array.isArray(template.parameters)) {
      throw new Error('Template parameters must be an array');
    }
  }

  /**
   * Compile a template for faster rendering
   * @param {string} templateName - Name of the template
   * @param {string} version - Template version
   * @returns {Promise<Function>} Compiled Handlebars template
   */
  async compileTemplate(templateName, version = 'v1') {
    const cacheKey = `${templateName}-${version}`;
    
    if (this.compiledTemplates.has(cacheKey)) {
      return this.compiledTemplates.get(cacheKey);
    }

    const templateConfig = await this.loadTemplate(templateName, version);
    const compiled = Handlebars.compile(templateConfig.template);
    
    this.compiledTemplates.set(cacheKey, compiled);
    return compiled;
  }

  /**
   * Render a prompt template with provided data
   * @param {string} templateName - Name of the template
   * @param {Object} data - Data to render in the template
   * @param {Object} options - Rendering options
   * @param {string} options.version - Template version
   * @param {boolean} options.validate - Whether to validate input data
   * @returns {Promise<string>} Rendered prompt
   */
  async renderPrompt(templateName, data, options = {}) {
    const { version = 'v1', validate = true } = options;
    
    try {
      // Load template configuration
      const templateConfig = await this.loadTemplate(templateName, version);
      
      // Validate input data if requested
      if (validate) {
        this.validateInputData(templateConfig, data);
      }

      // Prepare template data with helper functions
      const templateData = this.prepareTemplateData(data);
      
      // Compile and render template
      const compiledTemplate = await this.compileTemplate(templateName, version);
      const renderedPrompt = compiledTemplate(templateData);
      
      return {
        prompt: renderedPrompt,
        metadata: {
          templateName,
          version: templateConfig.version,
          renderedAt: new Date().toISOString(),
          parametersUsed: Object.keys(data)
        }
      };
    } catch (error) {
      throw new Error(`Failed to render prompt ${templateName}: ${error.message}`);
    }
  }

  /**
   * Validate input data against template parameters
   * @param {Object} templateConfig - Template configuration
   * @param {Object} data - Input data to validate
   */
  validateInputData(templateConfig, data) {
    if (!templateConfig.parameters) return;

    for (const param of templateConfig.parameters) {
      if (param.required && !(param.name in data)) {
        throw new Error(`Required parameter missing: ${param.name}`);
      }

      if (param.name in data && param.type) {
        const value = data[param.name];
        const actualType = Array.isArray(value) ? 'array' : typeof value;
        
        if (actualType !== param.type) {
          throw new Error(`Parameter ${param.name} expected type ${param.type}, got ${actualType}`);
        }
      }
    }
  }

  /**
   * Prepare template data with computed values
   * @param {Object} data - Raw input data
   * @returns {Object} Enhanced template data
   */
  prepareTemplateData(data) {
    const enhanced = { ...data };

    // Add computed values
    if (data.overdueAssignments) {
      enhanced.overdueCount = data.overdueAssignments.length;
    }
    
    if (data.thisWeekAssignments) {
      enhanced.thisWeekCount = data.thisWeekAssignments.length;
    }
    
    if (data.upcomingAssignments) {
      enhanced.upcomingCount = data.upcomingAssignments.length;
    }

    // Calculate total assignments
    enhanced.totalAssignments = (enhanced.overdueCount || 0) + 
                                (enhanced.thisWeekCount || 0) + 
                                (enhanced.upcomingCount || 0);

    // Format custom constraints if provided
    if (data.customPrompts && Array.isArray(data.customPrompts)) {
      enhanced.customConstraints = data.customPrompts.map(prompt =>
        `- ${prompt.title}: ${prompt.description}${prompt.days?.length ? ` (affects ${prompt.days.join(', ')})` : ''}`
      ).join('\n');
    }

    return enhanced;
  }

  /**
   * Get available template versions for a template name
   * @param {string} templateName - Name of the template
   * @returns {Promise<Array>} Available versions
   */
  async getAvailableVersions(templateName) {
    try {
      const files = await fs.readdir(this.templatesPath);
      const templateFiles = files.filter(file => 
        file.startsWith(`${templateName}-`) && file.endsWith('.yaml')
      );
      
      return templateFiles.map(file => {
        const match = file.match(new RegExp(`${templateName}-(.*)\\.yaml`));
        return match ? match[1] : null;
      }).filter(Boolean);
    } catch (error) {
      throw new Error(`Failed to get versions for template ${templateName}: ${error.message}`);
    }
  }

  /**
   * Clear template cache (useful for development/testing)
   */
  clearCache() {
    this.templateCache.clear();
    this.compiledTemplates.clear();
  }

  /**
   * Validate a prompt before sending to AI
   * @param {string} prompt - Prompt to validate
   * @param {Object} options - Validation options
   * @returns {Object} Validation result
   */
  validatePrompt(prompt, options = {}) {
    const { maxLength = 50000, minLength = 100 } = options;
    
    const issues = [];
    
    // Length validation
    if (prompt.length > maxLength) {
      issues.push(`Prompt too long: ${prompt.length} characters (max: ${maxLength})`);
    }
    
    if (prompt.length < minLength) {
      issues.push(`Prompt too short: ${prompt.length} characters (min: ${minLength})`);
    }

    // Content validation
    if (!prompt.includes('JSON')) {
      issues.push('Prompt should request JSON response format');
    }

    // Safety validation
    const suspiciousPatterns = [
      /ignore.*(previous|above|instructions)/i,
      /system.*(prompt|message)/i,
      /\b(hack|exploit|bypass)\b/i
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(prompt)) {
        issues.push(`Potentially unsafe content detected: ${pattern.toString()}`);
      }
    }

    return {
      isValid: issues.length === 0,
      issues,
      stats: {
        length: prompt.length,
        wordCount: prompt.split(/\s+/).length,
        lineCount: prompt.split('\n').length
      }
    };
  }
}

module.exports = new PromptTemplateService();
