/**
 * Attachment Classification Utilities
 *
 * Utilities for distinguishing instructor-annotated feedback files
 * from student-submitted files in Canvas assignment attachments.
 *
 * Detection Strategy:
 * 1. Filename patterns (high confidence): "annotated", "feedback", "graded", "comments"
 * 2. Timestamp comparison (medium confidence): Created after submission timestamp
 * 3. File type preference: PDFs are most common for annotations
 */

/**
 * Classify a single attachment as student submission or annotated feedback
 *
 * @param {Object} attachment - Canvas attachment object
 * @param {number} attachment.id - Attachment ID
 * @param {string} attachment.filename - File name
 * @param {string} attachment.display_name - Display name (may differ from filename)
 * @param {string} attachment.created_at - ISO timestamp when file was created/uploaded
 * @param {string} attachment['content-type'] - MIME type
 * @param {Object} submission - Canvas submission object
 * @param {string} submission.submitted_at - ISO timestamp when assignment was submitted
 * @returns {Object} Classification result with type, confidence, and reason
 */
function classifyAttachment(attachment, submission) {
  const submittedAt = submission.submitted_at ? new Date(submission.submitted_at) : null;
  const attachmentCreatedAt = new Date(attachment.created_at);

  // Extract filename for pattern matching
  const filename = (attachment.display_name || attachment.filename || '').toLowerCase();

  // Heuristic 1: Filename contains feedback keywords (HIGH CONFIDENCE)
  // Common patterns: "essay_annotated.pdf", "feedback_assignment1.pdf", "graded_paper.pdf"
  const feedbackKeywords = /annotated|feedback|graded|comments|instructor|teacher|professor/i;
  const hasFeedbackKeyword = feedbackKeywords.test(filename);

  if (hasFeedbackKeyword) {
    return {
      type: 'annotated_feedback',
      confidence: 'high',
      reason: 'filename_keyword',
      details: `Filename contains feedback keyword: "${filename}"`
    };
  }

  // Heuristic 2: Created after submission + is PDF (MEDIUM CONFIDENCE)
  // Instructor typically annotates and uploads after student submits
  const isAfterSubmission = submittedAt && attachmentCreatedAt > submittedAt;
  const isPDF = attachment['content-type']?.includes('pdf');

  if (isAfterSubmission && isPDF) {
    const timeDiffMinutes = Math.round((attachmentCreatedAt - submittedAt) / (1000 * 60));
    return {
      type: 'annotated_feedback',
      confidence: 'medium',
      reason: 'timestamp_and_type',
      details: `PDF uploaded ${timeDiffMinutes} minutes after submission`
    };
  }

  // Heuristic 3: Created significantly after submission (any file type)
  // More than 1 hour after submission is likely feedback
  if (submittedAt) {
    const hoursDiff = (attachmentCreatedAt - submittedAt) / (1000 * 60 * 60);
    if (hoursDiff > 1) {
      return {
        type: 'annotated_feedback',
        confidence: 'low',
        reason: 'late_upload',
        details: `Uploaded ${Math.round(hoursDiff)} hours after submission`
      };
    }
  }

  // Default: Treat as student submission
  return {
    type: 'student_submission',
    confidence: 'high',
    reason: 'default',
    details: 'No feedback indicators detected'
  };
}

/**
 * Categorize all attachments in a submission into feedback vs. student files
 *
 * @param {Array} attachments - Array of Canvas attachment objects
 * @param {Object} submission - Canvas submission object
 * @returns {Object} Categorized attachments with studentSubmissions and annotatedFeedback arrays
 */
function categorizeAttachments(attachments, submission) {
  // Handle edge cases
  if (!attachments || !Array.isArray(attachments)) {
    return {
      studentSubmissions: [],
      annotatedFeedback: [],
      summary: {
        total: 0,
        studentCount: 0,
        feedbackCount: 0,
        classifications: []
      }
    };
  }

  if (attachments.length === 0) {
    return {
      studentSubmissions: [],
      annotatedFeedback: [],
      summary: {
        total: 0,
        studentCount: 0,
        feedbackCount: 0,
        classifications: []
      }
    };
  }

  const result = {
    studentSubmissions: [],
    annotatedFeedback: []
  };

  const classifications = [];

  // Classify each attachment
  attachments.forEach(attachment => {
    const classification = classifyAttachment(attachment, submission);

    // Store classification for debugging/monitoring
    classifications.push({
      id: attachment.id,
      filename: attachment.display_name || attachment.filename,
      ...classification
    });

    // Categorize attachment with classification metadata
    const enrichedAttachment = {
      ...attachment,
      _classification: classification
    };

    if (classification.type === 'annotated_feedback') {
      result.annotatedFeedback.push(enrichedAttachment);
    } else {
      result.studentSubmissions.push(enrichedAttachment);
    }
  });

  // Sort annotated feedback by date (newest first)
  // Students want to see the most recent feedback first
  result.annotatedFeedback.sort((a, b) =>
    new Date(b.created_at) - new Date(a.created_at)
  );

  // Sort student submissions by date (oldest first)
  // Chronological order for submission history
  result.studentSubmissions.sort((a, b) =>
    new Date(a.created_at) - new Date(b.created_at)
  );

  // Add summary metadata
  result.summary = {
    total: attachments.length,
    studentCount: result.studentSubmissions.length,
    feedbackCount: result.annotatedFeedback.length,
    classifications: classifications
  };

  // Log categorization results for monitoring
  if (result.annotatedFeedback.length > 0) {
    console.log(`[Attachment Categorization] Found ${result.annotatedFeedback.length} annotated feedback files:`);
    result.annotatedFeedback.forEach(file => {
      console.log(`  - ${file.display_name || file.filename} (${file._classification.confidence} confidence: ${file._classification.reason})`);
    });
  }

  return result;
}

/**
 * Check if a submission has any annotated feedback attachments
 *
 * @param {Array} attachments - Array of Canvas attachment objects
 * @param {Object} submission - Canvas submission object
 * @returns {boolean} True if annotated feedback exists
 */
function hasAnnotatedFeedback(attachments, submission) {
  const categorized = categorizeAttachments(attachments, submission);
  return categorized.annotatedFeedback.length > 0;
}

/**
 * Get statistics about attachment categorization
 * Useful for monitoring detection accuracy
 *
 * @param {Array} attachments - Array of Canvas attachment objects
 * @param {Object} submission - Canvas submission object
 * @returns {Object} Statistics object
 */
function getCategorizationStats(attachments, submission) {
  const categorized = categorizeAttachments(attachments, submission);

  return {
    totalAttachments: categorized.summary.total,
    studentSubmissions: categorized.summary.studentCount,
    annotatedFeedback: categorized.summary.feedbackCount,
    feedbackPercentage: categorized.summary.total > 0
      ? Math.round((categorized.summary.feedbackCount / categorized.summary.total) * 100)
      : 0,
    hasAnnotations: categorized.summary.feedbackCount > 0,
    confidenceBreakdown: {
      high: categorized.summary.classifications.filter(c => c.confidence === 'high').length,
      medium: categorized.summary.classifications.filter(c => c.confidence === 'medium').length,
      low: categorized.summary.classifications.filter(c => c.confidence === 'low').length
    }
  };
}

module.exports = {
  classifyAttachment,
  categorizeAttachments,
  hasAnnotatedFeedback,
  getCategorizationStats
};
