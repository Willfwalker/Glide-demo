'use client';

import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { FileText, Loader2, Check } from 'lucide-react';
import { getAvailableCourses, getCourseDocuments, getDocumentContent } from '../services/api';

interface Material {
  id: string;
  name: string;
  type: string;
  content_type?: string;
  url?: string;
  filename?: string;
  size?: number;
  courseId?: string;
  courseName?: string;
}

interface Course {
  id: string;
  name: string;
  course_code?: string;
  term?: string;
  isExpanded?: boolean;
  isLoading?: boolean;
  documents?: {
    materials: Material[];
    notes: any[];
  };
}

interface ImportMaterialModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (content: string) => void;
}

export function ImportMaterialModal({
  open,
  onOpenChange,
  onImport
}: ImportMaterialModalProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [materials, setMaterials] = useState<Material[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<string>('');

  // Load available courses when modal opens
  useEffect(() => {
    if (open) {
      loadAvailableCourses();
    }
  }, [open]);

  // Load materials when course is selected
  useEffect(() => {
    if (selectedCourse) {
      loadMaterials(selectedCourse);
    } else {
      setMaterials([]);
      setSelectedMaterials(new Set());
    }
  }, [selectedCourse]);

  const loadAvailableCourses = async () => {
    try {
      setLoading(true);
      const response = await getAvailableCourses() as any;
      if (response.success) {
        setCourses(response.courses.map((course: any) => ({
          id: course.id.toString(),
          name: course.name,
          course_code: course.course_code,
          term: course.term,
          isExpanded: false,
          isLoading: false
        })));
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setCourses([]);
    } finally {
      setLoading(false);
    }
  };

  const loadMaterials = async (courseId: string) => {
    try {
      setLoading(true);
      const response = await getCourseDocuments(courseId) as any;


      // Extract materials from the response
      const allMaterials: Material[] = [];

      if (response.success && response.documents?.materials) {
        allMaterials.push(...response.documents.materials.map((material: any) => ({
          id: material.id.toString(),
          name: material.name || material.filename,
          type: material.type || 'material',
          content_type: material.contentType || material.content_type,
          url: material.url,
          filename: material.filename,
          size: material.size,
          courseId: material.courseId,
          courseName: material.courseName
        })));
      }

      setMaterials(allMaterials);
    } catch (error) {
      console.error('Failed to load materials:', error);
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  };

  const toggleMaterial = (materialId: string) => {
    const newSelected = new Set(selectedMaterials);
    if (newSelected.has(materialId)) {
      newSelected.delete(materialId);
    } else {
      newSelected.add(materialId);
    }
    setSelectedMaterials(newSelected);
  };

  const handleImport = async () => {
    if (selectedMaterials.size === 0) return;

    try {
      setImporting(true);

      // Get selected material objects
      const selectedMaterialObjects = materials.filter(m => selectedMaterials.has(m.id));

      // Build content string from selected materials
      let importedContent = '';

      for (let i = 0; i < selectedMaterialObjects.length; i++) {
        const material = selectedMaterialObjects[i];
        setImportProgress(`Extracting content from ${material.name} (${i + 1}/${selectedMaterialObjects.length})...`);

        importedContent += `\n\n=== ${material.name} ===\n\n`;

        try {
          // Try to fetch and extract the actual content
          const contentResponse = await getDocumentContent(material.id) as any;

          if (contentResponse.success && contentResponse.content) {
            // Use the extracted content
            importedContent += contentResponse.content;
          } else {
            // Fallback to metadata if content extraction failed
            console.warn(`[ImportMaterial] No content extracted for ${material.name}, using metadata`);
            importedContent += `Material Type: ${material.type}\n`;
            if (material.content_type) {
              importedContent += `Content Type: ${material.content_type}\n`;
            }
            if (material.size) {
              importedContent += `Size: ${(material.size / 1024).toFixed(2)} KB\n`;
            }
            importedContent += `\n[Content extraction not available for this material type]\n`;
          }
        } catch (contentError) {
          console.error(`[ImportMaterial] Error fetching content for ${material.name}:`, contentError);
          // Fallback to metadata on error
          importedContent += `Material Type: ${material.type}\n`;
          if (material.content_type) {
            importedContent += `Content Type: ${material.content_type}\n`;
          }
          if (material.size) {
            importedContent += `Size: ${(material.size / 1024).toFixed(2)} KB\n`;
          }
          const errorMessage = contentError instanceof Error ? contentError.message : 'Unknown error';
          importedContent += `\n[Error extracting content: ${errorMessage}]\n`;
        }

        importedContent += `\n\n---\n`;
      }

      // Call the onImport callback with the content
      onImport(importedContent.trim());

      // Reset and close
      setSelectedCourse('');
      setSelectedMaterials(new Set());
      setImportProgress('');
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to import materials:', error);
      alert('Failed to import materials. Please try again.');
    } finally {
      setImporting(false);
      setImportProgress('');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 border-[var(--nav-border)] bg-[var(--white-grey)] max-w-2xl max-h-[80vh]">
        <DialogHeader className="p-6 pb-4">
          <DialogTitle>Import Material</DialogTitle>
          <DialogDescription>
            Select a class and choose materials to import into your notes
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 pb-6 overflow-y-auto max-h-[60vh]">
          {/* Course Selection */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              Select Class
            </label>
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="w-full px-3 py-2 border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Choose a class...</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id.toString()}>
                  {course.name} ({course.course_code})
                </option>
              ))}
            </select>
          </div>

          {/* Materials List */}
          {selectedCourse && (
            <div className="mt-4">
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Select Materials
              </label>
              
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                  <span className="ml-2 text-[var(--text-secondary)]">Loading materials...</span>
                </div>
              ) : materials.length === 0 ? (
                <div className="text-center py-8 text-[var(--text-secondary)]">
                  No materials found for this class
                </div>
              ) : (
                <div className="border border-[var(--border)] rounded-lg max-h-64 overflow-y-auto">
                  {materials.map((material) => {
                    const isSelected = selectedMaterials.has(material.id);
                    return (
                      <label
                        key={material.id}
                        className={`flex items-center p-3 border-b border-[var(--border)] cursor-pointer hover:bg-[var(--muted)] transition-colors ${
                          isSelected ? 'bg-blue-50' : ''
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleMaterial(material.id)}
                          className="w-4 h-4 text-blue-500 border-[var(--border)] rounded focus:ring-blue-500"
                        />
                        <FileText className="w-4 h-4 text-blue-500 ml-3 mr-2" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-[var(--text-primary)] truncate">
                            {material.name}
                          </div>
                          {material.size && (
                            <div className="text-xs text-[var(--text-secondary)]">
                              {(material.size / 1024).toFixed(1)} KB
                            </div>
                          )}
                        </div>
                        {isSelected && (
                          <Check className="w-5 h-5 text-blue-500 ml-2" />
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border)] p-4 bg-[var(--muted)] flex justify-end gap-2">
          <button
            onClick={() => onOpenChange(false)}
            className="px-4 py-2 text-[var(--text-primary)] bg-[var(--card)] border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] transition-colors"
            disabled={importing}
          >
            Cancel
          </button>
          <button
            onClick={handleImport}
            disabled={selectedMaterials.size === 0 || importing}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
          >
            {importing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                <span className="text-sm">
                  {importProgress || 'Importing...'}
                </span>
              </>
            ) : (
              `Import ${selectedMaterials.size > 0 ? `(${selectedMaterials.size})` : ''}`
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
