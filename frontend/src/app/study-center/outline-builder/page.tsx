'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useTypedAuth } from '@/hooks/useTypedAuth';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { getCurrentCoursesData, createOutlineDocument, improveOutline } from '../../../services/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../../components/ui/dialog';
import { Save, Trash2, Sparkles } from 'lucide-react';
import { getCurrentSemesterCourses } from '../../../utils/courseFilters';

interface OutlineItem {
  id: string;
  text: string;
  level: number;
}

interface Course {
  id: number;
  name: string;
  course_code: string;
  term?: string;
}

export default function OutlineBuilder() {
  const { user } = useTypedAuth();
  const [items, setItems] = useState<OutlineItem[]>([]);

  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [showKeyboardHint, setShowKeyboardHint] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Save functionality state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<number | null>(null);
  const [outlineTitle, setOutlineTitle] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);

  // AI enhancement state
  const [showImprovementModal, setShowImprovementModal] = useState(false);
  const [improvements, setImprovements] = useState<any>(null);
  const [improvingOutline, setImprovingOutline] = useState(false);

  useEffect(() => {
    const fetchCourses = async () => {
      if (user?.uid) {
        try {
          setLoadingCourses(true);
          const coursesData = await getCurrentCoursesData();

          // Handle the response structure from getCurrentCoursesData
          let coursesArray = [];
          if (coursesData && Array.isArray((coursesData as any).courses)) {
            coursesArray = (coursesData as any).courses;
          } else if (Array.isArray(coursesData)) {
            coursesArray = coursesData;
          }

          // Filter out invalid courses
          const validCourses = coursesArray.filter((course: any) =>
            course &&
            typeof course === 'object' &&
            course.id !== undefined &&
            course.id !== null &&
            course.name
          );


          // Filter to only current semester courses
          const currentSemesterCourses = getCurrentSemesterCourses(validCourses);

          setCourses(currentSemesterCourses);
        } catch (error) {
          console.error('Error fetching courses:', error);
          setCourses([]);
        } finally {
          setLoadingCourses(false);
        }
      }
    };

    fetchCourses();
  }, [user]);

  const generateId = () => Math.random().toString(36).substr(2, 9);

  // Auto-resize textareas
  const autoResize = (textarea: HTMLTextAreaElement) => {
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  };

  // Update item level
  const updateItemLevel = (itemId: string, level: number) => {
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, level: Math.max(0, Math.min(3, level)) } : item
    ));
  };

  // Create new item
  const createNewItem = (afterItemId: string, level: number) => {
    const afterIndex = items.findIndex(item => item.id === afterItemId);
    const newItem: OutlineItem = {
      id: generateId(),
      text: '',
      level
    };

    const newItems = [...items];
    newItems.splice(afterIndex + 1, 0, newItem);
    setItems(newItems);

    // Focus the new item after a brief delay
    setTimeout(() => {
      const textarea = document.querySelector(`[data-item-id="${newItem.id}"]`) as HTMLTextAreaElement;
      if (textarea) {
        textarea.focus();
      }
    }, 50);
  };

  // Add new item at the end
  const addNewItem = () => {
    const newItem: OutlineItem = {
      id: generateId(),
      text: '',
      level: 0
    };
    setItems(prev => [...prev, newItem]);

    // Focus the new item after a brief delay
    setTimeout(() => {
      const textarea = document.querySelector(`[data-item-id="${newItem.id}"]`) as HTMLTextAreaElement;
      if (textarea) {
        textarea.focus();
      }
    }, 50);
  };

  // Delete item
  const deleteItem = (itemId: string) => {
    if (items.length > 1) {
      setItems(prev => prev.filter(item => item.id !== itemId));
    }
  };

  // Update item text
  const updateItemText = (itemId: string, text: string) => {
    setItems(prev => prev.map(item =>
      item.id === itemId ? { ...item, text } : item
    ));
  };

  // Convert items to outline format for AI and saving
  const convertItemsToOutline = () => {
    const outline = {
      title: '',
      introduction: '',
      thesis: '',
      points: [] as any[],
      conclusion: ''
    };

    let currentPoint: any = null;
    let currentSubpoint: any = null;

    items.forEach(item => {
      if (!item.text.trim()) return;

      switch (item.level) {
        case 0:
          // Main point
          if (currentPoint) {
            outline.points.push(currentPoint);
          }
          currentPoint = {
            id: item.id,
            text: item.text,
            subpoints: []
          };
          currentSubpoint = null;
          break;
        case 1:
          // Subpoint
          if (currentPoint) {
            currentSubpoint = {
              id: item.id,
              text: item.text
            };
            currentPoint.subpoints.push(currentSubpoint);
          }
          break;
        case 2:
        case 3:
          // Sub-subpoint (treat as part of current subpoint or create new one)
          if (currentPoint) {
            if (!currentSubpoint) {
              currentSubpoint = {
                id: item.id,
                text: item.text
              };
              currentPoint.subpoints.push(currentSubpoint);
            } else {
              // Append to current subpoint
              currentSubpoint.text += ` - ${item.text}`;
            }
          }
          break;
      }
    });

    // Add the last point
    if (currentPoint) {
      outline.points.push(currentPoint);
    }

    // Set title from first item if it exists
    if (items.length > 0 && items[0].text.trim()) {
      outline.title = items[0].text;
    }

    return outline;
  };

  // Handle AI enhancement
  const handleImproveWithAI = async () => {
    if (items.length === 0 || !items.some(item => item.text.trim())) {
      alert('Please add some content to your outline before requesting AI improvements');
      return;
    }

    try {
      setImprovingOutline(true);
      const outline = convertItemsToOutline();
      const response = await improveOutline(JSON.stringify(outline));

      if ((response as any)?.success) {
        setImprovements((response as any).improvements);
        setShowImprovementModal(true);
      } else {
        throw new Error('Failed to get improvements');
      }
    } catch (error) {
      console.error('Error improving outline:', error);
      alert('Failed to improve outline. Please try again.');
    } finally {
      setImprovingOutline(false);
    }
  };

  // Apply improved outline
  const applyImprovedOutline = () => {
    if (improvements?.improvedOutline && Array.isArray(improvements.improvedOutline)) {
      // The improved outline already has the correct format from the backend
      setItems(improvements.improvedOutline);
      setShowImprovementModal(false);

      // Auto-resize all textareas after applying
      setTimeout(() => {
        const textareas = document.querySelectorAll('.content');
        textareas.forEach(textarea => autoResize(textarea as HTMLTextAreaElement));
      }, 100);
    }
  };

  // Handle save to Google Drive
  const handleSave = () => {
    if (items.length === 0 || !items.some(item => item.text.trim())) {
      alert('Please add some content to your outline before saving');
      return;
    }
    setShowSaveModal(true);
  };

  // Save outline to Google Drive
  const saveOutline = async () => {
    if (!selectedCourse) {
      alert('Please select a course');
      return;
    }

    if (!outlineTitle.trim()) {
      alert('Please enter an outline title');
      return;
    }

    try {
      setLoading(true);
      const outline = convertItemsToOutline();

      // Override the title with the user-provided title
      outline.title = outlineTitle.trim();


      const outlineData = {
        outline,
        assignmentId: null
      };


      const response = await createOutlineDocument(outlineData, selectedCourse);

      if ((response as any)?.success) {
        alert('Outline saved to Google Drive successfully!');
        setShowSaveModal(false);
        setSelectedCourse(null);
        setOutlineTitle('');
        // Clear the outline after successful save
        setItems([{
          id: generateId(),
          text: '',
          level: 0
        }]);
      } else {
        throw new Error('Failed to save outline');
      }
    } catch (error) {
      console.error('Error saving outline:', error);
      alert(`Failed to save outline: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent, itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    // Tab to indent
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      if (item.level < 3) {
        updateItemLevel(itemId, item.level + 1);
      }
    }

    // Shift+Tab to outdent
    if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault();
      if (item.level > 0) {
        updateItemLevel(itemId, item.level - 1);
      }
    }

    // Enter to create new item
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      createNewItem(itemId, item.level);
    }

    // Ctrl+D to delete item
    if (e.key === 'd' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      deleteItem(itemId);
    }
  };

  // Handle drag start
  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    setDraggedItem(itemId);
    const item = document.querySelector(`[data-item-id="${itemId}"]`)?.closest('.outline-item');
    if (item) {
      item.classList.add('dragging');
    }
  };

  // Handle drag over
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();

    if (!draggedItem) return;

    const items = document.querySelectorAll('.outline-item:not(.dragging)');
    items.forEach(item => item.classList.remove('drop-target'));

    const target = (e.target as Element).closest('.outline-item');
    if (target && !target.classList.contains('dragging')) {
      target.classList.add('drop-target');
    }
  };

  // Handle drag end
  const handleDragEnd = (e: React.DragEvent) => {
    const target = document.querySelector('.drop-target');

    if (target && draggedItem) {
      const targetId = target.querySelector('textarea')?.getAttribute('data-item-id');
      if (targetId) {
        const draggedIndex = items.findIndex(item => item.id === draggedItem);
        const targetIndex = items.findIndex(item => item.id === targetId);

        if (draggedIndex !== -1 && targetIndex !== -1) {
          const newItems = [...items];
          const [draggedItemData] = newItems.splice(draggedIndex, 1);

          const rect = target.getBoundingClientRect();
          const dropY = e.clientY;
          const dropMiddle = rect.top + rect.height / 2;

          if (dropY < dropMiddle) {
            newItems.splice(targetIndex, 0, draggedItemData);
          } else {
            newItems.splice(targetIndex + 1, 0, draggedItemData);
          }

          setItems(newItems);
        }
      }
    }

    // Clean up
    document.querySelectorAll('.outline-item').forEach(item => {
      item.classList.remove('dragging', 'drop-target');
    });

    setDraggedItem(null);
  };

  // Handle focus events for keyboard hints
  const handleFocus = () => {
    setShowKeyboardHint(true);
  };

  const handleBlur = () => {
    setTimeout(() => {
      if (!document.querySelector('textarea:focus')) {
        setShowKeyboardHint(false);
      }
    }, 100);
  };

  return (
    <div style={{
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif',
      background: 'var(--light-grey)',
      minHeight: '100vh'
    }}>
      <Header title="Outline Builder" />
      <Breadcrumb />

      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem 1.5rem' }}>
        {/* Header Section */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ marginTop: '1.5rem' }}>
            <h1 style={{
              fontSize: '2rem',
              fontWeight: '600',
              color: 'var(--primary-color)',
              marginBottom: '0.5rem',
              letterSpacing: '-0.02em'
            }}>
              Outline Builder
            </h1>
            <p style={{ color: 'var(--secondary-color)', fontSize: '0.95rem', lineHeight: '1.5' }}>
              Create structured outlines with drag-and-drop and keyboard shortcuts
            </p>
          </div>
        </div>

        {/* Main Content Card */}
        <div style={{
          background: 'white',
          borderRadius: '16px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          overflow: 'hidden',
          border: '1px solid #e5e7eb'
        }}>
          {/* Toolbar */}
          <div style={{
            padding: '1rem 1.5rem',
            borderBottom: '1px solid #f0f0f0',
            background: '#fafbfc',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.875rem', color: '#6b7280', fontWeight: '500' }}>
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                onClick={handleImproveWithAI}
                disabled={improvingOutline || items.length === 0}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.625rem 1.125rem',
                  background: improvingOutline || items.length === 0 ? '#f3f4f6' : 'transparent',
                  color: improvingOutline || items.length === 0 ? '#9ca3af' : 'var(--glide-blue)',
                  border: improvingOutline || items.length === 0 ? '1px solid #e5e7eb' : '1px solid var(--glide-blue)',
                  borderRadius: '10px',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  cursor: improvingOutline || items.length === 0 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseEnter={(e) => {
                  if (!improvingOutline && items.length > 0) {
                    e.currentTarget.style.background = 'var(--glide-blue-10)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!improvingOutline && items.length > 0) {
                    e.currentTarget.style.background = 'transparent';
                  }
                }}
              >
                {improvingOutline ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-400 border-t-transparent"></div>
                ) : (
                  <Sparkles size={16} />
                )}
                <span>{improvingOutline ? 'Analyzing...' : 'Enhance'}</span>
              </button>
              <button
                onClick={handleSave}
                disabled={items.length === 0 || !items.some(item => item.text.trim())}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.625rem 1.125rem',
                  background: items.length === 0 || !items.some(item => item.text.trim()) ? '#e5e7eb' : 'var(--glide-blue)',
                  color: items.length === 0 || !items.some(item => item.text.trim()) ? '#9ca3af' : 'white',
                  border: 'none',
                  borderRadius: '10px',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  cursor: items.length === 0 || !items.some(item => item.text.trim()) ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: items.length === 0 || !items.some(item => item.text.trim()) ? 'none' : '0 2px 8px rgba(59, 130, 246, 0.25)'
                }}
                onMouseEnter={(e) => {
                  if (items.length > 0 && items.some(item => item.text.trim())) {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(59, 130, 246, 0.35)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (items.length > 0 && items.some(item => item.text.trim())) {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(59, 130, 246, 0.25)';
                  }
                }}
              >
                <Save size={16} />
                <span>Save to Drive</span>
              </button>
            </div>
          </div>

          {/* Outline Items */}
          <div ref={containerRef} style={{ padding: '2rem 1.5rem', minHeight: '500px' }}>
            {items.map((item, index) => (
                <div
                  key={item.id}
                  className={`outline-item level-${item.level}`}
                  data-level={item.level}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    margin: '0.375rem 0',
                    padding: '0.625rem 0.75rem',
                    borderRadius: '10px',
                    transition: 'all 0.2s ease',
                    cursor: 'grab',
                    position: 'relative',
                    marginLeft: item.level === 1 ? '2rem' : item.level === 2 ? '4rem' : item.level === 3 ? '6rem' : '0',
                    border: '1px solid transparent'
                  }}
                  draggable
                  onDragStart={(e) => handleDragStart(e, item.id)}
                  onDragOver={handleDragOver}
                  onDragEnd={handleDragEnd}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f9fafb';
                    e.currentTarget.style.borderColor = '#e5e7eb';
                    const handle = e.currentTarget.querySelector('.drag-handle') as HTMLElement;
                    if (handle) handle.style.opacity = '1';
                    const deleteBtn = e.currentTarget.querySelector('.delete-btn') as HTMLElement;
                    if (deleteBtn) deleteBtn.style.opacity = '1';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.borderColor = 'transparent';
                    const handle = e.currentTarget.querySelector('.drag-handle') as HTMLElement;
                    if (handle) handle.style.opacity = '0';
                    const deleteBtn = e.currentTarget.querySelector('.delete-btn') as HTMLElement;
                    if (deleteBtn) deleteBtn.style.opacity = '0';
                  }}
                >
                  <div
                    className="drag-handle"
                    style={{
                      width: '24px',
                      height: '24px',
                      marginRight: '0.625rem',
                      marginTop: '0.125rem',
                      opacity: '0',
                      transition: 'opacity 0.2s',
                      cursor: 'grab',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '6px',
                      flexShrink: '0',
                      background: '#f3f4f6',
                      color: '#9ca3af'
                    }}
                  >
                    <span style={{ fontSize: '0.875rem', letterSpacing: '-1px' }}>⋮⋮</span>
                  </div>

                  <div
                    className="level-indicator"
                    style={{
                      width: item.level === 0 ? '8px' : item.level === 1 ? '7px' : item.level === 2 ? '6px' : '5px',
                      height: item.level === 0 ? '8px' : item.level === 1 ? '7px' : item.level === 2 ? '6px' : '5px',
                      borderRadius: '50%',
                      marginRight: '0.875rem',
                      marginTop: '0.5rem',
                      flexShrink: '0',
                      transition: 'all 0.2s',
                      background: item.level === 0 ? 'var(--glide-blue)' : item.level === 1 ? '#10b981' : item.level === 2 ? '#f59e0b' : '#8b5cf6'
                    }}
                  />

                  <textarea
                    data-item-id={item.id}
                    className="content"
                    value={item.text}
                    onChange={(e) => {
                      updateItemText(item.id, e.target.value);
                      autoResize(e.target);
                    }}
                    onKeyDown={(e) => handleKeyDown(e, item.id)}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    placeholder={index === 0 ? "Start with your main topic..." : "Add a new point..."}
                    rows={1}
                    style={{
                      flex: '1',
                      fontSize: item.level === 0 ? '1.125rem' : item.level === 3 ? '0.9375rem' : '1rem',
                      lineHeight: '1.6',
                      border: 'none',
                      background: 'transparent',
                      resize: 'none',
                      outline: 'none',
                      padding: '0.25rem 0',
                      fontFamily: 'inherit',
                      color: item.level === 0 ? 'var(--primary-color)' : item.level === 1 ? '#374151' : item.level === 2 ? '#4b5563' : '#6b7280',
                      fontWeight: item.level === 0 ? '600' : item.level === 1 ? '500' : '400'
                    }}
                    onInput={(e) => autoResize(e.target as HTMLTextAreaElement)}
                  />

                  {items.length > 1 && (
                    <button
                      className="delete-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteItem(item.id);
                      }}
                      style={{
                        opacity: '0',
                        transition: 'opacity 0.2s',
                        marginLeft: '0.5rem',
                        marginTop: '0.125rem',
                        padding: '0.375rem',
                        background: 'transparent',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        color: '#ef4444',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: '0'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#fee2e2';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              ))}

            <button
              onClick={addNewItem}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.875rem 1rem',
                color: 'var(--glide-blue)',
                cursor: 'pointer',
                borderRadius: '10px',
                transition: 'all 0.2s',
                marginTop: '1.5rem',
                border: '1px dashed #d1d5db',
                background: 'transparent',
                width: '100%',
                fontSize: '0.9375rem',
                fontWeight: '500'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--glide-blue)';
                e.currentTarget.style.background = '#eff6ff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = '#d1d5db';
                e.currentTarget.style.background = 'transparent';
              }}
            >
              <div style={{
                width: '24px',
                height: '24px',
                border: '2px solid currentColor',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
                fontWeight: '300'
              }}>
                +
              </div>
              <span>Add new item</span>
            </button>
          </div>
        </div>
      </div>


      {/* Keyboard Shortcuts Tooltip */}
      <div
        onTouchStart={(e) => {
          setTouchEnd(null);
          setTouchStart(e.targetTouches[0].clientX);
        }}
        onTouchMove={(e) => {
          setTouchEnd(e.targetTouches[0].clientX);
        }}
        onTouchEnd={() => {
          if (!touchStart || !touchEnd) return;
          const distance = touchStart - touchEnd;
          const isLeftSwipe = distance > 50;
          const isRightSwipe = distance < -50;
          if (isLeftSwipe || isRightSwipe) {
            setShowKeyboardHint(false);
          }
        }}
        style={{
          position: 'fixed',
          bottom: '1rem',
          right: '1rem',
          background: '#1f2937',
          color: 'white',
          padding: '0.75rem 1rem',
          borderRadius: '8px',
          fontSize: '0.75rem',
          opacity: showKeyboardHint ? '1' : '0',
          transform: showKeyboardHint ? 'translateX(0)' : 'translateX(10px)',
          transition: 'all 0.2s ease',
          pointerEvents: showKeyboardHint ? 'auto' : 'none',
          maxWidth: '200px',
          zIndex: 1000,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
          touchAction: 'pan-x'
        }}
      >
        <div style={{ fontWeight: '600', marginBottom: '0.5rem', fontSize: '0.8125rem' }}>
          ⌨️ Shortcuts
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ opacity: 0.85, fontSize: '0.6875rem' }}>Indent</span>
            <kbd style={{
              background: 'rgba(255,255,255,0.15)',
              padding: '0.125rem 0.375rem',
              borderRadius: '4px',
              fontSize: '0.6875rem',
              fontFamily: 'monospace'
            }}>Tab</kbd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ opacity: 0.85, fontSize: '0.6875rem' }}>Outdent</span>
            <kbd style={{
              background: 'rgba(255,255,255,0.15)',
              padding: '0.125rem 0.375rem',
              borderRadius: '4px',
              fontSize: '0.6875rem',
              fontFamily: 'monospace'
            }}>⇧ Tab</kbd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ opacity: 0.85, fontSize: '0.6875rem' }}>New</span>
            <kbd style={{
              background: 'rgba(255,255,255,0.15)',
              padding: '0.125rem 0.375rem',
              borderRadius: '4px',
              fontSize: '0.6875rem',
              fontFamily: 'monospace'
            }}>↵</kbd>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ opacity: 0.85, fontSize: '0.6875rem' }}>Delete</span>
            <kbd style={{
              background: 'rgba(255,255,255,0.15)',
              padding: '0.125rem 0.375rem',
              borderRadius: '4px',
              fontSize: '0.6875rem',
              fontFamily: 'monospace'
            }}>⌘ D</kbd>
          </div>
        </div>
        <div style={{
          marginTop: '0.5rem',
          paddingTop: '0.5rem',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          fontSize: '0.625rem',
          opacity: 0.6,
          textAlign: 'center'
        }}>
          Swipe to dismiss
        </div>
      </div>

      {/* Save Modal */}
      <Dialog open={showSaveModal} onOpenChange={setShowSaveModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save Outline to Google Drive</DialogTitle>
            <DialogDescription>
              Your outline will be saved to Google Drive in your class notes folder.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Outline Title
              </label>
              <input
                type="text"
                value={outlineTitle}
                onChange={(e) => setOutlineTitle(e.target.value)}
                placeholder="Enter outline title..."
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Select Course
              </label>
              <select
                value={selectedCourse || ''}
                onChange={(e) => setSelectedCourse(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                required
                disabled={loadingCourses}
              >
                <option value="">
                  {loadingCourses ? 'Loading courses...' : 'Choose a course...'}
                </option>
                {courses.filter(course => course && course.id).map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.course_code ? `${course.course_code} - ${course.name}` : course.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedCourse && (
              <div className="p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-700">
                  <span className="font-semibold">Course:</span> {courses.find(c => c && c.id && c.id === selectedCourse)?.name}
                </p>
                {outlineTitle && (
                  <p className="text-sm text-blue-700 mt-1">
                    <span className="font-semibold">Title:</span> {outlineTitle}
                  </p>
                )}
                <p className="text-sm text-blue-700 mt-1">
                  <span className="font-semibold">Items:</span> {items.filter(item => item.text.trim()).length} with content
                </p>
              </div>
            )}
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowSaveModal(false)}
                disabled={loading}
                className="px-4 py-2 text-[var(--text-primary)] border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={saveOutline}
                disabled={!selectedCourse || !outlineTitle.trim() || loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save to Drive
                  </>
                )}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Improvement Modal */}
      <Dialog open={showImprovementModal} onOpenChange={setShowImprovementModal}>
        <DialogContent style={{ maxWidth: '900px', maxHeight: '85vh', overflow: 'auto' }}>
          <DialogHeader>
            <DialogTitle style={{ color: 'var(--primary-color)' }}>
              Suggested Improvements
            </DialogTitle>
            <DialogDescription>
              Review the analysis and apply the improved outline to your document.
            </DialogDescription>
          </DialogHeader>

          {improvements && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {/* Analysis Section */}
              {improvements.analysis && (
                <div style={{ background: 'var(--glide-blue-10)', border: '1px solid var(--glide-blue-20)', borderRadius: '10px', padding: '1rem' }}>
                  <h3 style={{ fontWeight: '600', color: 'var(--primary-color)', marginBottom: '0.5rem', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    Analysis
                  </h3>
                  <p style={{ color: 'var(--secondary-color)', fontSize: '0.9375rem', lineHeight: '1.6' }}>
                    {improvements.analysis}
                  </p>
                </div>
              )}

              {/* Improved Outline Preview */}
              {improvements.improvedOutline && Array.isArray(improvements.improvedOutline) && (
                <div>
                  <h3 style={{ fontWeight: '600', color: 'var(--primary-color)', marginBottom: '0.75rem', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    Proposed Outline
                  </h3>
                  <div style={{
                    background: 'var(--light-grey)',
                    border: '1px solid #e5e7eb',
                    borderRadius: '10px',
                    padding: '1rem',
                    maxHeight: '400px',
                    overflowY: 'auto'
                  }}>
                    {improvements.improvedOutline.map((item: any, index: number) => (
                      <div
                        key={index}
                        style={{
                          paddingLeft: `${item.level * 1.5}rem`,
                          marginBottom: '0.5rem',
                          fontSize: '0.875rem',
                          color: 'var(--primary-color)',
                          lineHeight: '1.5'
                        }}
                      >
                        <span style={{
                          color: item.level === 0 ? 'var(--primary-color)' : 'var(--secondary-color)',
                          fontWeight: item.level === 0 ? '600' : '400'
                        }}>
                          {item.level === 0 ? '• ' : item.level === 1 ? '◦ ' : item.level === 2 ? '▪ ' : '- '}
                          {item.text}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', paddingTop: '0.5rem' }}>
                <button
                  onClick={() => setShowImprovementModal(false)}
                  style={{
                    padding: '0.625rem 1.25rem',
                    color: 'var(--secondary-color)',
                    border: '1px solid #d1d5db',
                    borderRadius: '10px',
                    background: 'white',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f9fafb';
                    e.currentTarget.style.borderColor = '#9ca3af';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'white';
                    e.currentTarget.style.borderColor = '#d1d5db';
                  }}
                >
                  Keep Original
                </button>
                <button
                  onClick={applyImprovedOutline}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.625rem 1.25rem',
                    background: 'var(--glide-blue)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    transition: 'all 0.2s',
                    boxShadow: '0 2px 8px rgba(65, 105, 225, 0.25)'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(65, 105, 225, 0.35)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(65, 105, 225, 0.25)';
                  }}
                >
                  Apply Improved Outline
                </button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <style jsx>{`
        .outline-item.dragging {
          opacity: 0.6;
          cursor: grabbing;
          transform: rotate(2deg);
        }

        .outline-item.drop-target {
          background: #e0f2fe;
          border: 2px dashed #0ea5e9;
        }

        .content:focus {
          background: white !important;
          border-radius: 4px !important;
          padding: 0.5rem !important;
          box-shadow: 0 0 0 2px #3b82f6 !important;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
