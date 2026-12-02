'use client';

import React from 'react';
import { MathEditor } from './MathEditor';
import { PhotoBlock } from './PhotoBlock';
import { BookOpen, Calculator, FileText, Lightbulb, Target, CheckSquare, Image as ImageIcon, GripVertical, Trash2, MoreVertical } from 'lucide-react';

export interface MathBlock {
  id: string;
  type: 'definition' | 'equation' | 'text' | 'concept' | 'example' | 'proof' | 'photo';
  title: string;
  content: string;
  order: number;
  // Photo-specific properties
  imageUrl?: string;
  previewUrl?: string;
  directUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
}

export interface BlockTypeConfig {
  type: MathBlock['type'];
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  placeholder: string;
  editorType: 'text' | 'math' | 'mixed' | 'photo';
  defaultTitle: string;
}

export const blockTypes: BlockTypeConfig[] = [
  {
    type: 'definition',
    name: 'Definition',
    description: 'Mathematical definitions and terminology',
    icon: <BookOpen className="w-4 h-4" />,
    color: '#3b82f6',
    placeholder: 'Define the mathematical term or concept...',
    editorType: 'mixed',
    defaultTitle: 'Definition'
  },
  {
    type: 'equation',
    name: 'Equation',
    description: 'Mathematical formulas and equations',
    icon: <Calculator className="w-4 h-4" />,
    color: '#10b981',
    placeholder: 'Enter mathematical equations using LaTeX syntax...',
    editorType: 'math',
    defaultTitle: 'Equation'
  },
  {
    type: 'text',
    name: 'Text',
    description: 'Explanatory text and descriptions',
    icon: <FileText className="w-4 h-4" />,
    color: '#6b7280',
    placeholder: 'Enter explanatory text...',
    editorType: 'text',
    defaultTitle: 'Notes'
  },
  {
    type: 'concept',
    name: 'Concept',
    description: 'Key mathematical concepts and principles',
    icon: <Lightbulb className="w-4 h-4" />,
    color: '#f59e0b',
    placeholder: 'Explain the key concept or principle...',
    editorType: 'mixed',
    defaultTitle: 'Key Concept'
  },
  {
    type: 'example',
    name: 'Example',
    description: 'Worked examples and sample problems',
    icon: <Target className="w-4 h-4" />,
    color: '#8b5cf6',
    placeholder: 'Show a worked example or sample problem...',
    editorType: 'mixed',
    defaultTitle: 'Example'
  },
  {
    type: 'proof',
    name: 'Proof',
    description: 'Mathematical proofs and derivations',
    icon: <CheckSquare className="w-4 h-4" />,
    color: '#ef4444',
    placeholder: 'Provide the mathematical proof or derivation...',
    editorType: 'mixed',
    defaultTitle: 'Proof'
  },
  {
    type: 'photo',
    name: 'Photo/File',
    description: 'Add images, diagrams, or files to your notes',
    icon: <ImageIcon className="w-4 h-4" />,
    color: '#06b6d4',
    placeholder: 'Upload an image or file and add a description...',
    editorType: 'photo',
    defaultTitle: 'Photo/File'
  }
];

interface MathBlockComponentProps {
  block: MathBlock;
  onUpdate: (id: string, updates: Partial<MathBlock>) => void;
  onDelete: (id: string) => void;
  onChangeType: (id: string, newType: MathBlock['type']) => void;
  dragHandleProps?: any;
  isDragging?: boolean;
}

