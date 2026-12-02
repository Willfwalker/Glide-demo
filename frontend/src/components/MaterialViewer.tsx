'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { X, Download, ExternalLink, FileText, Image as ImageIcon, Video, Music, File, ZoomIn, ZoomOut, RotateCcw, CheckCircle2, Circle } from 'lucide-react';
import { getMaterialViewUrl, downloadMaterialFile, getSyllabusViewUrl, getPageContent, getMaterialPreviewUrl } from '@/services/api';
import { VideoPlayer } from './VideoPlayer';
import { WordDocumentViewer } from './WordDocumentViewer';

interface Material {
  id: number | string;
  name: string;
  type: string;
  size?: number;
  content_type?: string;
  mime_class?: string;
  filename?: string;
  external_url?: string;
  html_url?: string;
  source?: string;
  content?: string;
  page_url?: string; // Canvas page URL slug
  course_id?: number;
}

interface MaterialViewerProps {
  material: Material;
  classId: string;
  isOpen: boolean;
  onClose: () => void;
  onOpenLinkedMaterial?: (materialId: string, materialName: string) => void;
  modalDepth?: number;
  completionRequirement?: {
    type?: string;
    completed?: boolean;
  };
  onMarkAsDone?: () => void;
  isMarkingDone?: boolean;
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
    return <ImageIcon className="w-5 h-5" />;
  }
  if (mimeClass === 'video' || contentType?.startsWith('video/')) {
    return <Video className="w-5 h-5" />;
  }
  if (mimeClass === 'audio' || contentType?.startsWith('audio/')) {
    return <Music className="w-5 h-5" />;
  }
  if (contentType === 'application/pdf') {
    return <FileText className="w-5 h-5" />;
  }
  return <File className="w-5 h-5" />;
};

const canViewInBrowser = (contentType: string, mimeClass: string, materialType?: string, filename?: string): boolean => {
  // External URLs can always be viewed in browser
  if (materialType === 'externalurl') return true;

  // Syllabus content
  if (materialType === 'syllabus') return true;

  // Images
  if (mimeClass === 'image' || contentType?.startsWith('image/')) return true;

  // Videos
  if (mimeClass === 'video' || contentType?.startsWith('video/')) return true;

  // Audio
  if (mimeClass === 'audio' || contentType?.startsWith('audio/')) return true;

  // HTML content
  if (contentType?.startsWith('text/html')) return true;

  // Universal document viewer support - Google Docs Viewer can handle most document types
  if (isDocumentViewable(contentType, filename)) return true;

  // ✅ CANVAS FIX: Be more permissive for missing content types
  // If we have a filename but no/generic content type, try to view it anyway
  if (filename && (!contentType || contentType === 'application/octet-stream')) {
    const ext = filename.split('.').pop()?.toLowerCase();
    const commonExtensions = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'rtf'];
    if (ext && commonExtensions.includes(ext)) {
      return true;
    }
  }

  // ✅ CANVAS FIX: If content type is missing entirely but we have a filename, try anyway
  // Canvas materials often have missing content types due to sync issues
  if (!contentType && filename) {
    return true;
  }

  return false;
};

// Check if document can be viewed using Google Docs Viewer or other methods
const isDocumentViewable = (contentType: string, filename?: string): boolean => {
  const fileExtension = filename?.split('.').pop()?.toLowerCase() || '';
  
  // Microsoft Office formats (modern)
  const modernOfficeTypes = [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  ];
  
  // Microsoft Office formats (legacy)
  const legacyOfficeTypes = [
    'application/msword', // .doc
    'application/vnd.ms-excel', // .xls
    'application/vnd.ms-powerpoint', // .ppt
  ];
  
  // PDF
  const pdfTypes = ['application/pdf'];
  
  // Text formats
  const textTypes = [
    'text/plain', // .txt
    'text/rtf', // .rtf
    'text/csv', // .csv
    'application/rtf'
  ];
  
  // OpenDocument formats
  const openDocumentTypes = [
    'application/vnd.oasis.opendocument.text', // .odt
    'application/vnd.oasis.opendocument.spreadsheet', // .ods
    'application/vnd.oasis.opendocument.presentation', // .odp
  ];
  
  // Check by content type
  if ([...modernOfficeTypes, ...legacyOfficeTypes, ...pdfTypes, ...textTypes, ...openDocumentTypes].includes(contentType)) {
    return true;
  }
  
  // Check by file extension (fallback for when content type is not reliable)
  const viewableExtensions = [
    // Microsoft Office
    'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
    // PDF
    'pdf',
    // Text
    'txt', 'rtf', 'csv',
    // OpenDocument
    'odt', 'ods', 'odp',
    // Web formats
    'html', 'htm'
  ];
  
  if (viewableExtensions.includes(fileExtension)) {
    return true;
  }
  
  // Generic Office document detection
  if (contentType?.includes('officedocument') || 
      contentType?.includes('msword') || 
      contentType?.includes('ms-excel') || 
      contentType?.includes('ms-powerpoint') ||
      contentType?.startsWith('text/')) {
    return true;
  }
  
  return false;
};

