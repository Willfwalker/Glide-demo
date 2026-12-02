'use client';

import React, { useState } from 'react';
import { NamePromptModal } from './NamePromptModal';
import { getUserName, storeUserName } from '../services/userNameService';
import { Button } from './ui/button';
import { FileText, BookOpen, Clock, List } from 'lucide-react';

/**
 * Example component showing how to integrate user name functionality
 * with document creation workflows
 */
export function DocumentCreationExample() {
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingDocumentType, setPendingDocumentType] = useState<string | null>(null);

  const ensureUserNameAndCreateDocument = async (documentType: string) => {
    setLoading(true);
    setPendingDocumentType(documentType);

    try {
      // First, try to get the user's name from Firebase
      const userName = await getUserName();
      
      if (userName) {
        // User has a name, proceed with document creation
        await createDocument(documentType, userName);
      } else {
        // No name found, show the prompt modal
        setShowNamePrompt(true);
      }
    } catch (error) {
      console.error('Error checking user name:', error);
      // On error, still show the prompt modal as fallback
      setShowNamePrompt(true);
    } finally {
      setLoading(false);
    }
  };

  const handleNameSave = async (name: string) => {
    try {
      // Store the name in Firebase
      await storeUserName(name);
      
      // Now create the document with the provided name
      if (pendingDocumentType) {
        await createDocument(pendingDocumentType, name);
      }
      
      // Reset state
      setPendingDocumentType(null);
    } catch (error) {
      console.error('Error saving name:', error);
      throw error; // Re-throw to let the modal handle the error
    }
  };

  const handleNamePromptClose = () => {
    setShowNamePrompt(false);
    setPendingDocumentType(null);
  };

  const createDocument = async (documentType: string, userName: string) => {
    // Simulate document creation API call
    
    // In a real implementation, this would call the appropriate API endpoint
    // For example:
    // - Study Notes: POST /api/google/create-study-notes
    // - Math Notes: POST /api/google/create-math-notes  
    // - Lecture Notes: POST /api/google/create-lecture-notes
    // - Outline: POST /api/google/create-outline
    // - Timeline: POST /api/google/create-timeline
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    alert(`${documentType} document created successfully for ${userName}!`);
  };

  const documentTypes = [
    {
      type: 'Study Notes',
      icon: BookOpen,
      description: 'Create comprehensive study notes with your name in the header',
      color: 'bg-blue-500'
    },
    {
      type: 'Math Notes',
      icon: FileText,
      description: 'Create math notes with LaTeX support and personalized headers',
      color: 'bg-green-500'
    },
    {
      type: 'Lecture Notes',
      icon: List,
      description: 'Generate AI-powered lecture notes with your name',
      color: 'bg-purple-500'
    },
    {
      type: 'Timeline',
      icon: Clock,
      description: 'Create project timelines with personalized formatting',
      color: 'bg-orange-500'
    }
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Document Creation with User Name Integration</h1>
      
      <div className="mb-6 bg-blue-50 p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-2">How it works:</h2>
        <ol className="list-decimal list-inside space-y-1 text-sm">
          <li>Click any document creation button below</li>
          <li>The system checks if your name is stored in Firebase</li>
          <li>If found, the document is created immediately with your name in the header</li>
          <li>If not found, a modal prompts you to enter your name</li>
          <li>Your name is saved for future use and the document is created</li>
        </ol>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {documentTypes.map((doc) => {
          const IconComponent = doc.icon;
          return (
            <div key={doc.type} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center mb-3">
                <div className={`${doc.color} p-2 rounded-lg mr-3`}>
                  <IconComponent className="w-5 h-5 text-white" />
                </div>
                <h3 className="text-lg font-semibold">{doc.type}</h3>
              </div>
              
              <p className="text-[var(--text-secondary)] text-sm mb-4">{doc.description}</p>
              
              <Button
                onClick={() => ensureUserNameAndCreateDocument(doc.type)}
                disabled={loading}
                className="w-full"
              >
                {loading && pendingDocumentType === doc.type ? 'Creating...' : `Create ${doc.type}`}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Example of what the document headers will look like */}
      <div className="mt-8 bg-[var(--muted)] p-4 rounded-lg">
        <h2 className="text-lg font-semibold mb-3">Example Document Headers</h2>
        <div className="space-y-4">
          <div className="bg-[var(--card)] p-3 rounded border">
            <div className="font-bold text-sm">John Doe</div>
            <div className="text-center font-bold text-lg">Biology 101 - Cell Structure Notes</div>
            <div className="text-sm text-[var(--text-secondary)]">March 15, 2024</div>
          </div>
          
          <div className="bg-[var(--card)] p-3 rounded border">
            <div className="font-bold text-sm">Jane Smith</div>
            <div className="text-center font-bold text-lg">Calculus II - Integration Techniques</div>
            <div className="text-sm text-[var(--text-secondary)]">March 15, 2024</div>
          </div>
        </div>
      </div>

      {/* Name Prompt Modal */}
      <NamePromptModal
        open={showNamePrompt}
        onOpenChange={(open) => {
          if (!open) {
            handleNamePromptClose();
          }
        }}
        onSave={handleNameSave}
        title="Enter Your Name"
        description={`We need your name to personalize your ${pendingDocumentType || 'document'}. This will be added to the document header and saved for future use.`}
      />
    </div>
  );
}
