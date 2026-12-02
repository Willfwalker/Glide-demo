'use client';

import React, { useState } from 'react';
import { Header } from '../../../../components/Header';
import { BackButton } from '../../../../components/BackButton';
import {
  Layers,
  Trash2,
  CheckCircle,
  Lightbulb,
  Brain,
  Shuffle,
  Eye
} from 'lucide-react';

interface Chunk {
  id: string;
  title: string;
  content: string;
  color: string;
  order: number;
}

interface ChunkingSession {
  id: string;
  topic: string;
  originalText: string;
  chunks: Chunk[];
  createdAt: Date;
  lastPracticed: Date;
  practiceCount: number;
}

const chunkColors = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'
];

export default function ChunkingPage() {
  const [sessions, setSessions] = useState<ChunkingSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChunkingSession | null>(null);
  const [showNewSessionForm, setShowNewSessionForm] = useState(false);
  const [isPracticing, setIsPracticing] = useState(false);
  const [practiceMode, setPracticeMode] = useState<'sequential' | 'random'>('sequential');
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [showChunkContent, setShowChunkContent] = useState(false);
  const [practiceOrder, setPracticeOrder] = useState<number[]>([]);
  const [newSession, setNewSession] = useState({
    topic: '',
    originalText: ''
  });
  const [newChunk, setNewChunk] = useState({
    title: '',
    content: ''
  });
  const [showAddChunkForm, setShowAddChunkForm] = useState(false);
  const [editingChunk, setEditingChunk] = useState<string | null>(null);

  const createNewSession = () => {
    if (!newSession.topic.trim() || !newSession.originalText.trim()) return;

    const session: ChunkingSession = {
      id: Date.now().toString(),
      topic: newSession.topic,
      originalText: newSession.originalText,
      chunks: [],
      createdAt: new Date(),
      lastPracticed: new Date(),
      practiceCount: 0
    };

    setSessions([...sessions, session]);
    setCurrentSession(session);
    setNewSession({ topic: '', originalText: '' });
    setShowNewSessionForm(false);
  };

  const addChunk = () => {
    if (!currentSession || !newChunk.title.trim() || !newChunk.content.trim()) return;

    const chunk: Chunk = {
      id: Date.now().toString(),
      title: newChunk.title,
      content: newChunk.content,
      color: chunkColors[currentSession.chunks.length % chunkColors.length],
      order: currentSession.chunks.length + 1
    };

    const updatedSession = {
      ...currentSession,
      chunks: [...currentSession.chunks, chunk]
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
    setNewChunk({ title: '', content: '' });
    setShowAddChunkForm(false);
  };

  const updateChunk = (chunkId: string, title: string, content: string) => {
    if (!currentSession) return;

    const updatedSession = {
      ...currentSession,
      chunks: currentSession.chunks.map(chunk =>
        chunk.id === chunkId ? { ...chunk, title, content } : chunk
      )
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
    setEditingChunk(null);
  };

  const deleteChunk = (chunkId: string) => {
    if (!currentSession) return;

    const updatedSession = {
      ...currentSession,
      chunks: currentSession.chunks
        .filter(chunk => chunk.id !== chunkId)
        .map((chunk, index) => ({ ...chunk, order: index + 1 }))
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
  };

  const startPractice = (mode: 'sequential' | 'random') => {
    if (!currentSession || currentSession.chunks.length === 0) return;

    setPracticeMode(mode);
    setIsPracticing(true);
    setCurrentChunkIndex(0);
    setShowChunkContent(false);

    if (mode === 'random') {
      const shuffled = [...Array(currentSession.chunks.length).keys()].sort(() => Math.random() - 0.5);
      setPracticeOrder(shuffled);
    } else {
      setPracticeOrder([...Array(currentSession.chunks.length).keys()]);
    }
  };

  const nextChunk = () => {
    if (!currentSession) return;

    if (currentChunkIndex < practiceOrder.length - 1) {
      setCurrentChunkIndex(currentChunkIndex + 1);
      setShowChunkContent(false);
    } else {
      // Practice completed
      const updatedSession = {
        ...currentSession,
        lastPracticed: new Date(),
        practiceCount: currentSession.practiceCount + 1
      };
      setCurrentSession(updatedSession);
      setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
      setIsPracticing(false);
      setCurrentChunkIndex(0);
    }
  };

  const getCurrentChunk = () => {
    if (!currentSession || practiceOrder.length === 0) return null;
    const chunkIndex = practiceOrder[currentChunkIndex];
    return currentSession.chunks[chunkIndex];
  };

  const currentChunk = getCurrentChunk();

  const generateAIChunks = async () => {
    if (!currentSession) return;

    // Simulate AI chunking
    const words = currentSession.originalText.split(' ');
    const chunkSize = Math.ceil(words.length / 4);
    const aiChunks: Chunk[] = [];

    for (let i = 0; i < words.length; i += chunkSize) {
      const chunkWords = words.slice(i, i + chunkSize);
      const chunk: Chunk = {
        id: `ai-${Date.now()}-${i}`,
        title: `Chunk ${Math.floor(i / chunkSize) + 1}`,
        content: chunkWords.join(' '),
        color: chunkColors[Math.floor(i / chunkSize) % chunkColors.length],
        order: Math.floor(i / chunkSize) + 1
      };
      aiChunks.push(chunk);
    }

    const updatedSession = {
      ...currentSession,
      chunks: aiChunks
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
  };

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Chunking" />
      
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center mb-6">
          <BackButton />
          <div className="flex items-center">
            <Layers className="w-6 h-6 text-[var(--primary-color)] mr-2" />
            <h1 className="text-2xl font-bold text-[var(--primary-color)]">Chunking</h1>
          </div>
        </div>

        {isPracticing && currentSession && currentChunk ? (
          <div className="max-w-2xl mx-auto">
            <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8">
              <div className="text-center mb-6">
                <div className="text-sm text-[var(--secondary-color)] mb-2">
                  Chunk {currentChunkIndex + 1} of {practiceOrder.length} • {practiceMode === 'random' ? 'Random' : 'Sequential'} Mode
                </div>
                <div
                  className="inline-block px-4 py-2 rounded-lg text-white font-semibold mb-4"
                  style={{ backgroundColor: currentChunk.color }}
                >
                  {currentChunk.title}
                </div>
              </div>

              <div className="w-full bg-[var(--muted)] rounded-full h-2 mb-8">
                <div
                  className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentChunkIndex + 1) / practiceOrder.length) * 100}%` }}
                />
              </div>

              <div className="text-center mb-8">
                {!showChunkContent ? (
                  <div className="space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                      <Brain className="w-8 h-8 text-blue-600 mx-auto mb-3" />
                      <h3 className="text-lg font-semibold text-blue-800 mb-2">Recall</h3>
                      <p className="text-blue-700">
                        Try to remember the content of &quot;{currentChunk.title}&quot; before revealing it.
                      </p>
                    </div>
                    <button
                      onClick={() => setShowChunkContent(true)}
                      className="flex items-center bg-[var(--glide-blue)] text-white px-6 py-3 rounded-lg hover:bg-blue-600 transition-colors mx-auto"
                    >
                      <Eye className="w-5 h-5 mr-2" />
                      Reveal Content
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-left">
                      <h3 className="text-lg font-semibold text-green-800 mb-3">
                        {currentChunk.title}
                      </h3>
                      <p className="text-green-700 leading-relaxed">
                        {currentChunk.content}
                      </p>
                    </div>
                    <button
                      onClick={nextChunk}
                      className="bg-green-500 text-white px-6 py-3 rounded-lg hover:bg-green-600 transition-colors"
                    >
                      {currentChunkIndex < practiceOrder.length - 1 ? 'Next Chunk' : 'Complete Practice'}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-center">
                <button
                  onClick={() => {
                    setIsPracticing(false);
                    setCurrentChunkIndex(0);
                    setShowChunkContent(false);
                  }}
                  className="text-[var(--secondary-color)] hover:text-[var(--primary-color)] transition-colors"
                >
                  Exit Practice
                </button>
              </div>
            </div>
          </div>
        ) : !currentSession ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create New Session */}
            <div className="lg:col-span-2">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 text-center">
                <Layers className="w-16 h-16 text-[var(--primary-color)] mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
                  Start Chunking
                </h2>
                <p className="text-[var(--secondary-color)] mb-6">
                  Break down complex information into manageable pieces for easier memorization
                </p>
                <button
                  onClick={() => setShowNewSessionForm(true)}
                  className="bg-[var(--glide-blue)] text-white px-6 py-3 rounded-lg hover:bg-blue-600 transition-colors"
                >
                  Create New Session
                </button>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Saved Sessions */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Your Sessions
                </h3>
                {sessions.length === 0 ? (
                  <p className="text-[var(--secondary-color)] text-sm">No sessions yet</p>
                ) : (
                  <div className="space-y-3">
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        onClick={() => setCurrentSession(session)}
                        className="p-3 bg-[var(--muted)] rounded-lg cursor-pointer hover:bg-[var(--muted)] transition-colors"
                      >
                        <div className="font-medium text-[var(--primary-color)]">
                          {session.topic}
                        </div>
                        <div className="text-xs text-[var(--secondary-color)] mt-1">
                          {session.chunks.length} chunks • Practiced {session.practiceCount} times
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* How it Works */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">How it Works</h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Break complex information into smaller pieces</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Group related concepts together</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Practice recalling each chunk</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Gradually combine chunks together</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Session Details */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                      {currentSession.topic}
                    </h2>
                    <p className="text-[var(--secondary-color)] text-sm">
                      {currentSession.chunks.length} chunks created
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => startPractice('sequential')}
                      disabled={currentSession.chunks.length === 0}
                      className="bg-green-500 text-white px-3 py-2 rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    >
                      Practice Sequential
                    </button>
                    <button
                      onClick={() => startPractice('random')}
                      disabled={currentSession.chunks.length === 0}
                      className="bg-purple-500 text-white px-3 py-2 rounded-lg hover:bg-purple-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                    >
                      <Shuffle className="w-4 h-4 mr-1 inline" />
                      Random
                    </button>
                    <button
                      onClick={() => setShowAddChunkForm(true)}
                      className="bg-[var(--glide-blue)] text-white px-3 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm"
                    >
                      Add Chunk
                    </button>
                    <button
                      onClick={() => setCurrentSession(null)}
                      className="bg-[var(--muted)]0 text-white px-3 py-2 rounded-lg hover:bg-gray-600 transition-colors text-sm"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* Original Text */}
                <div className="mb-6">
                  <h3 className="text-lg font-medium text-[var(--primary-color)] mb-2">Original Text</h3>
                  <div className="bg-[var(--muted)] border border-[var(--border)] rounded-lg p-4">
                    <p className="text-[var(--secondary-color)] leading-relaxed">
                      {currentSession.originalText}
                    </p>
                  </div>
                  {currentSession.chunks.length === 0 && (
                    <button
                      onClick={generateAIChunks}
                      className="mt-3 bg-purple-500 text-white px-4 py-2 rounded-lg hover:bg-purple-600 transition-colors text-sm"
                    >
                      <Brain className="w-4 h-4 mr-1 inline" />
                      Auto-Generate Chunks
                    </button>
                  )}
                </div>

                {/* Chunks */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium text-[var(--primary-color)]">Chunks</h3>
                  {currentSession.chunks.length === 0 ? (
                    <div className="text-center py-8">
                      <Layers className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-3" />
                      <p className="text-[var(--secondary-color)]">
                        No chunks created yet. Add your first chunk or use auto-generation.
                      </p>
                    </div>
                  ) : (
                    currentSession.chunks
                      .sort((a, b) => a.order - b.order)
                      .map((chunk) => (
                        <div key={chunk.id} className="border border-[var(--border)] rounded-lg p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center mb-2">
                                <div
                                  className="w-6 h-6 rounded-full mr-3"
                                  style={{ backgroundColor: chunk.color }}
                                />
                                {editingChunk === chunk.id ? (
                                  <input
                                    type="text"
                                    defaultValue={chunk.title}
                                    onBlur={(e) => updateChunk(chunk.id, e.target.value, chunk.content)}
                                    onKeyPress={(e) => {
                                      if (e.key === 'Enter') {
                                        updateChunk(chunk.id, e.currentTarget.value, chunk.content);
                                      }
                                    }}
                                    className="text-lg font-medium text-[var(--primary-color)] border border-[var(--border)] rounded px-2 py-1"
                                    autoFocus
                                  />
                                ) : (
                                  <h4
                                    className="text-lg font-medium text-[var(--primary-color)] cursor-pointer"
                                    onClick={() => setEditingChunk(chunk.id)}
                                  >
                                    {chunk.title}
                                  </h4>
                                )}
                              </div>
                              <p className="text-[var(--secondary-color)] leading-relaxed">
                                {chunk.content}
                              </p>
                            </div>
                            <button
                              onClick={() => deleteChunk(chunk.id)}
                              className="text-red-500 hover:text-red-700 transition-colors ml-4"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Session Stats
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Chunks:</span>
                    <span className="font-medium">{currentSession.chunks.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Practice Sessions:</span>
                    <span className="font-medium">{currentSession.practiceCount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Last Practiced:</span>
                    <span className="font-medium text-sm">
                      {currentSession.lastPracticed.toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Lightbulb className="w-5 h-5 mr-2" />
                  Tips
                </h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Keep chunks to 5-9 items max</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Group related information together</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Use meaningful labels for chunks</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Practice both sequential and random order</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* New Session Modal */}
      {showNewSessionForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-2xl mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Create New Chunking Session
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Topic
                </label>
                <input
                  type="text"
                  value={newSession.topic}
                  onChange={(e) => setNewSession({ ...newSession, topic: e.target.value })}
                  placeholder="e.g., Periodic Table Elements, Historical Timeline"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Text to Chunk
                </label>
                <textarea
                  value={newSession.originalText}
                  onChange={(e) => setNewSession({ ...newSession, originalText: e.target.value })}
                  placeholder="Paste the text you want to break down into chunks..."
                  rows={6}
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={createNewSession}
                  disabled={!newSession.topic.trim() || !newSession.originalText.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create Session
                </button>
                <button
                  onClick={() => {
                    setShowNewSessionForm(false);
                    setNewSession({ topic: '', originalText: '' });
                  }}
                  className="flex-1 bg-[var(--muted)]0 text-white py-3 rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Chunk Modal */}
      {showAddChunkForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Add New Chunk
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Chunk Title
                </label>
                <input
                  type="text"
                  value={newChunk.title}
                  onChange={(e) => setNewChunk({ ...newChunk, title: e.target.value })}
                  placeholder="e.g., Introduction, Main Points"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Content
                </label>
                <textarea
                  value={newChunk.content}
                  onChange={(e) => setNewChunk({ ...newChunk, content: e.target.value })}
                  placeholder="Enter the content for this chunk..."
                  rows={4}
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={addChunk}
                  disabled={!newChunk.title.trim() || !newChunk.content.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Chunk
                </button>
                <button
                  onClick={() => {
                    setShowAddChunkForm(false);
                    setNewChunk({ title: '', content: '' });
                  }}
                  className="flex-1 bg-[var(--muted)]0 text-white py-3 rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
