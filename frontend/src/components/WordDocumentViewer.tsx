import React, { useState, useEffect } from 'react';
import mammoth from 'mammoth';
import { Download, FileText, AlertCircle } from 'lucide-react';

interface WordDocumentViewerProps {
  fileUrl: string;
  fileName: string;
  onDownload?: () => void;
  isDownloading?: boolean;
  onOpenLinkedMaterial?: (materialId: string, materialName: string) => void;
}

export function WordDocumentViewer({
  fileUrl,
  fileName, // eslint-disable-line @typescript-eslint/no-unused-vars
  onDownload,
  isDownloading = false,
  onOpenLinkedMaterial
}: WordDocumentViewerProps) {
  const [htmlContent, setHtmlContent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const convertDocxToHtml = async () => {
      try {
        setIsLoading(true);
        setError('');

        // Fetch the .docx file as an ArrayBuffer
        const response = await fetch(fileUrl);
        if (!response.ok) {
          console.error('WordDocumentViewer: Fetch failed with status:', response.status);
          throw new Error(`Failed to fetch document: ${response.status}`);
        }

        const arrayBuffer = await response.arrayBuffer();

        // Convert .docx to HTML using Mammoth.js
        const result = await mammoth.convertToHtml({ arrayBuffer });

        if (result.messages.length > 0) {
          console.warn('WordDocumentViewer: Mammoth conversion warnings:', result.messages);
        }

        setHtmlContent(result.value);
      } catch (err) {
        console.error('Error converting Word document:', err);
        setError(err instanceof Error ? err.message : 'Failed to load document');
      } finally {
        setIsLoading(false);
      }
    };

    if (fileUrl) {
      convertDocxToHtml();
    }
  }, [fileUrl]);

  // Handle clicks on links within the Word document content
  useEffect(() => {
    if (!htmlContent || !onOpenLinkedMaterial) return;

    const handleDocumentClick = (event: Event) => {
      const target = event.target as HTMLElement;
      const link = target.closest('a');
      
      if (link && link.href) {
        // Check if this is a material link (our API endpoints)
        const materialMatch = link.href.match(/\/api\/classes\/(\d+)\/materials\/(\d+)\/view/);
        
        if (materialMatch) {
          event.preventDefault();
          const materialId = materialMatch[2];
          const materialName = link.textContent || 'Document';
          
          onOpenLinkedMaterial(materialId, materialName);
        }
      }
    };

    // Attach event listener to the document content container
    const contentContainer = document.querySelector('[data-testid="word-document-content"]');
    if (contentContainer) {
      contentContainer.addEventListener('click', handleDocumentClick);
      
      return () => {
        contentContainer.removeEventListener('click', handleDocumentClick);
      };
    }
  }, [htmlContent, onOpenLinkedMaterial]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--glide-blue)] mx-auto mb-4"></div>
          <p className="text-[var(--secondary-color)]">Converting Word document...</p>
          <p className="text-[var(--secondary-color)] text-sm mt-2 opacity-75">Preserving original formatting and layout</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-[var(--secondary-color)] mb-4">
            <AlertCircle className="w-12 h-12 mx-auto" />
          </div>
          <p className="text-[var(--secondary-color)] mb-4">
            Failed to load Word document
          </p>
          <p className="text-sm text-[var(--secondary-color)] mb-4 opacity-75">
            {error}
          </p>
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              disabled={isDownloading}
              className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 mx-auto cursor-pointer"
            >
              <Download className="w-4 h-4 mr-2" />
              {isDownloading ? 'Downloading...' : 'Download Document'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!htmlContent) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-[var(--secondary-color)] mb-4">
            <FileText className="w-12 h-12 mx-auto" />
          </div>
          <p className="text-[var(--secondary-color)] mb-4">
            Document appears to be empty
          </p>
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              disabled={isDownloading}
              className="flex items-center px-4 py-2 bg-[var(--glide-blue)] text-white text-sm font-medium rounded-lg hover:bg-[var(--blue-accent-hover)] transition-colors disabled:opacity-50 mx-auto cursor-pointer"
            >
              <Download className="w-4 h-4 mr-2" />
              {isDownloading ? 'Downloading...' : 'Download Document'}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-[var(--muted)]">
      {/* Document Format Indicator */}
      <div className="bg-[var(--glide-blue)] text-white text-xs px-3 py-2 flex items-center justify-center">
        <FileText className="w-3 h-3 mr-2" />
        Word Document • Letter Format (8.5″ × 11″) • Original Formatting Preserved
      </div>

      {/* Document Container with Letter Format */}
      <div className="flex-1 overflow-auto p-8 bg-[var(--muted)] flex items-start justify-center">
        <div 
          className="bg-[var(--card)] shadow-xl border border-[var(--border)]" 
          data-testid="word-document-content"
          dangerouslySetInnerHTML={{ __html: htmlContent }}
          style={{
            width: '8.5in',
            minHeight: '11in',
            padding: '1in',
            margin: '0 auto',
            lineHeight: '1.6',
            fontSize: '12pt',
            fontFamily: '"Times New Roman", Times, serif',
            color: '#000000',
            backgroundColor: '#ffffff'
          }}
        />
      </div>
    </div>
  );
}
