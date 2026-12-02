'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '../../../../components/Header';
import { Breadcrumb } from '../../../../components/Breadcrumb';

import { answerQuestion } from '../../../../services/api';
import { 
  ArrowLeft, 
  MessageCircle, 
  Send, 
  Loader2,
  Brain,
  Lightbulb,
  BookOpen,
  ArrowRight,
  HelpCircle
} from 'lucide-react';

interface Answer {
  id: string;
  question: string;
  answer: string;
  explanation: string;
  examples: string[];
  analogies: string[];
  relatedConcepts: string[];
  furtherReading: string[];
  difficulty: string;
  confidence: string;
  createdAt: string;
  source: string;
}

export default function QuestionPage() {
  const router = useRouter();
  const { } = useTypedAuth();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState<Answer[]>([]);

  const exampleQuestions = [
    "How does photosynthesis work?",
    "What is the difference between mitosis and meiosis?",
    "Explain Newton's laws of motion",
    "How do neural networks learn?",
    "What causes climate change?"
  ];

  const askQuestion = async () => {
    if (!question.trim()) {
      alert('Please enter a question');
      return;
    }

    try {
      setLoading(true);

      const data = await answerQuestion(question.trim());

      if ((data as any)?.success) {
        setAnswers([(data as any).answer, ...answers]);
        setQuestion('');
      } else {
        throw new Error((data as any)?.error || 'Failed to get answer');
      }
    } catch (error) {
      console.error('Error asking question:', error);

      // Show more specific error messages
      let errorMessage = 'Failed to get answer. Please try again.';
      if (error instanceof Error && error.message?.includes('overloaded')) {
        errorMessage = 'Our AI is currently experiencing high demand. We\'ve provided a general response, or you can try again in a few minutes for a more detailed answer.';
      } else if (error instanceof Error && error.message?.includes('503')) {
        errorMessage = 'Our AI service is temporarily busy. Please try again in a moment.';
      }

      alert(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleExampleClick = (exampleQuestion: string) => {
    setQuestion(exampleQuestion);
  };

  const handleBackClick = () => {
    router.push('/study-center/learn');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      askQuestion();
    }
  };

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'high': return 'text-green-600 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'low': return 'text-red-600 bg-red-100';
      default: return 'text-[var(--text-secondary)] bg-[var(--muted)]';
    }
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'beginner': return 'text-green-600 bg-green-100';
      case 'intermediate': return 'text-yellow-600 bg-yellow-100';
      case 'advanced': return 'text-red-600 bg-red-100';
      default: return 'text-[var(--text-secondary)] bg-[var(--muted)]';
    }
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Ask Questions" />
      <Breadcrumb />

      <div className="p-8">
        <div className="max-w-4xl mx-auto">
          {/* Back Button */}
          <button
            onClick={handleBackClick}
            className="flex items-center text-[var(--secondary-color)] hover:text-[var(--primary-color)] mb-6 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Learn
          </button>

          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex p-4 bg-[var(--glide-blue)] bg-opacity-10 rounded-full mb-4">
              <MessageCircle className="w-8 h-8 text-[var(--glide-blue)]" />
            </div>
            <h1 className="text-3xl font-bold text-[var(--primary-color)] mb-4">
              Ask Any Question
            </h1>
            <p className="text-[var(--secondary-color)]">
              Get instant, detailed answers with explanations, examples, and related concepts.
            </p>
          </div>

          {/* Question Input */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-8">
            <div className="flex space-x-4">
              <div className="flex-1">
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask any question about any topic..."
                  className="w-full px-4 py-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent resize-none"
                  rows={3}
                />
              </div>
              <button
                onClick={askQuestion}
                disabled={loading || !question.trim()}
                className="flex items-center justify-center px-6 py-3 bg-[var(--glide-blue)] text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          {/* Example Questions */}
          {answers.length === 0 && (
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6 mb-8">
              <h3 className="font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                <HelpCircle className="w-5 h-5 mr-2" />
                Try these example questions:
              </h3>
              <div className="space-y-2">
                {exampleQuestions.map((example, index) => (
                  <button
                    key={index}
                    onClick={() => handleExampleClick(example)}
                    className="block w-full text-left px-4 py-3 bg-[var(--muted)] hover:bg-[var(--muted)] rounded-lg transition-colors text-[var(--secondary-color)] hover:text-[var(--primary-color)]"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Answers */}
          <div className="space-y-6">
            {answers.map((answer) => (
              <div key={answer.id} className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                {/* Question */}
                <div className="mb-6">
                  <div className="flex items-start space-x-3 mb-4">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <MessageCircle className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                        Your Question:
                      </h3>
                      <p className="text-[var(--secondary-color)]">
                        {answer.question}
                      </p>
                    </div>
                  </div>
                  
                  {/* Metadata */}
                  <div className="flex items-center space-x-3 text-sm">
                    <span className={`px-2 py-1 rounded-full ${getDifficultyColor(answer.difficulty)}`}>
                      {answer.difficulty}
                    </span>
                    <span className={`px-2 py-1 rounded-full ${getConfidenceColor(answer.confidence)}`}>
                      {answer.confidence} confidence
                    </span>
                  </div>
                </div>

                {/* Answer */}
                <div className="mb-6">
                  <div className="flex items-start space-x-3 mb-4">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <Brain className="w-5 h-5 text-green-600" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                        Answer:
                      </h3>
                      <div className="text-[var(--secondary-color)] leading-relaxed whitespace-pre-line">
                        {answer.answer}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Explanation */}
                {answer.explanation && (
                  <div className="mb-6">
                    <div className="flex items-start space-x-3">
                      <div className="p-2 bg-purple-100 rounded-lg">
                        <Lightbulb className="w-5 h-5 text-purple-600" />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-[var(--primary-color)] mb-2">
                          Explanation:
                        </h3>
                        <div className="text-[var(--secondary-color)] leading-relaxed whitespace-pre-line">
                          {answer.explanation}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Examples */}
                {answer.examples && answer.examples.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold text-[var(--primary-color)] mb-3">
                      Examples:
                    </h4>
                    <div className="space-y-2">
                      {answer.examples.map((example, index) => (
                        <div key={index} className="bg-blue-50 rounded-lg p-3">
                          <p className="text-sm text-[var(--secondary-color)]">
                            {example}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Analogies */}
                {answer.analogies && answer.analogies.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold text-[var(--primary-color)] mb-3">
                      Analogies:
                    </h4>
                    <div className="space-y-2">
                      {answer.analogies.map((analogy, index) => (
                        <div key={index} className="bg-yellow-50 rounded-lg p-3">
                          <p className="text-sm text-[var(--secondary-color)]">
                            {analogy}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Related Concepts */}
                {answer.relatedConcepts && answer.relatedConcepts.length > 0 && (
                  <div className="mb-6">
                    <h4 className="font-semibold text-[var(--primary-color)] mb-3">
                      Related Concepts:
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {answer.relatedConcepts.map((concept, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-[var(--muted)] text-[var(--secondary-color)] rounded-full text-sm"
                        >
                          {concept}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Further Reading */}
                {answer.furtherReading && answer.furtherReading.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-[var(--primary-color)] mb-3 flex items-center">
                      <BookOpen className="w-5 h-5 mr-2" />
                      Further Reading:
                    </h4>
                    <div className="space-y-2">
                      {answer.furtherReading.map((topic, index) => (
                        <button
                          key={index}
                          onClick={() => setQuestion(topic)}
                          className="flex items-center justify-between w-full p-3 bg-[var(--muted)] hover:bg-[var(--muted)] rounded-lg transition-colors text-left"
                        >
                          <span className="text-sm text-[var(--secondary-color)]">
                            {topic}
                          </span>
                          <ArrowRight className="w-4 h-4 text-[var(--secondary-color)]" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Empty State */}
          {answers.length === 0 && (
            <div className="text-center py-12">
              <div className="inline-flex p-4 bg-[var(--muted)] rounded-full mb-4">
                <MessageCircle className="w-8 h-8 text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-2">
                Ready to Answer Your Questions
              </h3>
              <p className="text-[var(--secondary-color)]">
                Ask any question and get detailed, educational answers with examples and explanations.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
