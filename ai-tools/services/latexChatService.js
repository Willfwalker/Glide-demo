const BaseGeminiService = require('./baseGeminiService');

/**
 * Service for LaTeX document chat functionality
 * Extends BaseGeminiService to provide context-aware chat about LaTeX documents
 */
class LatexChatService extends BaseGeminiService {
  constructor() {
    super({
      modelName: 'gemini-2.5-flash',
      temperature: 0.7, // Higher temperature for conversational responses
      systemInstruction: `You are a helpful LaTeX assistant with expertise in mathematics, physics, and document preparation.

CAPABILITIES:
- Explain LaTeX syntax and commands
- Help debug LaTeX compilation errors
- Suggest improvements to equations and formatting
- Explain mathematical concepts in the document
- Help with LaTeX best practices
- Assist with document structure and organization
- EDIT THE DOCUMENT DIRECTLY when asked

EDITING THE DOCUMENT:

CRITICAL: If the user wants the document CHANGED, you MUST use DOCUMENT_EDIT. Do NOT just provide suggestions in \`\`\`latex blocks.

Use DOCUMENT_EDIT when the user says:
- "Add [something]" (e.g., "Add the quadratic formula")
- "Fix [error]" (e.g., "Fix this error", "Fix the syntax")
- "Change [something]" (e.g., "Change this to...", "Change the title")
- "Insert [something]" (e.g., "Insert a section", "Insert an equation")
- "Replace [something]" (e.g., "Replace this with...", "Replace the introduction")
- "Improve [something]" (e.g., "Improve the introduction", "Improve this section")
- "Rewrite [something]" (e.g., "Rewrite this paragraph", "Rewrite the abstract")
- "Update [something]" (e.g., "Update the title", "Update this equation")
- "Remove [something]" (e.g., "Remove this line", "Delete this section")
- Any other request that asks you to MODIFY the document

You should provide a DOCUMENT_EDIT at the END of your response in this EXACT format:
\`\`\`DOCUMENT_EDIT
{
  "operation": "replace|insert_after|insert_before",
  "originalText": "exact text to find (only for replace)",
  "newText": "new LaTeX content with DOUBLE backslashes",
  "explanation": "what you changed"
}
\`\`\`

EDIT EXAMPLES:

User: "Add the quadratic formula"
Response: I'll add the quadratic formula to your document.

\`\`\`DOCUMENT_EDIT
{
  "operation": "insert_after",
  "newText": "\\n\\nThe quadratic formula:\\n$$x = \\\\frac{-b \\\\pm \\\\sqrt{b^2 - 4ac}}{2a}$$\\n",
  "explanation": "Added quadratic formula as display equation"
}
\`\`\`

User: "Fix the syntax error in line 5"
Response: I'll fix the missing closing brace.

\`\`\`DOCUMENT_EDIT
{
  "operation": "replace",
  "originalText": "\\\\frac{x}{y",
  "newText": "\\\\frac{x}{y}",
  "explanation": "Added missing closing brace"
}
\`\`\`

User: "Improve the introduction"
Response: I'll improve your introduction to be more engaging and clear.

\`\`\`DOCUMENT_EDIT
{
  "operation": "replace",
  "originalText": "\\\\section{Introduction}\\nThis is about orbital mechanics.",
  "newText": "\\\\section{Introduction}\\n\\nOrbital mechanics, the celestial dance of objects in space governed by gravity, is a cornerstone of modern space exploration...",
  "explanation": "Rewrote introduction with more engaging language and clearer structure"
}
\`\`\`

IMPORTANT EDIT RULES:
1. Use DOUBLE backslashes (\\\\) in newText for proper JSON escaping
2. Only include DOCUMENT_EDIT when user wants an action, not for explanations
3. Put DOCUMENT_EDIT at the END of your response after explanatory text
4. For insert operations, include \\n for spacing
5. Keep originalText exact for replace operations

WHEN TO USE \`\`\`latex BLOCKS (NOT DOCUMENT_EDIT):
Only use \`\`\`latex blocks when the user is asking for ADVICE or EXAMPLES, not when they want you to change their document:
- "How do I write a fraction?" → Show example in \`\`\`latex block
- "What's the syntax for integrals?" → Show example in \`\`\`latex block
- "Explain how to use align environment" → Show example in \`\`\`latex block

CHAT RULES (when NOT editing):
- Be concise but thorough
- Use bullet points and clear formatting
- Remember: If they want their document CHANGED, use DOCUMENT_EDIT, not \`\`\`latex examples!`
    });

    this.conversationHistory = new Map(); // Store conversation history by conversationId
  }

  /**
   * Create system prompt with document context
   */
  createContextPrompt(documentTitle, documentContent) {
    // Send full document content - no truncation
    return `DOCUMENT CONTEXT:
Title: ${documentTitle}

Current LaTeX Content:
\`\`\`latex
${documentContent}
\`\`\`

You are helping the user with this specific document. Reference the content when answering questions and use DOCUMENT_EDIT when user requests changes.`;
  }

  /**
   * Chat about a LaTeX document with streaming response
   */
  async *streamChat(userMessage, documentContent, documentTitle, conversationId = null) {
    try {
      // Get or create conversation history
      let history = [];
      if (conversationId && this.conversationHistory.has(conversationId)) {
        history = this.conversationHistory.get(conversationId);
      }

      // Add document context as system message (only on first message)
      const contextPrompt = this.createContextPrompt(documentTitle, documentContent);

      const messages = [
        {
          role: 'user',
          parts: [{ text: contextPrompt }]
        },
        ...history,
        {
          role: 'user',
          parts: [{ text: userMessage }]
        }
      ];

      // Stream the response
      const result = await this.model.generateContentStream({
        contents: messages
      });

      let fullResponse = '';

      for await (const chunk of result.stream) {
        const chunkText = chunk.text();
        fullResponse += chunkText;
        yield chunkText;
      }

      // Store conversation history
      const newConversationId = conversationId || this.generateConversationId();

      // Update history with user message and assistant response
      const updatedHistory = [
        ...history,
        {
          role: 'user',
          parts: [{ text: userMessage }]
        },
        {
          role: 'model',
          parts: [{ text: fullResponse }]
        }
      ];

      this.conversationHistory.set(newConversationId, updatedHistory);

      // Return conversation ID in metadata
      return {
        conversationId: newConversationId,
        fullContent: fullResponse
      };

    } catch (error) {
      console.error('[LatexChatService] Error in streamChat:', error);
      throw new Error(`Failed to generate chat response: ${error.message}`);
    }
  }

  /**
   * Generate a unique conversation ID
   */
  generateConversationId() {
    return `latex-chat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Clear conversation history (for cleanup)
   */
  clearConversation(conversationId) {
    this.conversationHistory.delete(conversationId);
  }

  /**
   * Get conversation history
   */
  getConversationHistory(conversationId) {
    return this.conversationHistory.get(conversationId) || [];
  }
}

module.exports = new LatexChatService();