// Universal document viewer utility functions with formatting preservation
const getThirdPartyViewerUrl = (fileUrl: string, contentType: string, filename: string): string => {

  // Configure Google Docs Viewer for maximum formatting preservation
  const params = new URLSearchParams({
    url: fileUrl,
    embedded: 'true',
    chrome: 'false', // Remove chrome for clean view
    a: 'v', // View mode (not edit)
    pagenumber: '1', // Start at first page
    dov: '1', // Document overview
    pid: 'bl' // Print layout mode for proper formatting
  });

  // Add document-type specific parameters for formatting preservation
  const fileExtension = filename?.split('.').pop()?.toLowerCase() || '';
  
  // For presentations, ensure slide layout is preserved
  if (contentType?.includes('presentation') || ['ppt', 'pptx'].includes(fileExtension)) {
    params.set('rm', 'minimal'); // Minimal interface for presentations
    params.set('view', 'fitw'); // Fit width to preserve slide aspect ratio
  }
  
  // For spreadsheets, preserve table formatting
  if (contentType?.includes('spreadsheet') || ['xls', 'xlsx'].includes(fileExtension)) {
    params.set('gridlines', '1'); // Show gridlines
    params.set('fvid', '0'); // Full view
    params.set('rm', 'demo'); // Demo mode for better formatting
  }
  
  // For word processing documents, ensure page layout
  if (contentType?.includes('document') || ['doc', 'docx', 'odt', 'rtf'].includes(fileExtension)) {
    params.set('rm', 'minimal'); // Clean interface
    params.set('view', 'fitw'); // Fit width while preserving page layout
    params.set('pli', '1'); // Print layout view
  }

  const viewerUrl = `https://docs.google.com/gview?${params.toString()}`;

  return viewerUrl;
};

const shouldUseWordViewer = (contentType: string, filename: string): boolean => {
  // Use Mammoth.js for .docx files (better formatting than Google Docs Viewer for our use case)
  return (
    contentType?.includes('wordprocessingml.document') ||
    filename?.match(/\.docx$/i) !== null
  );
};

const shouldUseThirdPartyViewer = (materialType?: string, contentType?: string, filename?: string): boolean => {
  // Don't use third-party viewer for external URLs - they should be displayed directly
  if (materialType === 'externalurl') {
    return false;
  }

  // Don't use third-party viewer for PDFs - use direct iframe instead for better compatibility
  if (contentType === 'application/pdf' || filename?.toLowerCase().endsWith('.pdf')) {
    return false;
  }

  // Don't use third-party viewer for PowerPoint files - Google Docs Viewer needs a public URL
  if (contentType?.includes('ms-powerpoint') ||
      contentType?.includes('presentationml.presentation') ||
      filename?.toLowerCase().endsWith('.ppt') ||
      filename?.toLowerCase().endsWith('.pptx')) {
    return false;
  }

  // Enable third-party viewer for document types that benefit from it
  // We'll try the third-party viewer first, and fall back to internal viewer if it fails

  const fileContentType = contentType || '';
  const fileName = filename || '';
  const fileExtension = fileName.split('.').pop()?.toLowerCase() || '';

  // Enable for common document formats (excluding PDFs and PowerPoint)
  const supportedTypes = [
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
    'application/rtf'
  ];

  const supportedExtensions = ['doc', 'docx', 'xls', 'xlsx', 'txt', 'rtf'];

  return supportedTypes.includes(fileContentType) || supportedExtensions.includes(fileExtension);
  
  // Commented out until we solve the URL accessibility issue:
  /*
  // Don't use third-party viewer for .docx files (use WordDocumentViewer instead)
  if (shouldUseWordViewer(contentType, filename)) {
    return false;
  }
  
  // Don't use third-party viewer for files that browsers can handle natively
  if (contentType?.startsWith('image/') || 
      contentType?.startsWith('video/') || 
      contentType?.startsWith('audio/') ||
      contentType?.startsWith('text/html')) {
    return false;
  }
  
  // Use Google Docs Viewer for other document types
  return isDocumentViewable(contentType, filename);
  */
};

// Document Viewer Container with Formatting Preservation
interface DocumentViewerContainerProps {
  src: string;
  material: Material;
  isLoading: boolean;
  onDownload: () => void;
  isDownloading: boolean;
  onLoad?: () => void;
  onError: () => void;
}

