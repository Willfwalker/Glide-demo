'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useSearchParams } from 'next/navigation';
import { Header } from '../../../components/Header';
import { Breadcrumb } from '@/components/Breadcrumb';
import { GuidedNoteBlockComponent, AddGuidedNoteBlockButton, GuidedNoteBlock, guidedNoteBlockTypes } from '../../../components/GuidedNotesBlocks';
import { getCurrentCoursesData, createGuidedNotesDocument } from '../../../services/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../../components/ui/dialog';
import { CacheRestoreDialog } from '../../../components/CacheRestoreDialog';
import { AutoSaveIndicator } from '../../../components/AutoSaveIndicator';
import { ImportMaterialModal } from '../../../components/ImportMaterialModal';
import {
  saveGuidedNotesToCache,
  loadGuidedNotesFromCache,
  clearGuidedNotesCache
} from '../../../utils/notesCache';
import { Save, Upload, BookOpenText, FileText, Layers } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Course {
  id: number;
  name: string;
  course_code: string;
  term: string;
}

// Sortable wrapper for blocks
function SortableGuidedNoteBlock({
  block,
  onUpdate,
  onDelete,
  onChangeType
}: {
  block: GuidedNoteBlock;
  onUpdate: (id: string, updates: Partial<GuidedNoteBlock>) => void;
  onDelete: (id: string) => void;
  onChangeType: (id: string, newType: GuidedNoteBlock['type']) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <GuidedNoteBlockComponent
        block={block}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onChangeType={onChangeType}
        dragHandleProps={{ ...attributes, ...listeners }}
        isDragging={isDragging}
      />
    </div>
  );
}

