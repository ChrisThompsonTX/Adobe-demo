/**
 * @fileoverview PDF document viewer component.
 * @module components/DocumentViewer
 */

import { useState, useEffect } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import type { DetectedPattern } from '../types';

// Set up PDF.js worker - use local worker file from public folder
// IMPORTANT: Use the worker from react-pdf's bundled pdfjs-dist (5.4.296) to match API version
// This ensures the worker version matches the API version used by react-pdf
pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

interface DocumentViewerProps {
  /** PDF file or base64 string */
  file: File | string | null;
  /** Detected patterns to overlay */
  patterns?: readonly DetectedPattern[];
  /** Callback when a pattern is hovered */
  onPatternHover?: (pattern: DetectedPattern | null) => void;
  /** Scale factor for PDF rendering */
  scale?: number;
}

/**
 * PDF document viewer component with pattern overlay support.
 * 
 * @param props - Component props
 * @returns Document viewer component
 */
export function DocumentViewer({
  file,
  patterns = [],
  onPatternHover,
  scale = 1.0
}: DocumentViewerProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageScale, setPageScale] = useState(scale);

  useEffect(() => {
    setPageScale(scale);
  }, [scale]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setLoading(false);
    setError(null);
  };

  const onDocumentLoadError = (error: Error) => {
    setError(`Failed to load PDF: ${error.message}`);
    setLoading(false);
  };

  const goToPrevPage = () => {
    setPageNumber(prev => Math.max(1, prev - 1));
  };

  const goToNextPage = () => {
    setPageNumber(prev => Math.min(numPages, prev + 1));
  };

  if (!file) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100 rounded-lg">
        <p className="text-gray-500">No document loaded</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full bg-red-50 rounded-lg">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 rounded-lg overflow-hidden">
      {/* Controls */}
      <div className="flex items-center justify-between p-4 bg-white border-b border-gray-200">
        <div className="flex items-center gap-4">
          <button
            onClick={goToPrevPage}
            disabled={pageNumber <= 1}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {pageNumber} of {numPages}
          </span>
          <button
            onClick={goToNextPage}
            disabled={pageNumber >= numPages}
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPageScale(prev => Math.max(0.5, prev - 0.1))}
            className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-sm hover:bg-gray-200"
          >
            -
          </button>
          <span className="text-sm text-gray-600 w-16 text-center">
            {Math.round(pageScale * 100)}%
          </span>
          <button
            onClick={() => setPageScale(prev => Math.min(2.0, prev + 0.1))}
            className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-sm hover:bg-gray-200"
          >
            +
          </button>
        </div>
      </div>

      {/* PDF Viewer */}
      <div className="flex-1 overflow-auto p-4 flex justify-center">
        <div className="relative">
          <Document
            file={file}
            onLoadSuccess={onDocumentLoadSuccess}
            onLoadError={onDocumentLoadError}
            loading={
              <div className="flex items-center justify-center p-8">
                <p className="text-gray-500">Loading PDF...</p>
              </div>
            }
          >
            <Page
              pageNumber={pageNumber}
              scale={pageScale}
              renderTextLayer={true}
              renderAnnotationLayer={true}
            />
          </Document>
          
          {/* Pattern overlay */}
          {patterns.length > 0 && (
            <div
              className="absolute top-0 left-0"
              style={{
                transform: `scale(${pageScale})`,
                transformOrigin: 'top left',
              }}
            >
              {/* Overlay will be rendered by RedactionOverlay component */}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