function DocumentViewerContainer({
  src,
  material,
  isLoading,
  onDownload,
  isDownloading,
  onLoad,
  onError
}: DocumentViewerContainerProps) {
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [zoom, setZoom] = useState(100);
  
  const fileExtension = (material.filename || material.name)?.split('.').pop()?.toLowerCase() || '';
  const contentType = material.content_type || '';
  
  // Determine document type for formatting optimization
  const isPresentation = contentType?.includes('presentation') || ['ppt', 'pptx'].includes(fileExtension);
  const isSpreadsheet = contentType?.includes('spreadsheet') || ['xls', 'xlsx'].includes(fileExtension);
  const isWordDoc = contentType?.includes('document') || ['doc', 'docx', 'odt', 'rtf'].includes(fileExtension);
  const isPDF = contentType === 'application/pdf' || fileExtension === 'pdf';
  
  // Get document-specific styling
  const getDocumentContainerClass = () => {
    let baseClass = "w-full h-full border-0 bg-[var(--card)]";
    
    // Ensure proper aspect ratios and formatting preservation
    if (isPresentation) {
      // Presentations: maintain slide aspect ratio
      baseClass += " aspect-[16/9] max-h-full object-contain";
    } else if (isWordDoc || isPDF) {
      // Word docs and PDFs: letter format (8.5:11 ratio)
      baseClass += " aspect-[8.5/11] max-w-full max-h-full mx-auto";
    } else if (isSpreadsheet) {
      // Spreadsheets: full width/height to show table structure
      baseClass += " min-h-full";
    }
    
    return baseClass;
  };

  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev + 25, 200));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev - 25, 50));
  };

  const handleResetZoom = () => {
    setZoom(100);
  };

  return (
    <div className="h-full relative flex flex-col">
      {/* Document Controls */}
      <div className="absolute top-2 right-2 z-10 flex items-center gap-2 bg-black/80 text-white rounded-lg p-2 opacity-0 hover:opacity-100 transition-opacity">
        <button
          onClick={handleZoomOut}
          disabled={zoom <= 50}
          className="p-1 hover:bg-[var(--card)]/20 rounded disabled:opacity-50"
          title="Zoom out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-xs font-medium min-w-[3rem] text-center">{zoom}%</span>
        <button
          onClick={handleZoomIn}
          disabled={zoom >= 200}
          className="p-1 hover:bg-[var(--card)]/20 rounded disabled:opacity-50"
          title="Zoom in"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={handleResetZoom}
          className="p-1 hover:bg-[var(--card)]/20 rounded"
          title="Reset zoom"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-[var(--card)]/40 mx-1"></div>
        <button
          onClick={onDownload}
          disabled={isDownloading}
          className="p-1 hover:bg-[var(--card)]/20 rounded disabled:opacity-50"
          title="Download file"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>

      {/* Document Viewer */}
      <div 
        className="flex-1 overflow-auto bg-[var(--muted)] flex items-center justify-center p-4"
        style={{ backgroundColor: isWordDoc || isPDF ? '#f5f5f5' : 'white' }}
      >
        <div 
          className="relative bg-[var(--card)] shadow-lg"
          style={{ 
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'center center',
            minHeight: isWordDoc || isPDF ? '11in' : 'auto',
            width: isWordDoc || isPDF ? '8.5in' : '100%',
            maxWidth: '100%'
          }}
        >
          <iframe
            src={src}
            className={getDocumentContainerClass()}
            title={`Document Viewer - ${material.name}`}
            onLoad={() => {
              setIframeLoaded(true);
              onLoad?.();
            }}
            onError={onError}
            allow="fullscreen"
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            style={{
              width: '100%',
              height: isWordDoc || isPDF ? '11in' : '100%',
              minHeight: isWordDoc || isPDF ? '11in' : '600px'
            }}
          />
          
          {/* Loading overlay */}
          {(isLoading || !iframeLoaded) && (
            <div className="absolute inset-0 flex items-center justify-center bg-[var(--card)]/95 z-10">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)] mx-auto mb-4"></div>
                <p className="text-[var(--secondary-color)]">Loading document with original formatting...</p>
                <p className="text-[var(--secondary-color)] text-sm mt-2 opacity-75">
                  {material.name} • {isWordDoc ? 'Letter Format' : isPresentation ? 'Slide Format' : isSpreadsheet ? 'Table Format' : 'Original Format'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Format Information */}
      <div className="absolute bottom-2 left-2 bg-black/80 text-white text-xs px-2 py-1 rounded opacity-75">
        {isWordDoc && '📄 Letter Format (8.5″ × 11″)'}
        {isPresentation && '📊 Slide Format (16:9)'}  
        {isSpreadsheet && '📋 Table Format'}
        {isPDF && '📄 PDF Format'}
        {!isWordDoc && !isPresentation && !isSpreadsheet && !isPDF && '📄 Original Format'}
      </div>
    </div>
  );
}