export default function GuidedNotesPage() {
  const auth = useAuth();
  const user = (auth as any).user;
  const searchParams = useSearchParams();
  const courseIdFromUrl = searchParams.get('courseId');

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [topic, setTopic] = useState<string>('');
  const [blocks, setBlocks] = useState<GuidedNoteBlock[]>([]);
  const [loading, setLoading] = useState(false);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showCacheRestoreDialog, setShowCacheRestoreDialog] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [cacheData, setCacheData] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Auto-save to cache whenever data changes
  const saveToCache = useCallback(() => {
    if (user?.uid && (selectedCourse || title || topic || blocks.length > 0)) {
      setIsSaving(true);
      saveGuidedNotesToCache(selectedCourse, title, topic, blocks, user.uid);
      setTimeout(() => {
        setIsSaving(false);
        setLastSaved(new Date());
      }, 500);
    }
  }, [selectedCourse, title, topic, blocks, user?.uid]);

  // Auto-save with debouncing
  useEffect(() => {
    const timeoutId = setTimeout(saveToCache, 1000);
    return () => clearTimeout(timeoutId);
  }, [saveToCache]);

  // Check for cached data on component mount
  useEffect(() => {
    if (user?.uid) {
      const cached = loadGuidedNotesFromCache(user.uid);
      if (cached && (cached.selectedCourse || cached.topic || cached.blocks.length > 0)) {
        setCacheData(cached);
        setShowCacheRestoreDialog(true);
      }
    }
  }, [user?.uid]);

  useEffect(() => {
    const fetchCourses = async () => {
      if (user?.uid) {
        try {
          setCoursesLoading(true);
          const coursesData = await getCurrentCoursesData();

          let coursesArray = [];
          if (coursesData && Array.isArray((coursesData as any).courses)) {
            coursesArray = (coursesData as any).courses;
          } else if (Array.isArray(coursesData)) {
            coursesArray = coursesData;
          }

          const validCourses = coursesArray.filter((course: any) =>
            course &&
            typeof course === 'object' &&
            course.id !== undefined &&
            course.id !== null &&
            course.name
          );

          setCourses(validCourses);

          if (courseIdFromUrl && validCourses.length > 0) {
            const courseExists = validCourses.find((course: any) => course.id.toString() === courseIdFromUrl);
            if (courseExists) {
              setSelectedCourse(courseIdFromUrl);
            }
          }
        } catch (error) {
          console.error('Error fetching courses:', error);
          setCourses([]);
        } finally {
          setCoursesLoading(false);
        }
      }
    };

    fetchCourses();
  }, [user, courseIdFromUrl]);

  // Block management functions
  const addBlock = (type: GuidedNoteBlock['type']) => {
    const blockConfig = guidedNoteBlockTypes.find(bt => bt.type === type)!;
    const newBlock: GuidedNoteBlock = {
      id: `block-${Date.now()}`,
      type,
      title: blockConfig.defaultTitle,
      content: '',
      order: blocks.length
    };
    setBlocks(prev => [...prev, newBlock]);
  };

  const updateBlock = (id: string, updates: Partial<GuidedNoteBlock>) => {
    setBlocks(prev => prev.map(block =>
      block.id === id ? { ...block, ...updates } : block
    ));
  };

  const deleteBlock = (id: string) => {
    setBlocks(prev => prev.filter(block => block.id !== id));
  };

  const changeBlockType = (id: string, newType: GuidedNoteBlock['type']) => {
    const blockConfig = guidedNoteBlockTypes.find(bt => bt.type === newType)!;
    updateBlock(id, {
      type: newType,
      title: blockConfig.defaultTitle
    });
  };

  // Drag and drop handler
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setBlocks((blocks) => {
        const oldIndex = blocks.findIndex(block => block.id === active.id);
        const newIndex = blocks.findIndex(block => block.id === over.id);

        const newBlocks = arrayMove(blocks, oldIndex, newIndex);
        return newBlocks.map((block: GuidedNoteBlock, index: number) => ({ ...block, order: index }));
      });
    }
  };

  // Cache restore functions
  const restoreFromCache = () => {
    if (cacheData) {
      setSelectedCourse(cacheData.selectedCourse || '');
      setTitle(cacheData.title || '');
      setTopic(cacheData.topic || '');
      setBlocks(cacheData.blocks || []);
      setShowCacheRestoreDialog(false);
      setCacheData(null);
    }
  };

  const discardCache = () => {
    if (user?.uid) {
      clearGuidedNotesCache();
    }
    setShowCacheRestoreDialog(false);
    setCacheData(null);
  };

  const handleImportMaterial = (content: string) => {
    const newBlock: GuidedNoteBlock = {
      id: Date.now().toString(),
      type: 'text',
      title: 'Imported Material',
      content: content,
      order: blocks.length
    };
    setBlocks([...blocks, newBlock]);
  };

  const saveNotes = async () => {
    if (!title.trim()) {
      alert('Please enter a title for your guided notes.');
      return;
    }

    try {
      setLoading(true);

      const notesData = {
        template: 'Dynamic Guided Notes',
        title: title.trim(),
        topic: topic.trim() || undefined,
        blocks: blocks.filter(block => block.content.trim())
      };

      const response = await createGuidedNotesDocument(notesData, parseInt(selectedCourse)) as any;

      if (response.success) {
        alert('Guided notes saved to Google Drive successfully!');
        setShowSaveModal(false);
        if (user?.uid) {
          clearGuidedNotesCache();
        }
        setSelectedCourse('');
        setTitle('');
        setTopic('');
        setBlocks([]);
      } else {
        throw new Error('Failed to save guided notes');
      }
    } catch (error) {
      console.error('Error saving guided notes:', error);
      if (error instanceof Error && 'isGoogleAuthError' in error) {
        alert(error.message);
      } else {
        alert('Failed to save guided notes. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const contentBlocksCount = blocks.filter(b => b.content.trim()).length;
  const canSave = blocks.length > 0 && contentBlocksCount > 0;

  return (
    <div className="min-h-screen" style={{ background: 'var(--muted)' }}>
      <Header title="Guided Notes" />
      <Breadcrumb />

      <div className="max-w-[820px] mx-auto px-6 pt-8 pb-20">
        {/* Page Header */}
        <div className="mb-6" style={{ animation: 'gn-fade-up 0.4s ease-out' }}>
          <div className="flex items-center gap-3 mb-1.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{
                background: 'var(--glide-blue)',
                color: 'white',
                boxShadow: '0 2px 8px rgba(65, 105, 225, 0.3)',
              }}
            >
              <BookOpenText className="w-[18px] h-[18px]" />
            </div>
            <h1
              className="text-2xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Guided Notes
            </h1>
          </div>
          <p
            className="text-sm leading-relaxed ml-12"
            style={{ color: 'var(--text-secondary)' }}
          >
            Build structured notes with typed blocks. Drag to reorder, click to edit.
          </p>
        </div>

        {/* Main Container Card */}
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
            animation: 'gn-fade-up 0.4s ease-out 0.05s both',
          }}
        >
          {/* Toolbar */}
          <div
            className="flex items-center justify-between px-5 py-3"
            style={{
              borderBottom: '1px solid var(--border)',
              background: 'var(--muted)',
            }}
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)', opacity: 0.5 }} />
                <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {blocks.length} {blocks.length === 1 ? 'block' : 'blocks'}
                </span>
              </div>
              {contentBlocksCount > 0 && contentBlocksCount !== blocks.length && (
                <span className="text-xs" style={{ color: 'var(--text-secondary)', opacity: 0.4 }}>
                  {contentBlocksCount} with content
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowImportModal(true)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all duration-200"
                style={{
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'var(--glide-blue)';
                  e.currentTarget.style.color = 'var(--glide-blue)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)';
                  e.currentTarget.style.color = 'var(--text-secondary)';
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Import</span>
              </button>
              <button
                onClick={() => setShowSaveModal(true)}
                disabled={!canSave}
                className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-[13px] font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: canSave ? 'var(--glide-blue)' : 'var(--muted)',
                  color: canSave ? 'white' : 'var(--text-secondary)',
                  boxShadow: canSave ? '0 2px 8px rgba(65, 105, 225, 0.25)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (canSave) {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 14px rgba(65, 105, 225, 0.35)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (canSave) {
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 2px 8px rgba(65, 105, 225, 0.25)';
                  }
                }}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save to Drive</span>
              </button>
            </div>
          </div>

          {/* Document Setup Section */}
          <div className="p-5 space-y-4" style={{ borderBottom: '1px solid var(--border)' }}>
            {/* Title Input */}
            <div>
              <label
                className="block text-[11px] font-semibold uppercase tracking-widest mb-2"
                style={{ color: 'var(--text-secondary)', opacity: 0.7 }}
              >
                Title <span style={{ color: '#e11d48' }}>*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What are these notes about?"
                className="w-full px-0 py-2 bg-transparent outline-none text-lg font-semibold transition-all duration-200 placeholder:font-normal"
                style={{
                  color: 'var(--text-primary)',
                  borderBottom: '2px solid var(--border)',
                  letterSpacing: '-0.01em',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderBottomColor = 'var(--glide-blue)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderBottomColor = 'var(--border)';
                }}
                required
              />
            </div>

            {/* Topic Input */}
            <div>
              <label
                className="block text-[11px] font-semibold uppercase tracking-widest mb-2"
                style={{ color: 'var(--text-secondary)', opacity: 0.7 }}
              >
                Topic
                <span className="normal-case tracking-normal font-normal ml-1.5 opacity-60">optional</span>
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Chapter 5: Thermodynamics"
                className="w-full px-0 py-2 bg-transparent outline-none text-sm transition-all duration-200"
                style={{
                  color: 'var(--text-primary)',
                  borderBottom: '1px solid var(--border)',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderBottomColor = 'var(--glide-blue)';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderBottomColor = 'var(--border)';
                }}
              />
            </div>
          </div>

          {/* Blocks Area */}
          <div className="p-5">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <div className="space-y-3">
                <SortableContext items={blocks.map(b => b.id)} strategy={verticalListSortingStrategy}>
                  {blocks.map((block, index) => (
                    <div
                      key={block.id}
                      style={{ animation: `gn-fade-up 0.35s ease-out ${0.1 + index * 0.04}s both` }}
                    >
                      <SortableGuidedNoteBlock
                        block={block}
                        onUpdate={updateBlock}
                        onDelete={deleteBlock}
                        onChangeType={changeBlockType}
                      />
                    </div>
                  ))}
                </SortableContext>

                {/* Add Block */}
                <div style={{ animation: 'gn-fade-up 0.4s ease-out 0.15s both' }}>
                  <AddGuidedNoteBlockButton onAddBlock={addBlock} />
                </div>
              </div>
            </DndContext>

            {/* Empty State */}
            {blocks.length === 0 && (
              <div
                className="text-center py-10"
                style={{ animation: 'gn-fade-up 0.5s ease-out 0.2s both' }}
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3"
                  style={{
                    background: 'var(--glide-blue-10, rgba(65, 105, 225, 0.08))',
                    color: 'var(--glide-blue)',
                  }}
                >
                  <Layers className="w-5 h-5" />
                </div>
                <p className="text-sm font-medium mb-1" style={{ color: 'var(--text-primary)' }}>
                  No blocks yet
                </p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)', opacity: 0.7 }}>
                  Click &ldquo;Add a block&rdquo; above to start building your notes
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Save Modal */}
      <Dialog open={showSaveModal} onOpenChange={setShowSaveModal}>
        <DialogContent className="sm:max-w-md" style={{ borderRadius: '16px' }}>
          <DialogHeader>
            <DialogTitle className="text-lg font-bold" style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
              Save to Google Drive
            </DialogTitle>
            <DialogDescription className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Your notes will be saved in your class notes folder.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 mt-2">
            <div>
              <label
                className="block text-[11px] font-semibold uppercase tracking-widest mb-2"
                style={{ color: 'var(--text-secondary)', opacity: 0.7 }}
              >
                Course
              </label>
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl outline-none text-sm transition-all duration-200"
                style={{
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                  color: 'var(--text-primary)',
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = 'var(--glide-blue)';
                  e.currentTarget.style.boxShadow = '0 0 0 3px var(--glide-blue-10, rgba(65, 105, 225, 0.1))';
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = 'var(--border)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
                required
                disabled={coursesLoading}
              >
                <option value="">
                  {coursesLoading ? 'Loading courses...' : 'Choose a course...'}
                </option>
                {courses.filter(course => course && course.id).map((course) => (
                  <option key={course.id} value={course.id.toString()}>
                    {course.course_code ? `${course.course_code} - ${course.name}` : course.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedCourse && (
              <div
                className="p-4 rounded-xl"
                style={{
                  background: 'var(--glide-blue-10, rgba(65, 105, 225, 0.06))',
                  border: '1px solid var(--glide-blue-20, rgba(65, 105, 225, 0.12))',
                }}
              >
                <div className="flex items-center gap-2.5 mb-2.5">
                  <FileText className="w-4 h-4" style={{ color: 'var(--glide-blue)' }} />
                  <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Document Preview
                  </span>
                </div>
                <div className="space-y-1 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                  <p>
                    <span className="font-medium">Course:</span>{' '}
                    {courses.find(c => c && c.id && c.id.toString() === selectedCourse)?.name}
                  </p>
                  {title && (
                    <p><span className="font-medium">Title:</span> {title}</p>
                  )}
                  {topic && (
                    <p><span className="font-medium">Topic:</span> {topic}</p>
                  )}
                  <p>
                    <span className="font-medium">Blocks:</span> {contentBlocksCount} with content
                  </p>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                onClick={() => setShowSaveModal(false)}
                disabled={loading}
                className="px-4 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 disabled:opacity-50"
                style={{
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border)',
                  background: 'var(--card)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--muted)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--card)';
                }}
              >
                Cancel
              </button>
              <button
                onClick={saveNotes}
                disabled={!selectedCourse || !title.trim() || loading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: 'var(--glide-blue)',
                  color: 'white',
                  boxShadow: '0 2px 8px rgba(65, 105, 225, 0.3)',
                }}
                onMouseEnter={(e) => {
                  if (!loading && selectedCourse && title.trim()) {
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 4px 14px rgba(65, 105, 225, 0.4)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 2px 8px rgba(65, 105, 225, 0.3)';
                }}
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save to Drive</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cache Restore Dialog */}
      <CacheRestoreDialog
        isOpen={showCacheRestoreDialog}
        onClose={() => setShowCacheRestoreDialog(false)}
        onRestore={restoreFromCache}
        onDiscard={discardCache}
        notesType="guided"
        cacheInfo={{
          lastModified: cacheData?.lastModified ? new Date(cacheData.lastModified) : null,
          blocksCount: cacheData?.blocks?.length || 0,
          topic: cacheData?.topic,
          courseName: cacheData?.selectedCourse ? courses.find(c => c.id.toString() === cacheData.selectedCourse)?.name : undefined
        }}
      />

      {/* Import Material Modal */}
      <ImportMaterialModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        onImport={handleImportMaterial}
      />

      {/* Auto-save Indicator */}
      <AutoSaveIndicator isActive={isSaving} lastSaved={lastSaved} />
    </div>
  );
}
