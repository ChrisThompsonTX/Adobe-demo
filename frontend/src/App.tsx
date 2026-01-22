/**
 * @fileoverview Main application component for Smart Redaction Demo.
 * @module App
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import { DocumentUpload } from './components/DocumentUpload';
import { DocumentViewer } from './components/DocumentViewer';
import { RedactionControls } from './components/RedactionControls';
import { BeforeAfterToggle } from './components/BeforeAfterToggle';
import { useRedaction } from './hooks/useRedaction';
import { mapPatternsToPositions } from './utils/positionMapper';
import type { SensitiveDataType, DetectedPattern } from './types';

/**
 * Main application component.
 * 
 * @returns App component
 */
function App() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTypes, setSelectedTypes] = useState<SensitiveDataType[]>(['ssn', 'creditCard', 'email']);
  const [viewMode, setViewMode] = useState<'original' | 'redacted'>('original');
  const [hoveredPattern, setHoveredPattern] = useState<DetectedPattern | null>(null);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.7);
  const [mappedPatterns, setMappedPatterns] = useState<DetectedPattern[]>([]);
  const [isMappingPositions, setIsMappingPositions] = useState(false);

  const {
    analysisResult,
    redactionResult,
    isAnalyzing,
    isRedacting,
    error,
    analyzeDocument,
    redactDocument,
    clearResults,
  } = useRedaction();

  // Map patterns to actual PDF positions when analysis completes
  useEffect(() => {
    if (analysisResult && selectedFile && analysisResult.patterns.length > 0) {
      setIsMappingPositions(true);
      mapPatternsToPositions(selectedFile, analysisResult.patterns)
        .then(mapped => {
          setMappedPatterns(mapped);
          setIsMappingPositions(false);
        })
        .catch(err => {
          console.error('Error mapping positions:', err);
          // Fallback to original patterns
          setMappedPatterns([...analysisResult.patterns]);
          setIsMappingPositions(false);
        });
    } else if (analysisResult && analysisResult.patterns.length === 0) {
      setMappedPatterns([]);
    }
  }, [analysisResult, selectedFile]);

  // Map patterns for redaction result too
  useEffect(() => {
    if (redactionResult && selectedFile && redactionResult.patterns.length > 0) {
      setIsMappingPositions(true);
      mapPatternsToPositions(selectedFile, redactionResult.patterns)
        .then(mapped => {
          setMappedPatterns(mapped);
          setIsMappingPositions(false);
        })
        .catch(err => {
          console.error('Error mapping positions:', err);
          setMappedPatterns([...redactionResult.patterns]);
          setIsMappingPositions(false);
        });
    } else if (redactionResult && redactionResult.patterns.length === 0) {
      setMappedPatterns([]);
    }
  }, [redactionResult, selectedFile]);

  const handleFileSelect = useCallback((file: File) => {
    setSelectedFile(file);
    clearResults();
    setViewMode('original');
  }, [clearResults]);

  const handleAnalyze = useCallback(async () => {
    if (!selectedFile) return;
    await analyzeDocument(selectedFile, selectedTypes, confidenceThreshold);
  }, [selectedFile, selectedTypes, confidenceThreshold, analyzeDocument]);

  const handleRedact = useCallback(async () => {
    if (!selectedFile) return;
    await redactDocument(selectedFile, selectedTypes, confidenceThreshold);
    setViewMode('redacted');
  }, [selectedFile, selectedTypes, confidenceThreshold, redactDocument]);

  const handleExport = useCallback(() => {
    if (!redactionResult?.redactedPdfBase64) return;

    const byteCharacters = atob(redactionResult.redactedPdfBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `redacted-${selectedFile?.name || 'document.pdf'}`;
    link.click();
    URL.revokeObjectURL(url);
  }, [redactionResult, selectedFile]);

  const currentPatterns = useMemo(() => {
    // Use mapped patterns if available, otherwise fall back to original patterns
    if (mappedPatterns.length > 0) {
      return mappedPatterns;
    }
    if (viewMode === 'redacted' && redactionResult) {
      return redactionResult.patterns;
    }
    if (analysisResult) {
      return analysisResult.patterns;
    }
    return [];
  }, [viewMode, redactionResult, analysisResult, mappedPatterns]);

  const currentFile = useMemo(() => {
    if (viewMode === 'redacted' && redactionResult?.redactedPdfBase64) {
      return `data:application/pdf;base64,${redactionResult.redactedPdfBase64}`;
    }
    return selectedFile;
  }, [viewMode, redactionResult, selectedFile]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
      <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Smart Redaction Demo
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                AI-powered document redaction system
        </p>
      </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Adobe</span>
              <div className="w-8 h-8 bg-adobe-red rounded"></div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* File Upload */}
            <DocumentUpload
              onFileSelect={handleFileSelect}
              disabled={isAnalyzing || isRedacting}
            />

            {/* Redaction Controls */}
            {selectedFile && (
              <>
                <RedactionControls
                  selectedTypes={selectedTypes}
                  onSelectionChange={setSelectedTypes}
                  disabled={isAnalyzing || isRedacting}
                />

                {/* Confidence Threshold */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Confidence Threshold: {Math.round(confidenceThreshold * 100)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={confidenceThreshold}
                    onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                    disabled={isAnalyzing || isRedacting}
                    className="w-full"
                  />
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  <button
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || isRedacting || selectedTypes.length === 0}
                    className="w-full px-4 py-3 bg-adobe-red text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isAnalyzing ? 'Analyzing...' : 'Analyze Document'}
                  </button>

                  <button
                    onClick={handleRedact}
                    disabled={isRedacting || isAnalyzing || selectedTypes.length === 0 || !analysisResult}
                    className="w-full px-4 py-3 bg-gray-900 text-white rounded-lg font-semibold hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isRedacting ? 'Redacting...' : 'Redact Document'}
                  </button>

                  {redactionResult && (
                    <button
                      onClick={handleExport}
                      className="w-full px-4 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors"
                    >
                      Export Redacted PDF
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Error Display */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {/* Results Summary */}
            {analysisResult && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-blue-900 mb-2">
                  Analysis Results
                </h3>
                <p className="text-sm text-blue-800">
                  Found {analysisResult.totalCount} sensitive pattern(s)
                </p>
                <div className="mt-2 space-y-1">
                  {Object.entries(analysisResult.countByType).map(([type, count]) => (
                    count > 0 && (
                      <div key={type} className="text-xs text-blue-700">
                        {type}: {count}
                      </div>
                    )
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Side - Document Viewer */}
          <div className="lg:col-span-2">
            {selectedFile ? (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                {/* Viewer Controls */}
                <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                  <BeforeAfterToggle
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                    disabled={!redactionResult}
                  />
                  {hoveredPattern && (
                    <div className="text-sm text-gray-600">
                      <span className="font-semibold">{hoveredPattern.type}:</span>{' '}
                      {hoveredPattern.value} ({Math.round(hoveredPattern.confidence * 100)}%)
                    </div>
                  )}
                </div>

                {/* Document Viewer */}
                <div className="relative" style={{ height: '800px' }} id="viewer-container">
                  <DocumentViewer
                    file={currentFile}
                    patterns={currentPatterns}
                    onPatternHover={setHoveredPattern}
                    scale={1.0}
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
                <p className="text-gray-500">Upload a PDF document to get started</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