export function MaterialViewer({ material, classId, isOpen, onClose, onOpenLinkedMaterial, modalDepth = 0, completionRequirement, onMarkAsDone, isMarkingDone }: MaterialViewerProps) {
  const [viewUrl, setViewUrl] = useState<string>('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [useThirdPartyViewer, setUseThirdPartyViewer] = useState(false);
  const [thirdPartyViewerUrl, setThirdPartyViewerUrl] = useState('');
  const [useWordViewer, setUseWordViewer] = useState(false);
  const [pageContent, setPageContent] = useState<{ title: string; body: string } | null>(null);
  const [contentIframeLoaded, setContentIframeLoaded] = useState(false);
  const [officePreviewUrl, setOfficePreviewUrl] = useState<string>('');
  const pageContentRef = React.useRef<HTMLDivElement>(null);

  // Handle clicks on links within page content to intercept Canvas file downloads
  const handlePageContentClick = useCallback(async (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const link = target.closest('a');

    if (!link) return;

    const href = link.getAttribute('href') || '';
    const dataApiEndpoint = link.getAttribute('data-api-endpoint') || '';

    // Check if this is a Canvas file link
    const isCanvasFileLink = href.includes('/files/') ||
                             href.includes('/download') ||
                             link.classList.contains('instructure_file_link') ||
                             dataApiEndpoint.includes('/files/');

    if (isCanvasFileLink) {
      e.preventDefault();
      e.stopPropagation();

      // Extract file ID from the URL or data-api-endpoint
      // URLs look like: /courses/123/files/456/download or /files/456?verifier=...
      // data-api-endpoint looks like: /api/v1/courses/123/files/456
      let fileId: string | null = null;

      // Try to extract from data-api-endpoint first (most reliable)
      const apiMatch = dataApiEndpoint.match(/\/files\/(\d+)/);
      if (apiMatch) {
        fileId = apiMatch[1];
      }

      // Try to extract from href
      if (!fileId) {
        const hrefMatch = href.match(/\/files\/(\d+)/);
        if (hrefMatch) {
          fileId = hrefMatch[1];
        }
      }

      // Extract filename from link text or title
      const filename = link.getAttribute('title') || link.textContent?.trim() || 'download';

      if (fileId) {
        try {

          // Set loading state and add loading class to link
          setDownloadingFileId(fileId);
          link.classList.add('downloading');

          // Use our backend API to download with proper Canvas authentication
          const blob = await downloadMaterialFile(classId, fileId);

          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
        } catch (err) {
          console.error('Failed to download file via API:', err);
          // Fallback to opening Canvas URL in new tab
          if (href) {
            window.open(href, '_blank', 'noopener,noreferrer');
          }
        } finally {
          // Clear loading state
          setDownloadingFileId(null);
          link.classList.remove('downloading');
        }
      } else {
        // Couldn't extract file ID, open in new tab
        console.warn('Could not extract file ID from link:', href);
        if (href) {
          window.open(href, '_blank', 'noopener,noreferrer');
        }
      }
    }
  }, [classId]);

  // Process HTML content to add download indicators to file links
  const processPageContentWithDownloadIndicators = useCallback((html: string): string => {
    // Create a temporary DOM element to parse the HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Convert Canvas media iframes to fallback content - these iframes break outside Canvas
    const iframes = doc.querySelectorAll('iframe');
    iframes.forEach(iframe => {
      const src = iframe.getAttribute('src') || '';
      const mediaId = iframe.getAttribute('data-media-id') || '';
      const isCanvasMedia = src.includes('media_objects_iframe') || src.includes('media_attachments_iframe') || mediaId;
      const isCanvasIframe = src.includes('instructure.com') || src.includes('/courses/');

      if (isCanvasMedia || isCanvasIframe) {
        // The backend should convert media iframes to <video> tags, but as a fallback
        // replace any remaining Canvas iframes with a link to open in Canvas directly
        const wrapper = doc.createElement('div');
        wrapper.style.cssText = 'background: var(--muted, #f3f4f6); border-radius: 8px; padding: 16px; text-align: center; margin: 16px 0;';

        const title = iframe.getAttribute('title') || 'Embedded content';
        const label = doc.createElement('p');
        label.style.cssText = 'margin: 0; color: var(--text-tertiary, #6b7280); font-size: 14px;';
        label.textContent = title;
        wrapper.appendChild(label);

        if (src) {
          const link = doc.createElement('a');
          link.href = src;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.style.cssText = 'color: var(--glide-blue, #2563eb); font-size: 13px; margin-top: 4px; display: inline-block;';
          link.textContent = 'Open in Canvas';
          wrapper.appendChild(link);
        }

        iframe.replaceWith(wrapper);
      }
    });

    // Find all links that are file downloads
    const links = doc.querySelectorAll('a');
    links.forEach(link => {
      const href = link.getAttribute('href') || '';
      const dataApiEndpoint = link.getAttribute('data-api-endpoint') || '';

      const isFileLink = href.includes('/files/') ||
                         href.includes('/download') ||
                         link.classList.contains('instructure_file_link') ||
                         dataApiEndpoint.includes('/files/');

      if (isFileLink) {
        // Add download indicator class and icon
        link.classList.add('downloadable-file-link');

        // Add download icon SVG after the link text
        const downloadIcon = doc.createElement('span');
        downloadIcon.className = 'download-indicator';
        downloadIcon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-left:6px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;
        link.appendChild(downloadIcon);
      }
    });

    return doc.body.innerHTML;
  }, []);

  const loadViewUrl = useCallback(async () => {
    try {
      setIsLoading(true);
      setError('');
      setUseThirdPartyViewer(false);
      setThirdPartyViewerUrl('');
      setUseWordViewer(false);
      setPageContent(null);
      setContentIframeLoaded(false);
      setOfficePreviewUrl('');

      // Handle Canvas page type materials
      if (material.type === 'page') {
        try {
          const pageUrlOrId = material.page_url || material.id.toString();
          const response = await getPageContent(classId, pageUrlOrId);
          if (response && response.body) {
            // Process HTML to add download indicators to file links
            const processedBody = processPageContentWithDownloadIndicators(response.body);
            setPageContent({
              title: response.title || material.name,
              body: processedBody
            });
          } else {
            setError('Page content not available');
          }
        } catch (pageError) {
          console.error('Error loading page content:', pageError);
          setError('Failed to load page content');
        }
        setIsLoading(false);
        return;
      }

      // Handle external URL materials - load them through our backend to get HTML content
      if (material.type === 'externalurl' && material.external_url) {
        // For external URLs, we'll load them through our view endpoint to get the HTML content
        let url;
        if (material.name?.toLowerCase().includes('syllabus')) {
          url = await getSyllabusViewUrl(classId);
        } else {
          url = await getMaterialViewUrl(classId, material.id.toString());
        }
        setViewUrl(url);
        setIsLoading(false);
        return;
      }

      // Check file type and determine which viewer to use
      const contentType = material.content_type || '';
      const filename = material.filename || material.name || '';

      // Check if this is an office file that needs Canvas preview
      const isOfficeFile = contentType?.includes('officedocument') ||
        contentType?.includes('msword') ||
        contentType?.includes('ms-excel') ||
        contentType?.includes('ms-powerpoint') ||
        /\.(pptx?|docx?|xlsx?)$/i.test(filename);

      if (shouldUseWordViewer(contentType, filename)) {
        // Use WordDocumentViewer for .docx files
        try {
          let internalUrl;
          if (material.type === 'syllabus') {
            internalUrl = await getSyllabusViewUrl(classId);
          } else {
            internalUrl = await getMaterialViewUrl(classId, material.id.toString());
          }

          setViewUrl(internalUrl);
          setUseWordViewer(true);

        } catch (internalError) {
          console.warn('Internal URL failed for Word document:', internalError);
          setError('Failed to load Word document');
        }
      } else if (isOfficeFile && material.type !== 'syllabus') {
        // Use Canvas public_url + Google Docs Viewer for office files
        try {
          const previewData = await getMaterialPreviewUrl(classId, material.id.toString());
          if (previewData?.previewUrl) {
            setOfficePreviewUrl(previewData.previewUrl);
            // Also set viewUrl as fallback for download
            const internalUrl = await getMaterialViewUrl(classId, material.id.toString());
            setViewUrl(internalUrl);
          } else {
            // Fallback to internal viewer
            const url = await getMaterialViewUrl(classId, material.id.toString());
            setViewUrl(url);
          }
        } catch (previewError) {
          console.warn('Preview URL failed, falling back:', previewError);
          // Fallback to internal viewer
          const url = await getMaterialViewUrl(classId, material.id.toString());
          setViewUrl(url);
        }
      } else if (shouldUseThirdPartyViewer(material.type, material.content_type, material.filename || material.name)) {
        try {
          // First try to get our internal view URL
          let internalUrl;
          if (material.type === 'syllabus') {
            internalUrl = await getSyllabusViewUrl(classId);
          } else {
            internalUrl = await getMaterialViewUrl(classId, material.id.toString());
          }

          // Always use our internal URL - Canvas URLs require authentication that
          // third-party viewers (like Google Docs) cannot provide
          const urlForViewer = internalUrl;

          // Create third-party viewer URL
          const thirdPartyUrl = getThirdPartyViewerUrl(urlForViewer, contentType, filename);
          setThirdPartyViewerUrl(thirdPartyUrl);
          setUseThirdPartyViewer(true);
          setViewUrl(internalUrl); // Keep internal URL as fallback

        } catch (internalError) {
          console.warn('Internal URL failed, trying direct third-party viewer:', internalError);
          // If internal URL fails, we can't use third-party viewers (they need a public URL)
          setError('Failed to load content for viewing');
        }
      } else {
        // Use internal viewer for other file types
        let url;
        if (material.type === 'syllabus') {
          url = await getSyllabusViewUrl(classId);
        } else {
          url = await getMaterialViewUrl(classId, material.id.toString());
        }
        setViewUrl(url);
      }
    } catch (error) {
      console.error('Failed to get view URL:', error);
      setError('Failed to load content for viewing');
    } finally {
      setIsLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, material.id, material.type, material.content_type, material.filename, material.name, material.external_url, processPageContentWithDownloadIndicators]);

  useEffect(() => {
    if (isOpen && material && canViewInBrowser(material.content_type || '', material.mime_class || '', material.type, material.filename || material.name)) {
      loadViewUrl();
    }
  }, [isOpen, material, loadViewUrl]);

  // Message listener for iframe communication
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Security check - you might want to add origin validation
      if (event.data?.type === 'OPEN_MATERIAL' && onOpenLinkedMaterial) {
        const { materialId, materialName } = event.data;
        onOpenLinkedMaterial(materialId, materialName);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onOpenLinkedMaterial]);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);



  const handleDownload = async () => {
    // For external URLs, open in new tab instead of downloading
    if (material.type === 'externalurl' && material.external_url) {
      window.open(material.external_url, '_blank', 'noopener,noreferrer');
      return;
    }

    try {
      setIsDownloading(true);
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
      setIsDownloading(false);
    }
  };

  if (!isOpen) return null;

  const contentType = material.content_type || '';
  const mimeClass = material.mime_class || '';

  // Calculate z-index based on modal depth (base z-index 50, increment by 10 for each layer)
  const zIndex = 50 + (modalDepth * 10);

  return (
    <div
      className="fixed inset-0 backdrop-blur-sm bg-black/30 flex items-center justify-center p-4"
      style={{ zIndex }}
      data-testid="material-viewer-modal"
    >
      <div className={`bg-[var(--card)] rounded-lg shadow-xl w-full flex flex-col relative ${
        contentType === 'application/pdf' || material.type === 'externalurl'
          ? 'max-w-7xl max-h-[95vh]' // Larger for PDFs and external URLs
          : 'max-w-6xl max-h-[90vh]'  // Standard for other content
      }`}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)]" data-testid="material-viewer-header">
          {/* Mobile: download on left */}
          {!error && canViewInBrowser(contentType, mimeClass, material.type, material.filename || material.name) && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="sm:hidden p-2 rounded-full active:bg-[var(--muted)] transition-colors disabled:opacity-50"
              aria-label={material.type === 'externalurl' ? 'Open link' : 'Download'}
            >
              {material.type === 'externalurl' ? (
                <ExternalLink className="w-5 h-5 text-[var(--text-secondary)]" />
              ) : (
                <Download className="w-5 h-5 text-[var(--text-secondary)]" />
              )}
            </button>
          )}

          {/* Desktop: title */}
          <div className="hidden sm:flex items-center space-x-3">
            {getFileIcon(contentType, mimeClass)}
            <div>
              <h3 className="text-lg font-semibold text-[var(--primary-color)] truncate">
                {material.name}
              </h3>
              {material.size && (
                <p className="text-sm text-[var(--secondary-color)]">
                  {formatFileSize(material.size)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* Desktop: download button */}
            {!error && canViewInBrowser(contentType, mimeClass, material.type, material.filename || material.name) && (
              <button
                type="button"
                onClick={handleDownload}
                disabled={isDownloading}
                className="hidden sm:flex items-center px-3 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {material.type === 'externalurl' ? (
                  <>
                    <ExternalLink className="w-4 h-4 mr-1" />
                    Open Link
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-1" />
                    {isDownloading ? 'Downloading...' : 'Download'}
                  </>
                )}
              </button>
            )}
            {/* Mobile: X on right */}
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-2 rounded-full active:bg-[var(--muted)] transition-colors"
              aria-label="Close viewer"
              data-testid="material-viewer-close-mobile"
            >
              <X className="w-5 h-5 text-[var(--text-secondary)]" />
            </button>
            {/* Desktop: close */}
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:block p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              title="Close viewer"
              data-testid="material-viewer-close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto">
          {error ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-red-500 mb-2">
                  <ExternalLink className="w-12 h-12 mx-auto" />
                </div>
                <p className="text-[var(--secondary-color)]">{error}</p>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="mt-4 flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 mx-auto cursor-pointer"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {isDownloading ? 'Downloading...' : 'Download File'}
                </button>
              </div>
            </div>
          ) : !canViewInBrowser(contentType, mimeClass, material.type, material.filename || material.name) ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="text-[var(--secondary-color)] mb-4">
                  {getFileIcon(contentType, mimeClass)}
                </div>
                <p className="text-[var(--secondary-color)] mb-4">
                  This file type is not supported for preview.
                </p>
                <p className="text-[var(--secondary-color)] mb-4 text-sm opacity-75">
                  Please download the file to view its contents.
                </p>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 mx-auto cursor-pointer"
                >
                  <Download className="w-4 h-4 mr-2" />
                  {isDownloading ? 'Downloading...' : 'Download File'}
                </button>
              </div>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)] mx-auto mb-4"></div>
                <p className="text-[var(--secondary-color)]">Loading document viewer...</p>
                <p className="text-[var(--secondary-color)] text-sm mt-2 opacity-75">Preparing {material.name} for viewing</p>
              </div>
            </div>
          ) : (
            <div className="h-full relative">
              {/* Loading overlay for iframe content */}
              {!contentIframeLoaded && viewUrl && !useWordViewer && !pageContent && !(material.type === 'syllabus' && material.content) && !(mimeClass === 'image' || contentType?.startsWith('image/')) && !(mimeClass === 'video' || contentType?.startsWith('video/')) && !(mimeClass === 'audio' || contentType?.startsWith('audio/')) && !((contentType?.includes('officedocument') || contentType?.includes('msword') || contentType?.includes('ms-excel') || contentType?.includes('ms-powerpoint')) && !officePreviewUrl) && (
                <div className="absolute inset-0 flex items-center justify-center bg-[var(--card)] z-10">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)] mx-auto mb-4"></div>
                    <p className="text-[var(--secondary-color)]">Loading...</p>
                  </div>
                </div>
              )}
              {/* Universal Document Viewer with Formatting Preservation */}
              {useThirdPartyViewer && thirdPartyViewerUrl ? (
                <DocumentViewerContainer
                  src={thirdPartyViewerUrl}
                  material={material}
                  isLoading={isLoading}
                  onDownload={handleDownload}
                  isDownloading={isDownloading}
                  onLoad={() => setContentIframeLoaded(true)}
                  onError={() => {
                    console.warn('Google Docs Viewer failed for:', material.name);
                    setError('Document viewer failed to load. Please try downloading the file.');
                    setUseThirdPartyViewer(false);
                  }}
                />
              ) : useWordViewer && viewUrl ? (
                <WordDocumentViewer
                  fileUrl={viewUrl}
                  fileName={material.name}
                  onDownload={handleDownload}
                  isDownloading={isDownloading}
                  onOpenLinkedMaterial={onOpenLinkedMaterial}
                />
              ) : material.type === 'page' && pageContent ? (
                // Render Canvas page content with click handler for file downloads
                <div
                  ref={pageContentRef}
                  className="w-full h-full overflow-auto bg-[var(--card)]"
                  onClick={handlePageContentClick}
                >
                  {/* Styles for downloadable file links */}
                  <style>{`
                    .downloadable-file-link {
                      display: inline-flex;
                      align-items: center;
                      background-color: #f0f7ff;
                      padding: 4px 10px;
                      border-radius: 6px;
                      border: 1px solid #d0e3ff;
                      text-decoration: none !important;
                      transition: all 0.15s ease;
                      position: relative;
                    }
                    .downloadable-file-link:hover {
                      background-color: #e0efff;
                      border-color: #2563eb;
                    }
                    .downloadable-file-link.downloading {
                      background-color: #e0efff;
                      border-color: #2563eb;
                      pointer-events: none;
                      opacity: 0.8;
                    }
                    .downloadable-file-link.downloading .download-indicator svg {
                      animation: spin 1s linear infinite;
                    }
                    @keyframes spin {
                      from { transform: rotate(0deg); }
                      to { transform: rotate(360deg); }
                    }
                    .download-indicator {
                      color: #2563eb;
                      flex-shrink: 0;
                    }
                  `}</style>
                  <div className="p-8 max-w-4xl mx-auto">
                    <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-6 pb-4 border-b border-[var(--border)]">
                      {pageContent.title}
                    </h1>
                    {/* Page HTML content rendered from Canvas API (pre-processed by processPageContentWithDownloadIndicators) */}
                    <div
                      className="prose prose-lg max-w-none text-[var(--text-primary)] leading-relaxed
                        prose-headings:text-[var(--text-primary)] prose-headings:font-semibold
                        prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline
                        prose-a:cursor-pointer
                        prose-img:rounded-lg prose-img:shadow-md
                        prose-table:border-collapse prose-td:border prose-td:border-[var(--border)] prose-td:p-2
                        prose-th:border prose-th:border-[var(--border)] prose-th:p-2 prose-th:bg-[var(--muted)]"
                      dangerouslySetInnerHTML={{ __html: pageContent.body }}
                    />
                    {completionRequirement && (
                      <div className="mt-8 pt-6 border-t border-[var(--border)]">
                        {completionRequirement.completed ? (
                          <div className="flex items-center gap-2 text-emerald-500">
                            <CheckCircle2 className="w-5 h-5" />
                            <span className="text-sm font-medium">Marked as done</span>
                          </div>
                        ) : completionRequirement.type === 'must_mark_done' && onMarkAsDone ? (
                          <button
                            onClick={onMarkAsDone}
                            disabled={isMarkingDone}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--glide-blue)] text-white text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                          >
                            {isMarkingDone ? (
                              <Circle className="w-4 h-4 animate-pulse" />
                            ) : (
                              <Circle className="w-4 h-4" />
                            )}
                            Mark as done
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              ) : material.type === 'syllabus' ? (
                (() => {
                  // Check if we have HTML content to render directly
                  if (material.content && material.content.trim().startsWith('<')) {
                    // Render the HTML content directly so users can see the actual syllabus content
                    return (
                      <div className="w-full h-full overflow-auto bg-[var(--card)]">
                        <div className="p-8 max-w-4xl mx-auto">
                          <div
                            className="prose prose-lg max-w-none text-[var(--text-primary)] leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: material.content }}
                          />
                        </div>
                      </div>
                    );
                  } else if (viewUrl) {
                    // Fallback to iframe for non-HTML content
                    return (
                      <iframe
                        src={viewUrl}
                        className="w-full h-full border-0"
                        title="Course Syllabus"
                      />
                    );
                  } else {
                    // No content available
                    return (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-secondary)]">
                        <p>No syllabus content available</p>
                      </div>
                    );
                  }
                })()
              ) : material.type === 'externalurl' && viewUrl ? (
                // Display external URL content in iframe with improved height
                <div className="w-full h-full min-h-[80vh]">
                  <iframe
                    src={viewUrl}
                    className="w-full h-full border-0 min-h-[80vh]"
                    title={material.name}
                    sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
                    onLoad={() => setContentIframeLoaded(true)}
                  />
                </div>
              ) : material.type === 'externalurl' && material.external_url ? (
                // Fallback for external URLs without viewUrl
                <div className="h-full flex items-center justify-center p-8">
                  <div className="text-center max-w-md">
                    <div className="mb-6">
                      <div className="w-16 h-16 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </div>
                      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">External Link</h3>
                      <p className="text-[var(--text-secondary)] mb-4">
                        This is an external resource hosted on another website.
                      </p>
                      <p className="text-sm text-[var(--text-secondary)] mb-6 break-all">
                        {material.external_url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.open(material.external_url, '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center px-6 py-3 bg-[var(--glide-blue)] text-white font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors cursor-pointer"
                    >
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Visit Site
                    </button>
                  </div>
                </div>
              ) : null}

              {(mimeClass === 'image' || contentType?.startsWith('image/')) && viewUrl && (
                <div className="flex items-center justify-center h-full p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={viewUrl}
                    alt={material.name || 'Material image'}
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
              )}
              {(mimeClass === 'video' || contentType?.startsWith('video/')) && viewUrl && (
                <div className="h-full p-4 flex items-center justify-center">
                  <VideoPlayer
                    src={viewUrl}
                    title={material.name}
                    onDownload={handleDownload}
                    className="w-full h-full max-h-[80vh]"
                  />
                </div>
              )}
              {(mimeClass === 'audio' || contentType?.startsWith('audio/')) && viewUrl && (
                <div className="flex items-center justify-center h-full p-4">
                  <audio
                    src={viewUrl}
                    controls
                    className="w-full max-w-md"
                  >
                    Your browser does not support the audio tag.
                  </audio>
                </div>
              )}
              {contentType?.startsWith('text/') && material.type !== 'syllabus' && viewUrl && (
                <iframe
                  src={viewUrl}
                  className="w-full h-full border-0"
                  title={material.name}
                  onLoad={() => setContentIframeLoaded(true)}
                />
              )}
              {/* PDF and plain text - render directly in iframe (browsers handle these natively) */}
              {!useThirdPartyViewer && (contentType === 'application/pdf' || contentType === 'text/plain') && viewUrl && (
                <div className={`w-full h-full ${contentType === 'application/pdf' ? 'min-h-[80vh]' : ''}`}>
                  <iframe
                    src={viewUrl}
                    className={`w-full h-full border-0 ${contentType === 'application/pdf' ? 'min-h-[80vh]' : ''}`}
                    title={material.name}
                    onLoad={() => setContentIframeLoaded(true)}
                  />
                </div>
              )}
              {/* Office formats (PPTX, DOC, XLS, etc.) - use Canvas preview or download card */}
              {!useThirdPartyViewer && !useWordViewer && (contentType?.includes('officedocument') ||
                contentType?.includes('msword') ||
                contentType?.includes('ms-excel') ||
                contentType?.includes('ms-powerpoint')) && viewUrl && (
                officePreviewUrl ? (
                  <div className="w-full h-full min-h-[80vh]">
                    <iframe
                      src={officePreviewUrl}
                      className="w-full h-full border-0 min-h-[80vh]"
                      title={material.name}
                      onLoad={() => setContentIframeLoaded(true)}
                      sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-full p-8">
                    <div className="text-center max-w-sm">
                      <div className="w-16 h-16 mx-auto mb-4 bg-[var(--muted)] rounded-2xl flex items-center justify-center">
                        {getFileIcon(contentType, mimeClass)}
                      </div>
                      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-1">{material.name}</h3>
                      {material.size && (
                        <p className="text-sm text-[var(--text-secondary)] mb-6">{formatFileSize(material.size)}</p>
                      )}
                      <p className="text-sm text-[var(--text-secondary)] mb-6">
                        This file type can&apos;t be previewed in the browser.
                      </p>
                      <button
                        type="button"
                        onClick={handleDownload}
                        disabled={isDownloading}
                        className="inline-flex items-center px-5 py-2.5 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        {isDownloading ? 'Downloading...' : 'Download to View'}
                      </button>
                    </div>
                  </div>
                )
              )}
              {/* Fallback for any other file types - try to display in iframe */}
              {!useThirdPartyViewer && !useWordViewer &&
               material.type !== 'syllabus' &&
               material.type !== 'externalurl' &&
               !contentType?.startsWith('image/') &&
               !contentType?.startsWith('video/') &&
               !contentType?.startsWith('audio/') &&
               !contentType?.startsWith('text/') &&
               !contentType?.includes('officedocument') &&
               !contentType?.includes('msword') &&
               !contentType?.includes('ms-excel') &&
               !contentType?.includes('ms-powerpoint') &&
               contentType !== 'application/pdf' &&
               viewUrl && (
                <div className="h-full flex flex-col">
                  <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-4">
                    <div className="flex">
                      <div className="ml-3">
                        <p className="text-sm text-yellow-700">
                          This file type may not display perfectly in the browser. If you have trouble viewing it, try downloading the file.
                        </p>
                      </div>
                    </div>
                  </div>
                  <iframe
                    src={viewUrl}
                    className="flex-1 w-full border-0"
                    title={material.name}
                    onLoad={() => setContentIframeLoaded(true)}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
