/**
 * @fileoverview Custom hook for redaction API calls and state management.
 * @module hooks/useRedaction
 */

import { useState, useCallback } from 'react';
import type { 
  AnalysisResult, 
  RedactionResult, 
  SensitiveDataType 
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

interface UseRedactionReturn {
  /** Current analysis result */
  analysisResult: AnalysisResult | null;
  /** Current redaction result */
  redactionResult: RedactionResult | null;
  /** Loading state for analysis */
  isAnalyzing: boolean;
  /** Loading state for redaction */
  isRedacting: boolean;
  /** Error message if any */
  error: string | null;
  /** Analyze a document */
  analyzeDocument: (file: File, types: SensitiveDataType[], confidenceThreshold?: number) => Promise<void>;
  /** Redact a document */
  redactDocument: (file: File, typesToRedact: SensitiveDataType[], confidenceThreshold?: number, fillColor?: string) => Promise<void>;
  /** Clear all results and errors */
  clearResults: () => void;
}

/**
 * Custom hook for managing redaction operations.
 * 
 * @returns Redaction state and operations
 */
export function useRedaction(): UseRedactionReturn {
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [redactionResult, setRedactionResult] = useState<RedactionResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRedacting, setIsRedacting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzeDocument = useCallback(async (
    file: File,
    types: SensitiveDataType[],
    confidenceThreshold = 0.7
  ) => {
    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('types', JSON.stringify(types));
      formData.append('confidenceThreshold', confidenceThreshold.toString());

      const response = await fetch(`${API_BASE_URL}/api/analyze`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Analysis failed');
      }

      const result: AnalysisResult = await response.json();
      setAnalysisResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
      setAnalysisResult(null);
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  const redactDocument = useCallback(async (
    file: File,
    typesToRedact: SensitiveDataType[],
    confidenceThreshold = 0.7,
    fillColor = '#000000'
  ) => {
    setIsRedacting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('typesToRedact', JSON.stringify(typesToRedact));
      formData.append('confidenceThreshold', confidenceThreshold.toString());
      formData.append('fillColor', fillColor);

      const response = await fetch(`${API_BASE_URL}/api/redact`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Redaction failed');
      }

      const result: RedactionResult = await response.json();
      setRedactionResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error occurred');
      setRedactionResult(null);
    } finally {
      setIsRedacting(false);
    }
  }, []);

  const clearResults = useCallback(() => {
    setAnalysisResult(null);
    setRedactionResult(null);
    setError(null);
  }, []);

  return {
    analysisResult,
    redactionResult,
    isAnalyzing,
    isRedacting,
    error,
    analyzeDocument,
    redactDocument,
    clearResults,
  };
}
