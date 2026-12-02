'use client';

import React, { useRef, useEffect } from 'react';
import { MathEditor } from './MathEditor';
import { BookOpen, FileText, Lightbulb, Target, Key, FileCheck, GripVertical, Trash2, ChevronDown, Plus } from 'lucide-react';

export interface GuidedNoteBlock {
  id: string;
  type: 'definition' | 'text' | 'concept' | 'example' | 'keypoints' | 'summary';
  title: string;
  content: string;
  order: number;
}

export interface BlockTypeConfig {
  type: GuidedNoteBlock['type'];
  name: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  borderColor: string;
  bgTint: string;
  placeholder: string;
  editorType: 'text' | 'math' | 'mixed';
  defaultTitle: string;
}

export const guidedNoteBlockTypes: BlockTypeConfig[] = [
  {
    type: 'definition',
    name: 'Definition',
    description: 'Terms & definitions',
    icon: <BookOpen className="w-4 h-4" />,
    color: '#0d9488',
    borderColor: '#0d9488',
    bgTint: 'rgba(13, 148, 136, 0.04)',
    placeholder: 'Define important terms and concepts...',
    editorType: 'text',
    defaultTitle: 'Definition'
  },
  {
    type: 'text',
    name: 'Text',
    description: 'General notes',
    icon: <FileText className="w-4 h-4" />,
    color: '#78716c',
    borderColor: '#a8a29e',
    bgTint: 'rgba(120, 113, 108, 0.03)',
    placeholder: 'Enter your notes and explanations...',
    editorType: 'text',
    defaultTitle: 'Notes'
  },
  {
    type: 'concept',
    name: 'Concept',
    description: 'Key ideas',
    icon: <Lightbulb className="w-4 h-4" />,
    color: '#d97706',
    borderColor: '#d97706',
    bgTint: 'rgba(217, 119, 6, 0.04)',
    placeholder: 'Explain key concepts and main ideas...',
    editorType: 'text',
    defaultTitle: 'Key Concept'
  },
  {
    type: 'example',
    name: 'Example',
    description: 'Examples & cases',
    icon: <Target className="w-4 h-4" />,
    color: '#7c3aed',
    borderColor: '#7c3aed',
    bgTint: 'rgba(124, 58, 237, 0.04)',
    placeholder: 'Provide examples and case studies...',
    editorType: 'text',
    defaultTitle: 'Example'
  },
  {
    type: 'keypoints',
    name: 'Key Points',
    description: 'Important highlights',
    icon: <Key className="w-4 h-4" />,
    color: '#059669',
    borderColor: '#059669',
    bgTint: 'rgba(5, 150, 105, 0.04)',
    placeholder: 'List key points and important highlights...',
    editorType: 'text',
    defaultTitle: 'Key Points'
  },
  {
    type: 'summary',
    name: 'Summary',
    description: 'Wrap-up & conclusions',
    icon: <FileCheck className="w-4 h-4" />,
    color: '#e11d48',
    borderColor: '#e11d48',
    bgTint: 'rgba(225, 29, 72, 0.04)',
    placeholder: 'Summarize main points and conclusions...',
    editorType: 'text',
    defaultTitle: 'Summary'
  }
];

interface GuidedNoteBlockComponentProps {
  block: GuidedNoteBlock;
  onUpdate: (id: string, updates: Partial<GuidedNoteBlock>) => void;
  onDelete: (id: string) => void;
  onChangeType: (id: string, newType: GuidedNoteBlock['type']) => void;
  dragHandleProps?: any;
  isDragging?: boolean;
}

