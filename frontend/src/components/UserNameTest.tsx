'use client';

import React, { useState } from 'react';
import { NamePromptModal } from './NamePromptModal';
import { getUserName, storeUserName, getUserNameWithPrompt } from '../services/userNameService';
import { Button } from './ui/button';

/**
 * Test component for user name functionality
 * This component demonstrates and tests the complete user name workflow
 */
export function UserNameTest() {
  const [userName, setUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [testResults, setTestResults] = useState<string[]>([]);

  const addTestResult = (result: string) => {
    setTestResults(prev => [...prev, `${new Date().toLocaleTimeString()}: ${result}`]);
  };

  const testGetUserName = async () => {
    setLoading(true);
    try {
      const name = await getUserName();
      setUserName(name);
      addTestResult(`Get user name: ${name || 'No name found'}`);
    } catch (error) {
      addTestResult(`Get user name error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const testStoreUserName = async () => {
    const testName = 'Test User ' + Math.random().toString(36).substr(2, 5);
    setLoading(true);
    try {
      await storeUserName(testName);
      setUserName(testName);
      addTestResult(`Store user name success: ${testName}`);
    } catch (error) {
      addTestResult(`Store user name error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const testNamePromptModal = () => {
    setShowModal(true);
    addTestResult('Name prompt modal opened');
  };

  const handleModalSave = async (name: string) => {
    try {
      await storeUserName(name);
      setUserName(name);
      addTestResult(`Modal save success: ${name}`);
    } catch (error) {
      addTestResult(`Modal save error: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  };

  const testCompleteWorkflow = async () => {
    setLoading(true);
    addTestResult('Starting complete workflow test...');
    
    try {
      // First, clear any existing name by setting it to empty
      await storeUserName('');
      addTestResult('Cleared existing name');
      
      // Test getUserNameWithPrompt - should trigger modal
      const showNamePrompt = ({ onSave }: { onSave: (name: string) => void; onCancel: () => void }) => {
        setShowModal(true);
        // Simulate user entering name after 2 seconds
        setTimeout(() => {
          const testName = 'Workflow Test User';
          onSave(testName);
          setShowModal(false);
          addTestResult(`Workflow test completed with name: ${testName}`);
        }, 2000);
      };
      
      const result = await getUserNameWithPrompt(showNamePrompt);
      setUserName(result);
      addTestResult(`Complete workflow result: ${result}`);
    } catch (error) {
      addTestResult(`Complete workflow error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const clearTestResults = () => {
    setTestResults([]);
  };

  const simulateDocumentCreation = async () => {
    setLoading(true);
    addTestResult('Simulating document creation...');
    
    try {
      // This simulates what happens when a document is created
      const name = await getUserName();
      if (name) {
        addTestResult(`Document would be created with user name: ${name}`);
      } else {
        addTestResult('Document creation would trigger name prompt modal');
        setShowModal(true);
      }
    } catch (error) {
      addTestResult(`Document creation simulation error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">User Name Functionality Test</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Current State */}
        <div className="bg-[var(--muted)] p-4 rounded-lg">
          <h2 className="text-lg font-semibold mb-3">Current State</h2>
          <p className="mb-2">
            <strong>User Name:</strong> {userName || 'Not set'}
          </p>
          <p className="mb-2">
            <strong>Loading:</strong> {loading ? 'Yes' : 'No'}
          </p>
          <p>
            <strong>Modal Open:</strong> {showModal ? 'Yes' : 'No'}
          </p>
        </div>

        {/* Test Actions */}
        <div className="bg-[var(--muted)] p-4 rounded-lg">
          <h2 className="text-lg font-semibold mb-3">Test Actions</h2>
          <div className="space-y-2">
            <Button 
              onClick={testGetUserName} 
              disabled={loading}
              className="w-full"
            >
              Test Get User Name
            </Button>
            <Button 
              onClick={testStoreUserName} 
              disabled={loading}
              className="w-full"
            >
              Test Store User Name
            </Button>
            <Button 
              onClick={testNamePromptModal} 
              disabled={loading}
              className="w-full"
            >
              Test Name Prompt Modal
            </Button>
            <Button 
              onClick={simulateDocumentCreation} 
              disabled={loading}
              className="w-full"
            >
              Simulate Document Creation
            </Button>
            <Button 
              onClick={testCompleteWorkflow} 
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700"
            >
              Test Complete Workflow
            </Button>
          </div>
        </div>
      </div>

      {/* Test Results */}
      <div className="mt-6">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-lg font-semibold">Test Results</h2>
          <Button 
            onClick={clearTestResults}
            variant="outline"
            size="sm"
          >
            Clear Results
          </Button>
        </div>
        <div className="bg-gray-900 text-green-400 p-4 rounded-lg font-mono text-sm max-h-60 overflow-y-auto">
          {testResults.length === 0 ? (
            <p className="text-[var(--text-secondary)]">No test results yet...</p>
          ) : (
            testResults.map((result, index) => (
              <div key={index} className="mb-1">
                {result}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Instructions */}
      <div className="mt-6 bg-blue-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-3">Testing Instructions</h2>
        <ol className="list-decimal list-inside space-y-2 text-sm">
          <li><strong>Test Get User Name:</strong> Retrieves the current user name from Firebase</li>
          <li><strong>Test Store User Name:</strong> Stores a random test name in Firebase</li>
          <li><strong>Test Name Prompt Modal:</strong> Opens the name prompt modal manually</li>
          <li><strong>Simulate Document Creation:</strong> Simulates what happens when creating a document</li>
          <li><strong>Test Complete Workflow:</strong> Tests the full workflow including fallback to modal</li>
        </ol>
      </div>

      {/* Name Prompt Modal */}
      <NamePromptModal
        open={showModal}
        onOpenChange={setShowModal}
        onSave={handleModalSave}
        title="Enter Your Name"
        description="This is a test of the name prompt modal. Enter your name to continue."
      />
    </div>
  );
}