export function MathBlockComponent({
  block,
  onUpdate,
  onDelete,
  onChangeType,
  dragHandleProps,
  isDragging = false
}: MathBlockComponentProps) {
  const blockConfig = blockTypes.find(bt => bt.type === block.type)!;
  const [showTypeMenu, setShowTypeMenu] = React.useState(false);
  const [isEditing, setIsEditing] = React.useState(false);

  // Close type menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = () => {
      if (showTypeMenu) {
        setShowTypeMenu(false);
      }
    };

    if (showTypeMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showTypeMenu]);

  const handleTitleChange = (newTitle: string) => {
    onUpdate(block.id, { title: newTitle });
  };

  const handleContentChange = (newContent: string) => {
    onUpdate(block.id, { content: newContent });
  };

  const handleTypeChange = (newType: MathBlock['type']) => {
    onChangeType(block.id, newType);
    setShowTypeMenu(false);
  };

  return (
    <div 
      className={`bg-[var(--card)] border rounded-lg shadow-sm transition-all ${
        isDragging ? 'opacity-50 rotate-2 scale-105' : ''
      }`}
    >
      {/* Block Header */}
      <div className="flex items-center justify-between p-4 border-b bg-[var(--muted)] rounded-t-lg">
        <div className="flex items-center gap-3">
          {/* Drag Handle */}
          <div 
            {...dragHandleProps}
            className="cursor-grab active:cursor-grabbing text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
          >
            <GripVertical className="w-4 h-4" />
          </div>

          {/* Block Type Icon */}
          <div 
            className="p-2 rounded-lg"
            style={{ backgroundColor: blockConfig.color + '20', color: blockConfig.color }}
          >
            {blockConfig.icon}
          </div>

          {/* Block Title */}
          {isEditing ? (
            <input
              type="text"
              value={block.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              onBlur={() => setIsEditing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setIsEditing(false);
                if (e.key === 'Escape') {
                  setIsEditing(false);
                  handleTitleChange(blockConfig.defaultTitle);
                }
              }}
              className="font-medium text-[var(--text-primary)] bg-transparent border-b border-[var(--border)] focus:border-blue-500 outline-none"
              autoFocus
            />
          ) : (
            <h3 
              className="font-medium text-[var(--text-primary)] cursor-pointer hover:text-blue-600"
              onClick={() => setIsEditing(true)}
            >
              {block.title}
            </h3>
          )}

          <span className="text-xs text-[var(--text-secondary)] bg-[var(--muted)] px-2 py-1 rounded">
            {blockConfig.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Type Change Menu */}
          <div className="relative">
            <button
              onClick={() => setShowTypeMenu(!showTypeMenu)}
              className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-secondary)] rounded"
              title="Change block type"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showTypeMenu && (
              <div className="absolute right-0 top-8 bg-[var(--card)] border rounded-lg shadow-lg z-10 min-w-48">
                <div className="p-2">
                  <div className="text-xs text-[var(--text-secondary)] mb-2">Change to:</div>
                  {blockTypes.map((type) => (
                    <button
                      key={type.type}
                      onClick={() => handleTypeChange(type.type)}
                      className={`w-full flex items-center gap-2 p-2 text-left rounded hover:bg-[var(--muted)] ${
                        type.type === block.type ? 'bg-blue-50 text-blue-700' : ''
                      }`}
                    >
                      <div style={{ color: type.color }}>
                        {type.icon}
                      </div>
                      <div>
                        <div className="text-sm font-medium">{type.name}</div>
                        <div className="text-xs text-[var(--text-secondary)]">{type.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Delete Button */}
          <button
            onClick={() => onDelete(block.id)}
            className="p-1 text-[var(--text-secondary)] hover:text-red-600 rounded"
            title="Delete block"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Block Content */}
      <div className="p-4">
        {blockConfig.editorType === 'photo' ? (
          <PhotoBlock
            block={block}
            onUpdate={onUpdate}
            placeholder={blockConfig.placeholder}
          />
        ) : (
          /* Note: Math blocks support 'text', 'math', and 'mixed' editor types with LaTeX capabilities */
          <MathEditor
            value={block.content}
            onChange={handleContentChange}
            placeholder={blockConfig.placeholder}
            type={blockConfig.editorType}
            rows={blockConfig.editorType === 'math' ? 6 : 4}
            showPreview={blockConfig.editorType === 'math' || blockConfig.editorType === 'mixed'}
          />
        )}
      </div>
    </div>
  );
}

interface AddBlockButtonProps {
  onAddBlock: (type: MathBlock['type']) => void;
}

export function AddBlockButton({ onAddBlock }: AddBlockButtonProps) {
  const [showMenu, setShowMenu] = React.useState(false);

  // Close menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = () => {
      if (showMenu) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showMenu]);

  return (
    <div className="relative">
      <button
        onClick={() => setShowMenu(!showMenu)}
        className="w-full p-4 border-2 border-dashed border-[var(--border)] rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors text-[var(--text-secondary)] hover:text-blue-600"
      >
        <div className="flex items-center justify-center gap-2">
          <span className="text-2xl">+</span>
          <span className="font-medium">Add Block</span>
        </div>
      </button>

      {showMenu && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-[var(--card)] border rounded-lg shadow-lg z-10">
          <div className="p-3">
            <div className="text-sm font-medium text-[var(--text-primary)] mb-3">Choose block type:</div>
            <div className="grid grid-cols-1 gap-2">
              {blockTypes.map((type) => (
                <button
                  key={type.type}
                  onClick={() => {
                    onAddBlock(type.type);
                    setShowMenu(false);
                  }}
                  className="flex items-center gap-3 p-3 text-left rounded-lg hover:bg-[var(--muted)] transition-colors"
                >
                  <div 
                    className="p-2 rounded-lg"
                    style={{ backgroundColor: type.color + '20', color: type.color }}
                  >
                    {type.icon}
                  </div>
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">{type.name}</div>
                    <div className="text-sm text-[var(--text-secondary)]">{type.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
