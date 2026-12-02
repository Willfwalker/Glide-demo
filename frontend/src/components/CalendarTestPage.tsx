'use client';

import React, { useState } from 'react';
import Calendar from './Calendar';

export default function CalendarTestPage() {
  const [testScenario, setTestScenario] = useState<'no-events' | 'timed-only' | 'allday-only' | 'mixed'>('no-events');

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Calendar All-Day Section Test</h1>
      
      {/* Test Scenario Controls */}
      <div className="mb-6 p-4 bg-[var(--muted)] rounded-lg">
        <h2 className="text-lg font-semibold mb-3">Test Scenarios</h2>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setTestScenario('no-events')}
            className={`px-4 py-2 rounded ${
              testScenario === 'no-events' 
                ? 'bg-blue-600 text-white' 
                : 'bg-[var(--card)] text-[var(--text-primary)] border'
            }`}
          >
            No Events
          </button>
          <button
            onClick={() => setTestScenario('timed-only')}
            className={`px-4 py-2 rounded ${
              testScenario === 'timed-only' 
                ? 'bg-blue-600 text-white' 
                : 'bg-[var(--card)] text-[var(--text-primary)] border'
            }`}
          >
            Timed Events Only
          </button>
          <button
            onClick={() => setTestScenario('allday-only')}
            className={`px-4 py-2 rounded ${
              testScenario === 'allday-only' 
                ? 'bg-blue-600 text-white' 
                : 'bg-[var(--card)] text-[var(--text-primary)] border'
            }`}
          >
            All-Day Events Only
          </button>
          <button
            onClick={() => setTestScenario('mixed')}
            className={`px-4 py-2 rounded ${
              testScenario === 'mixed' 
                ? 'bg-blue-600 text-white' 
                : 'bg-[var(--card)] text-[var(--text-primary)] border'
            }`}
          >
            Mixed Events
          </button>
        </div>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Current scenario: <strong>{testScenario.replace('-', ' ').toUpperCase()}</strong>
        </p>
      </div>

      {/* Instructions */}
      <div className="mb-6 p-4 bg-blue-50 rounded-lg">
        <h3 className="font-semibold text-blue-900 mb-2">Testing Instructions:</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Switch to Week View or Day View to test all-day section behavior</li>
          <li>• <strong>No Events:</strong> All-day section should be completely hidden</li>
          <li>• <strong>Timed Events Only:</strong> All-day section should be hidden</li>
          <li>• <strong>All-Day Events Only:</strong> All-day section should be visible with events</li>
          <li>• <strong>Mixed Events:</strong> All-day section should be visible with only all-day events</li>
        </ul>
      </div>

      {/* Calendar Component */}
      <div className="border rounded-lg overflow-hidden">
        <Calendar />
      </div>
    </div>
  );
}