export function GuidedNoteBlockComponent({
  block,
  onUpdate,
  onDelete,
  onChangeType,
  dragHandleProps,
  isDragging = false
}: GuidedNoteBlockComponentProps) {
  const blockConfig = guidedNoteBlockTypes.find(bt => bt.type === block.type)!;
  const [showTypeMenu, setShowTypeMenu] = React.useState(false);
  const [isEditing, setIsEditing] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close type menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowTypeMenu(false);
      }
    };

    if (showTypeMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showTypeMenu]);

  const handleTitleChange = (newTitle: string) => {
    onUpdate(block.id, { title: newTitle });
  };

  const handleContentChange = (newContent: string) => {
    onUpdate(block.id, { content: newContent });
  };

  const handleTypeChange = (newType: GuidedNoteBlock['type']) => {
    onChangeType(block.id, newType);
    setShowTypeMenu(false);
  };

  return (
    <div
      className={`guided-note-block group relative transition-all duration-300 ease-out ${
        isDragging ? 'opacity-40 scale-[1.02] rotate-[1deg]' : ''
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        background: 'var(--card)',
        borderRadius: '12px',
        border: '1px solid var(--border)',
        borderLeft: `4px solid ${blockConfig.borderColor}`,
        boxShadow: isHovered && !isDragging
          ? '0 4px 24px rgba(0,0,0,0.06), 0 1px 4px rgba(0,0,0,0.04)'
          : '0 1px 3px rgba(0,0,0,0.04)',
        transition: 'box-shadow 0.3s ease, transform 0.3s ease',
      }}
    >
      {/* Block Header */}
      <div
        className="flex items-center justify-between px-5 py-3.5"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Drag Handle */}
          <div
            {...dragHandleProps}
            className="flex-shrink-0 cursor-grab active:cursor-grabbing rounded-md p-1 transition-all duration-200"
            style={{
              opacity: isHovered ? 0.6 : 0,
              color: 'var(--text-secondary)',
            }}
          >
            <GripVertical className="w-4 h-4" />
          </div>

          {/* Block Type Icon */}
          <div
            className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded-lg"
            style={{ color: blockConfig.color, backgroundColor: blockConfig.bgTint }}
          >
            {blockConfig.icon}
          </div>

          {/* Block Title - Inline Editable */}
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
              className="text-sm font-semibold bg-transparent outline-none min-w-0 flex-1"
              style={{
                color: 'var(--text-primary)',
                borderBottom: `2px solid ${blockConfig.color}`,
                paddingBottom: '2px',
              }}
              autoFocus
            />
          ) : (
            <h3
              className="text-sm font-semibold cursor-pointer min-w-0 truncate transition-colors duration-200"
              style={{ color: 'var(--text-primary)' }}
              onClick={() => setIsEditing(true)}
              title="Click to edit title"
            >
              {block.title}
            </h3>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0 ml-3">
          {/* Type Selector */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowTypeMenu(!showTypeMenu)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-200"
              style={{
                color: blockConfig.color,
                backgroundColor: showTypeMenu ? blockConfig.bgTint : 'transparent',
                border: '1px solid transparent',
                borderColor: showTypeMenu ? blockConfig.borderColor + '30' : 'transparent',
              }}
              onMouseEnter={(e) => {
                if (!showTypeMenu) {
                  e.currentTarget.style.backgroundColor = blockConfig.bgTint;
                }
              }}
              onMouseLeave={(e) => {
                if (!showTypeMenu) {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }
              }}
            >
              <span>{blockConfig.name}</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showTypeMenu && (
              <div
                className="absolute right-0 top-full mt-2 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-xl z-50 min-w-[220px] overflow-hidden"
                style={{ animation: 'gn-dropdown-in 0.15s ease-out' }}
              >
                <div className="p-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] px-2.5 py-2 opacity-60">
                    Block type
                  </p>
                  {guidedNoteBlockTypes.map((type) => (
                    <button
                      key={type.type}
                      onClick={() => handleTypeChange(type.type)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg transition-all duration-150"
                      style={{
                        backgroundColor: type.type === block.type ? type.bgTint : 'transparent',
                        ...(type.type === block.type ? { outline: `1px solid ${type.borderColor}40` } : {}),
                      }}
                      onMouseEnter={(e) => {
                        if (type.type !== block.type) {
                          e.currentTarget.style.backgroundColor = 'var(--muted)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (type.type !== block.type) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      <div
                        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{ color: type.color, backgroundColor: type.bgTint }}
                      >
                        {type.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">{type.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)] opacity-70">{type.description}</div>
                      </div>
                      {type.type === block.type && (
                        <div className="ml-auto flex-shrink-0" style={{ color: type.color }}>
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Delete Button */}
          <button
            onClick={() => onDelete(block.id)}
            className="p-1.5 rounded-lg transition-all duration-200"
            style={{
              opacity: isHovered ? 0.5 : 0,
              color: 'var(--text-secondary)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.color = '#ef4444';
              e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = isHovered ? '0.5' : '0';
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
            title="Delete block"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Block Content */}
      <div className="px-5 py-4" style={{ backgroundColor: blockConfig.bgTint }}>
        <MathEditor
          value={block.content}
          onChange={handleContentChange}
          placeholder={blockConfig.placeholder}
          type={blockConfig.editorType}
          rows={4}
          showPreview={false}
        />
      </div>
    </div>
  );
}

interface AddGuidedNoteBlockButtonProps {
  onAddBlock: (type: GuidedNoteBlock['type']) => void;
}

export function AddGuidedNoteBlockButton({ onAddBlock }: AddGuidedNoteBlockButtonProps) {
  const [showMenu, setShowMenu] = React.useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };

    if (showMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showMenu]);

  return (
    <div className="relative" ref={menuRef}>
      {/* Add Block Trigger */}
      <button
        onClick={() => setShowMenu(!showMenu)}
        className="w-full group relative overflow-hidden transition-all duration-300"
        style={{
          padding: '18px 24px',
          borderRadius: '12px',
          border: showMenu ? '2px solid var(--glide-blue)' : '2px dashed var(--border)',
          background: showMenu ? 'var(--glide-blue-10, rgba(65, 105, 225, 0.06))' : 'transparent',
          cursor: 'pointer',
        }}
        onMouseEnter={(e) => {
          if (!showMenu) {
            e.currentTarget.style.borderColor = 'var(--glide-blue)';
            e.currentTarget.style.background = 'var(--glide-blue-10, rgba(65, 105, 225, 0.04))';
          }
        }}
        onMouseLeave={(e) => {
          if (!showMenu) {
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.background = 'transparent';
          }
        }}
      >
        <div className="flex items-center justify-center gap-2.5">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center transition-all duration-300"
            style={{
              backgroundColor: showMenu ? 'var(--glide-blue)' : 'var(--muted)',
              color: showMenu ? 'white' : 'var(--text-secondary)',
              transform: showMenu ? 'rotate(45deg)' : 'rotate(0deg)',
            }}
          >
            <Plus className="w-4 h-4" />
          </div>
          <span
            className="text-sm font-medium transition-colors duration-200"
            style={{ color: showMenu ? 'var(--glide-blue)' : 'var(--text-secondary)' }}
          >
            Add a block
          </span>
        </div>
      </button>

      {/* Block Type Grid */}
      {showMenu && (
        <div
          className="mt-3 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-xl overflow-hidden"
          style={{ animation: 'gn-menu-in 0.2s ease-out' }}
        >
          <div className="p-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] px-3 pt-2 pb-2.5 opacity-60">
              Choose block type
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {guidedNoteBlockTypes.map((type, index) => (
                <button
                  key={type.type}
                  onClick={() => {
                    onAddBlock(type.type);
                    setShowMenu(false);
                  }}
                  className="flex items-center gap-3 px-3 py-3 text-left rounded-xl transition-all duration-200"
                  style={{
                    animation: `gn-item-in 0.2s ease-out ${index * 0.03}s both`,
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = type.bgTint;
                    e.currentTarget.style.boxShadow = `inset 0 0 0 1px ${type.borderColor}20`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                    style={{
                      color: type.color,
                      backgroundColor: type.bgTint,
                      border: `1px solid ${type.borderColor}18`,
                    }}
                  >
                    {type.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">{type.name}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] opacity-60 truncate">{type.description}</div>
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
