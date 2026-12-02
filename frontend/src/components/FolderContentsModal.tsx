'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Folder, FileText, Image as ImageIcon, Video, Music, File, Download, Eye, Loader2 } from 'lucide-react';
import { getFolderContents, downloadMaterialFile } from '@/services/api';
import { MaterialViewer } from './MaterialViewer';

interface Material {
  id: number | string;
  name: string;
  type: string;
  size?: number;
  content_type?: string;
  mime_class?: string;
  filename?: string;
}

interface FolderContentsModalProps {
  folderId: string;
  folderName: string;
  classId: string;
  isOpen: boolean;
  onClose: () => void;
}

const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const getFileIcon = (contentType: string, mimeClass: string) => {
  if (mimeClass === 'image' || contentType?.startsWith('image/')) {
    return <ImageIcon className="w-4 h-4 text-blue-500" />;
  }
  if (mimeClass === 'video' || contentType?.startsWith('video/')) {
    return <Video className="w-4 h-4 text-purple-500" />;
  }
  if (mimeClass === 'audio' || contentType?.startsWith('audio/')) {
    return <Music className="w-4 h-4 text-green-500" />;
  }
  if (contentType === 'application/pdf') {
    return <FileText className="w-4 h-4 text-red-500" />;
  }
  return <File className="w-4 h-4 text-[var(--text-secondary)]" />;
};

const canViewInBrowser = (contentType: string, mimeClass: string): boolean => {
  if (contentType === 'application/pdf') return true;
  if (mimeClass === 'image' || contentType?.startsWith('image/')) return true;
  if (mimeClass === 'video' || contentType?.startsWith('video/')) return true;
  if (mimeClass === 'audio' || contentType?.startsWith('audio/')) return true;
  if (contentType?.startsWith('text/')) return true;
  return false;
};

export function FolderContentsModal({ folderId, folderName, classId, isOpen, onClose }: FolderContentsModalProps) {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [downloadingFiles, setDownloadingFiles] = useState<Set<string | number>>(new Set());
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);

  const loadFolderContents = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      const response = await getFolderContents(classId, folderId) as { materials: Material[] };
      setMaterials(response.materials || []);
    } catch (error) {
      console.error('Failed to load folder contents:', error);
      setError('Failed to load folder contents');
    } finally {
      setIsLoading(false);
    }
  }, [classId, folderId]);

  useEffect(() => {
    if (isOpen && folderId) {
      loadFolderContents();
    }
  }, [isOpen, folderId, loadFolderContents]);

  const handleFileDownload = async (material: Material) => {
    try {
      setDownloadingFiles(prev => new Set(prev).add(material.id));
      const blob = await downloadMaterialFile(classId, material.id.toString());
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = material.filename || material.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download material:', error);
      setError('Failed to download file');
    } finally {
      setDownloadingFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(material.id);
        return newSet;
      });
    }
  };

  const handleFileView = (material: Material) => {
    setSelectedMaterial(material);
    setIsViewerOpen(true);
  };

  const handleViewerClose = () => {
    setIsViewerOpen(false);
    setSelectedMaterial(null);
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center z-40 p-4">
        <div className="bg-[var(--card)] rounded-lg shadow-xl max-w-4xl max-h-[80vh] w-full flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
            <div className="flex items-center space-x-3">
              <Folder className="w-5 h-5 text-[var(--glide-blue)]" />
              <h3 className="text-lg font-semibold text-[var(--primary-color)]">
                {folderName}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Close folder"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden">
            {error ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <p className="text-red-500">{error}</p>
                  <button
                    type="button"
                    onClick={loadFolderContents}
                    className="mt-4 px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            ) : isLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)] mx-auto mb-4"></div>
                  <p className="text-[var(--secondary-color)]">Loading folder contents...</p>
                </div>
              </div>
            ) : materials.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Folder className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-4" />
                  <p className="text-[var(--secondary-color)]">This folder is empty</p>
                </div>
              </div>
            ) : (
              <div className="overflow-y-auto h-full p-4">
                <div className="space-y-2">
                  {materials.map((material) => (
                    <div
                      key={material.id}
                      className="flex items-center justify-between p-3 bg-[var(--muted)] rounded-lg border border-[var(--border)] hover:bg-[var(--muted)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center space-x-3 flex-1 min-w-0">
                        {getFileIcon(material.content_type || '', material.mime_class || '')}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-[var(--primary-color)] truncate">
                            {material.name}
                          </div>
                          {material.size && (
                            <div className="text-xs text-[var(--secondary-color)]">
                              {formatFileSize(material.size)}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {canViewInBrowser(material.content_type || '', material.mime_class || '') && (
                          <button
                            type="button"
                            onClick={() => handleFileView(material)}
                            className="flex items-center px-2 py-1 text-[var(--glide-blue)] text-xs font-medium rounded hover:bg-[var(--glide-blue)] hover:text-white transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3 mr-1" />
                            View
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleFileDownload(material)}
                          disabled={downloadingFiles.has(material.id)}
                          className="flex items-center px-2 py-1 bg-[var(--glide-blue)] text-white text-xs font-medium rounded hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {downloadingFiles.has(material.id) ? (
                            <Loader2 className="w-3 h-3 animate-spin mr-1" />
                          ) : (
                            <Download className="w-3 h-3 mr-1" />
                          )}
                          Download
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Material Viewer */}
      {selectedMaterial && (
        <MaterialViewer
          material={selectedMaterial}
          classId={classId}
          isOpen={isViewerOpen}
          onClose={handleViewerClose}
        />
      )}
    </>
  );
}
