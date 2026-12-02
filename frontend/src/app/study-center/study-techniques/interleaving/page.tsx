'use client';

import React, { useState, useEffect } from 'react';
import { Header } from '../../../../components/Header';
import { BackButton } from '../../../../components/BackButton';
import {
  Zap,
  Trash2,
  Shuffle,
  Play,
  Pause,
  CheckCircle,
  Lightbulb,
  BookOpen
} from 'lucide-react';

interface StudyTopic {
  id: string;
  name: string;
  subject: string;
  color: string;
  timeSpent: number; // in minutes
  questionsAnswered: number;
  correctAnswers: number;
}

interface InterleavingSession {
  id: string;
  name: string;
  topics: StudyTopic[];
  sessionDuration: number; // in minutes
  topicSwitchInterval: number; // in minutes
  isActive: boolean;
  currentTopicIndex: number;
  timeElapsed: number; // in seconds
  createdAt: Date;
  completedAt?: Date;
}

const topicColors = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'
];

export default function InterleavingPage() {
  const [sessions, setSessions] = useState<InterleavingSession[]>([]);
  const [currentSession, setCurrentSession] = useState<InterleavingSession | null>(null);
  const [showNewSessionForm, setShowNewSessionForm] = useState(false);
  const [showAddTopicForm, setShowAddTopicForm] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [topicTimeElapsed, setTopicTimeElapsed] = useState(0);
  const [newSession, setNewSession] = useState({
    name: '',
    sessionDuration: 60,
    topicSwitchInterval: 15
  });
  const [newTopic, setNewTopic] = useState({
    name: '',
    subject: ''
  });

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && currentSession) {
      interval = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
        setTopicTimeElapsed(prev => {
          const newTime = prev + 1;
          // Check if it's time to switch topics
          if (newTime >= currentSession.topicSwitchInterval * 60) {
            switchToNextTopic();
            return 0;
          }
          return newTime;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, currentSession]);

  const createNewSession = () => {
    if (!newSession.name.trim()) return;

    const session: InterleavingSession = {
      id: Date.now().toString(),
      name: newSession.name,
      topics: [],
      sessionDuration: newSession.sessionDuration,
      topicSwitchInterval: newSession.topicSwitchInterval,
      isActive: false,
      currentTopicIndex: 0,
      timeElapsed: 0,
      createdAt: new Date()
    };

    setSessions([...sessions, session]);
    setCurrentSession(session);
    setNewSession({ name: '', sessionDuration: 60, topicSwitchInterval: 15 });
    setShowNewSessionForm(false);
  };

  const addTopic = () => {
    if (!currentSession || !newTopic.name.trim() || !newTopic.subject.trim()) return;

    const topic: StudyTopic = {
      id: Date.now().toString(),
      name: newTopic.name,
      subject: newTopic.subject,
      color: topicColors[currentSession.topics.length % topicColors.length],
      timeSpent: 0,
      questionsAnswered: 0,
      correctAnswers: 0
    };

    const updatedSession = {
      ...currentSession,
      topics: [...currentSession.topics, topic]
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
    setNewTopic({ name: '', subject: '' });
    setShowAddTopicForm(false);
  };

  const deleteTopic = (topicId: string) => {
    if (!currentSession) return;

    const updatedSession = {
      ...currentSession,
      topics: currentSession.topics.filter(topic => topic.id !== topicId)
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
  };

  const startSession = () => {
    if (!currentSession || currentSession.topics.length === 0) return;
    setIsActive(true);
    setTimeElapsed(0);
    setTopicTimeElapsed(0);
  };

  const pauseSession = () => {
    setIsActive(false);
  };

  const switchToNextTopic = () => {
    if (!currentSession) return;

    const nextIndex = (currentSession.currentTopicIndex + 1) % currentSession.topics.length;
    const updatedSession = {
      ...currentSession,
      currentTopicIndex: nextIndex
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
    setTopicTimeElapsed(0);
  };

  const shuffleTopics = () => {
    if (!currentSession) return;

    const shuffledTopics = [...currentSession.topics].sort(() => Math.random() - 0.5);
    const updatedSession = {
      ...currentSession,
      topics: shuffledTopics,
      currentTopicIndex: 0
    };

    setCurrentSession(updatedSession);
    setSessions(sessions.map(s => s.id === updatedSession.id ? updatedSession : s));
  };


  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getCurrentTopic = () => {
    if (!currentSession || currentSession.topics.length === 0) return null;
    return currentSession.topics[currentSession.currentTopicIndex];
  };

  const currentTopic = getCurrentTopic();
  const sessionProgress = currentSession ? (timeElapsed / (currentSession.sessionDuration * 60)) * 100 : 0;
  const topicProgress = currentSession ? (topicTimeElapsed / (currentSession.topicSwitchInterval * 60)) * 100 : 0;

  return (
    <div className="min-h-screen bg-[var(--light-grey)]">
      <Header title="Interleaving" />
      
      <div className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex items-center mb-6">
          <BackButton />
          <div className="flex items-center">
            <Zap className="w-6 h-6 text-[var(--primary-color)] mr-2" />
            <h1 className="text-2xl font-bold text-[var(--primary-color)]">Interleaving</h1>
          </div>
        </div>

        {!currentSession ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create New Session */}
            <div className="lg:col-span-2">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-8 text-center">
                <Zap className="w-16 h-16 text-[var(--primary-color)] mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-[var(--primary-color)] mb-2">
                  Start Interleaving Practice
                </h2>
                <p className="text-[var(--secondary-color)] mb-6">
                  Mix different topics in a single study session to improve learning and retention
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
                          {session.name}
                        </div>
                        <div className="text-xs text-[var(--secondary-color)] mt-1">
                          {session.topics.length} topics • {session.sessionDuration} min
                          {session.completedAt && ' • Completed'}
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
                    <span>Add multiple topics to study</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Switch between topics at regular intervals</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Improves discrimination and retention</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>More effective than blocked practice</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Session Area */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-xl font-semibold text-[var(--primary-color)]">
                      {currentSession.name}
                    </h2>
                    <p className="text-[var(--secondary-color)]">
                      {currentSession.sessionDuration} min session • Switch every {currentSession.topicSwitchInterval} min
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {!isActive ? (
                      <button
                        onClick={startSession}
                        disabled={currentSession.topics.length === 0}
                        className="flex items-center bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Start
                      </button>
                    ) : (
                      <button
                        onClick={pauseSession}
                        className="flex items-center bg-orange-500 text-white px-4 py-2 rounded-lg hover:bg-orange-600 transition-colors"
                      >
                        <Pause className="w-4 h-4 mr-1" />
                        Pause
                      </button>
                    )}
                    <button
                      onClick={shuffleTopics}
                      disabled={currentSession.topics.length === 0}
                      className="flex items-center bg-purple-500 text-white px-4 py-2 rounded-lg hover:bg-purple-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Shuffle className="w-4 h-4 mr-1" />
                      Shuffle
                    </button>
                    <button
                      onClick={() => setShowAddTopicForm(true)}
                      className="bg-[var(--glide-blue)] text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition-colors"
                    >
                      Add Topic
                    </button>
                    <button
                      onClick={() => setCurrentSession(null)}
                      className="bg-[var(--muted)]0 text-white px-4 py-2 rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </div>

                {/* Session Progress */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-[var(--primary-color)]">Session Progress</span>
                    <span className="text-sm text-[var(--secondary-color)]">
                      {formatTime(timeElapsed)} / {formatTime(currentSession.sessionDuration * 60)}
                    </span>
                  </div>
                  <div className="w-full bg-[var(--muted)] rounded-full h-2">
                    <div
                      className="bg-[var(--glide-blue)] h-2 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(sessionProgress, 100)}%` }}
                    />
                  </div>
                </div>

                {/* Current Topic */}
                {currentTopic ? (
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center">
                        <div
                          className="w-4 h-4 rounded-full mr-3"
                          style={{ backgroundColor: currentTopic.color }}
                        />
                        <div>
                          <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                            Current Topic: {currentTopic.name}
                          </h3>
                          <p className="text-[var(--secondary-color)]">
                            Subject: {currentTopic.subject}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={switchToNextTopic}
                        className="bg-blue-500 text-white px-3 py-2 rounded-lg hover:bg-blue-600 transition-colors text-sm"
                      >
                        Next Topic
                      </button>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-blue-800">Topic Time</span>
                        <span className="text-sm text-blue-700">
                          {formatTime(topicTimeElapsed)} / {formatTime(currentSession.topicSwitchInterval * 60)}
                        </span>
                      </div>
                      <div className="w-full bg-blue-200 rounded-full h-2">
                        <div
                          className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(topicProgress, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <BookOpen className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-3" />
                    <p className="text-[var(--secondary-color)]">
                      No topics added yet. Add your first topic to get started.
                    </p>
                  </div>
                )}

                {/* Study Area */}
                <div className="bg-[var(--muted)] border border-[var(--border)] rounded-lg p-6 min-h-48">
                  {currentTopic ? (
                    <div className="text-center">
                      <div
                        className="inline-block px-4 py-2 rounded-lg text-white font-semibold mb-4"
                        style={{ backgroundColor: currentTopic.color }}
                      >
                        {currentTopic.name}
                      </div>
                      <p className="text-[var(--secondary-color)] mb-6">
                        Focus on studying {currentTopic.subject} for the next {formatTime((currentSession.topicSwitchInterval * 60) - topicTimeElapsed)}.
                      </p>
                      <div className="space-y-3">
                        <p className="text-sm text-[var(--secondary-color)]">
                          • Review your notes and materials for this topic
                        </p>
                        <p className="text-sm text-[var(--secondary-color)]">
                          • Practice problems or exercises
                        </p>
                        <p className="text-sm text-[var(--secondary-color)]">
                          • Test your understanding with self-questions
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-[var(--secondary-color)]">
                      Add topics to begin your interleaving session
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Topics List */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Topics ({currentSession.topics.length})
                </h3>
                {currentSession.topics.length === 0 ? (
                  <p className="text-[var(--secondary-color)] text-sm">No topics added</p>
                ) : (
                  <div className="space-y-3">
                    {currentSession.topics.map((topic, index) => (
                      <div
                        key={topic.id}
                        className={`p-3 rounded-lg border ${
                          index === currentSession.currentTopicIndex
                            ? 'bg-blue-50 border-blue-200'
                            : 'bg-[var(--muted)] border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center">
                            <div
                              className="w-3 h-3 rounded-full mr-2"
                              style={{ backgroundColor: topic.color }}
                            />
                            <div>
                              <div className={`text-sm font-medium ${
                                index === currentSession.currentTopicIndex
                                  ? 'text-blue-700'
                                  : 'text-[var(--primary-color)]'
                              }`}>
                                {topic.name}
                              </div>
                              <div className="text-xs text-[var(--secondary-color)]">
                                {topic.subject}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => deleteTopic(topic.id)}
                            className="text-red-500 hover:text-red-700 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Session Stats */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
                  Session Stats
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Duration:</span>
                    <span className="font-medium">{currentSession.sessionDuration} min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Switch Interval:</span>
                    <span className="font-medium">{currentSession.topicSwitchInterval} min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Topics:</span>
                    <span className="font-medium">{currentSession.topics.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--secondary-color)]">Status:</span>
                    <span className="font-medium">
                      {currentSession.completedAt ? 'Completed' : isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Tips */}
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4 flex items-center">
                  <Lightbulb className="w-5 h-5 mr-2" />
                  Tips
                </h3>
                <div className="space-y-3 text-sm text-[var(--secondary-color)]">
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Mix similar topics for better discrimination</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Keep switch intervals short (10-20 min)</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Focus fully on each topic during its time</span>
                  </div>
                  <div className="flex items-start">
                    <CheckCircle className="w-4 h-4 mr-2 mt-0.5 text-green-500 flex-shrink-0" />
                    <span>Use random order for maximum benefit</span>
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
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Create New Interleaving Session
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Session Name
                </label>
                <input
                  type="text"
                  value={newSession.name}
                  onChange={(e) => setNewSession({ ...newSession, name: e.target.value })}
                  placeholder="e.g., Math & Science Review"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Session Duration (minutes)
                </label>
                <input
                  type="number"
                  value={newSession.sessionDuration}
                  onChange={(e) => setNewSession({ ...newSession, sessionDuration: parseInt(e.target.value) || 60 })}
                  min="15"
                  max="180"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Topic Switch Interval (minutes)
                </label>
                <input
                  type="number"
                  value={newSession.topicSwitchInterval}
                  onChange={(e) => setNewSession({ ...newSession, topicSwitchInterval: parseInt(e.target.value) || 15 })}
                  min="5"
                  max="30"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={createNewSession}
                  disabled={!newSession.name.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Create Session
                </button>
                <button
                  onClick={() => {
                    setShowNewSessionForm(false);
                    setNewSession({ name: '', sessionDuration: 60, topicSwitchInterval: 15 });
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

      {/* Add Topic Modal */}
      {showAddTopicForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold text-[var(--primary-color)] mb-4">
              Add New Topic
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Topic Name
                </label>
                <input
                  type="text"
                  value={newTopic.name}
                  onChange={(e) => setNewTopic({ ...newTopic, name: e.target.value })}
                  placeholder="e.g., Quadratic Equations"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--primary-color)] mb-2">
                  Subject
                </label>
                <input
                  type="text"
                  value={newTopic.subject}
                  onChange={(e) => setNewTopic({ ...newTopic, subject: e.target.value })}
                  placeholder="e.g., Algebra, Biology, History"
                  className="w-full p-3 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--glide-blue)] focus:border-transparent"
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={addTopic}
                  disabled={!newTopic.name.trim() || !newTopic.subject.trim()}
                  className="flex-1 bg-[var(--glide-blue)] text-white py-3 rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Add Topic
                </button>
                <button
                  onClick={() => {
                    setShowAddTopicForm(false);
                    setNewTopic({ name: '', subject: '' });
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
