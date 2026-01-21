/**
 * @fileoverview Shared TypeScript types for frontend.
 * @module types
 */

/**
 * Types of sensitive data that can be detected and redacted.
 */
export type SensitiveDataType = 
  | 'ssn' 
  | 'creditCard' 
  | 'email' 
  | 'phone' 
  | 'bankAccount';

/**
 * Position information for detected patterns in a document.
 */
export interface PatternPosition {
  /** Page number (1-indexed) where the pattern was found */
  readonly page: number;
  /** X coordinate of the top-left corner */
  readonly x: number;
  /** Y coordinate of the top-left corner */
  readonly y: number;
  /** Width of the bounding box */
  readonly width: number;
  /** Height of the bounding box */
  readonly height: number;
}

/**
 * A detected sensitive data pattern in a document.
 */
export interface DetectedPattern {
  /** Type of sensitive data detected */
  readonly type: SensitiveDataType;
  /** The actual text value that was detected */
  readonly value: string;
  /** Confidence score between 0 and 1 */
  readonly confidence: number;
  /** Position information in the document */
  readonly position: PatternPosition;
}

/**
 * Result of an analysis operation.
 */
export interface AnalysisResult {
  /** Array of detected patterns */
  readonly patterns: readonly DetectedPattern[];
  /** Total count of detected patterns */
  readonly totalCount: number;
  /** Count by type */
  readonly countByType: Readonly<Record<SensitiveDataType, number>>;
}

/**
 * Result of a redaction operation.
 */
export interface RedactionResult {
  /** Original document text (before redaction) */
  readonly originalText: string;
  /** Redacted document text (after redaction) */
  readonly redactedText: string;
  /** Array of all detected patterns */
  readonly patterns: readonly DetectedPattern[];
  /** Number of patterns that were redacted */
  readonly patternsRedacted: number;
  /** Base64 encoded redacted PDF */
  readonly redactedPdfBase64: string;
}

/**
 * Color mapping for different sensitive data types.
 */
export const PATTERN_COLORS: Readonly<Record<SensitiveDataType, string>> = {
  ssn: '#FF6B6B',
  creditCard: '#4ECDC4',
  email: '#45B7D1',
  phone: '#96CEB4',
  bankAccount: '#FFEAA7'
};

/**
 * Display labels for sensitive data types.
 */
export const PATTERN_LABELS: Readonly<Record<SensitiveDataType, string>> = {
  ssn: 'SSN',
  creditCard: 'Credit Card',
  email: 'Email',
  phone: 'Phone',
  bankAccount: 'Bank Account'
};
