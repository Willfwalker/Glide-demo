'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,

  useDroppable,
  rectIntersection,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { SortableItem } from './SortableItem';
import { Save, RotateCcw } from 'lucide-react';
import { SidebarPreferences } from '@/context/SidebarPreferencesContext';

// Droppable Container Component
function DroppableContainer({
  id,
  children,
  title,
  isDragging = false
}: {
  id: string;
  children: React.ReactNode;
  title: string;
  isDragging?: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-[var(--primary-color)]">{title}</h3>
      <div
        ref={setNodeRef}
        className={`h-[450px] p-4 border-2 border-dashed rounded-lg transition-colors duration-200 overflow-y-auto ${
          isOver
            ? 'border-[var(--glide-blue)] bg-blue-50'
            : isDragging
            ? 'border-gray-400 bg-[var(--muted)]'
            : 'border-[var(--border)] bg-[var(--muted)]'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

interface SidebarSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preferences: SidebarPreferences;
  onSave: (preferences: SidebarPreferences) => void;
}

export function SidebarSettingsModal({
  open,
  onOpenChange,
  preferences,
  onSave
}: SidebarSettingsModalProps) {
  const [localPreferences, setLocalPreferences] = useState<SidebarPreferences>(preferences);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  // Update local preferences when props change
  useEffect(() => {
    setLocalPreferences(preferences);
  }, [preferences]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find which containers the items are in
    const activeContainer = getContainer(activeId);

    // Check if we're dropping on a container directly
    let overContainer: 'main' | 'more' | null = null;
    if (overId === 'main-container') {
      overContainer = 'main';
    } else if (overId === 'more-container') {
      overContainer = 'more';
    } else {
      overContainer = getContainer(overId);
    }

    if (!activeContainer || !overContainer) return;

    // If dragging to a different container
    if (activeContainer !== overContainer) {
      setLocalPreferences(prev => {
        const activeItems = activeContainer === 'main' ? prev.mainItems : prev.moreItems;
        const overItems = overContainer === 'main' ? prev.mainItems : prev.moreItems;

        const activeIndex = activeItems.findIndex(item => item.id === activeId);

        if (activeIndex === -1) return prev;

        const activeItem = activeItems[activeIndex];

        // Remove from active container
        const newActiveItems = activeItems.filter(item => item.id !== activeId);

        // Add to over container
        const newOverItems = [...overItems];

        // If dropping on a specific item, insert before it
        if (overId !== 'main-container' && overId !== 'more-container') {
          const overIndex = overItems.findIndex(item => item.id === overId);
          const insertIndex = overIndex >= 0 ? overIndex : newOverItems.length;
          newOverItems.splice(insertIndex, 0, activeItem);
        } else {
          // If dropping on container, add to end
          newOverItems.push(activeItem);
        }

        return {
          ...prev,
          mainItems: activeContainer === 'main' ? newActiveItems : newOverItems,
          moreItems: activeContainer === 'more' ? newActiveItems : newOverItems,
        };
      });
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    if (activeId === overId) return;

    const activeContainer = getContainer(activeId);

    // Check if we're dropping on a container directly
    let overContainer: 'main' | 'more' | null = null;
    if (overId === 'main-container') {
      overContainer = 'main';
    } else if (overId === 'more-container') {
      overContainer = 'more';
    } else {
      overContainer = getContainer(overId);
    }

    if (!activeContainer || !overContainer) return;

    // If items are in the same container, reorder them
    if (activeContainer === overContainer && overId !== 'main-container' && overId !== 'more-container') {
      setLocalPreferences(prev => {
        const items = activeContainer === 'main' ? prev.mainItems : prev.moreItems;
        const activeIndex = items.findIndex(item => item.id === activeId);
        const overIndex = items.findIndex(item => item.id === overId);

        if (activeIndex === -1 || overIndex === -1) return prev;

        const newItems = arrayMove(items, activeIndex, overIndex);

        return {
          ...prev,
          [activeContainer === 'main' ? 'mainItems' : 'moreItems']: newItems,
        };
      });
    }
  };

  const getContainer = (id: string): 'main' | 'more' | null => {
    if (localPreferences.mainItems.find(item => item.id === id)) return 'main';
    if (localPreferences.moreItems.find(item => item.id === id)) return 'more';
    return null;
  };

  const handleSave = () => {
    onSave(localPreferences);
  };

  const handleReset = () => {
    setLocalPreferences(preferences);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customize Sidebar</DialogTitle>
          <DialogDescription>
            Drag and drop items to reorder them or move them between the main sidebar and the &quot;More&quot; folder.
            You can drag items directly onto the drop zones or onto other items to insert them at specific positions.
          </DialogDescription>
        </DialogHeader>

        <DndContext
          sensors={sensors}
          collisionDetection={rectIntersection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-6">
            {/* Main Sidebar Items */}
            <DroppableContainer
              id="main-container"
              title="Main Sidebar"
              isDragging={!!activeId}
            >
              <SortableContext
                items={localPreferences.mainItems.map(item => item.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {localPreferences.mainItems.length > 0 ? (
                    localPreferences.mainItems.map((item) => (
                      <SortableItem
                        key={item.id}
                        id={item.id}
                        label={item.label}
                        isActive={activeId === item.id}
                      />
                    ))
                  ) : (
                    <div className="text-center text-[var(--text-secondary)] py-8">
                      Drop items here to add them to the main sidebar
                    </div>
                  )}
                </div>
              </SortableContext>
            </DroppableContainer>

            {/* More Folder Items */}
            <DroppableContainer
              id="more-container"
              title="More Folder"
              isDragging={!!activeId}
            >
              <SortableContext
                items={localPreferences.moreItems.map(item => item.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {localPreferences.moreItems.length > 0 ? (
                    localPreferences.moreItems.map((item) => (
                      <SortableItem
                        key={item.id}
                        id={item.id}
                        label={item.label}
                        isActive={activeId === item.id}
                      />
                    ))
                  ) : (
                    <div className="text-center text-[var(--text-secondary)] py-8">
                      Drop items here to add them to the More folder
                    </div>
                  )}
                </div>
              </SortableContext>
            </DroppableContainer>
          </div>
        </DndContext>

        <DialogFooter className="flex gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-[var(--muted)] text-[var(--text-primary)] rounded-lg hover:bg-[var(--muted)] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 text-sm bg-[var(--glide-blue)] text-white rounded-lg hover:bg-[var(--glide-blue-50)] transition-colors"
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
