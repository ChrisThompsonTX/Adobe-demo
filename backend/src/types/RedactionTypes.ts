/**
 * @fileoverview Type definitions for redaction operations and results.
 * @module types/RedactionTypes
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
}

/**
 * Options for redaction operations.
 */
export interface RedactionOptions {
  /** The rectangular region to redact */
  readonly region: {
    readonly topLeft: { readonly x: number; readonly y: number };
    readonly bottomRight: { readonly x: number; readonly y: number };
  };
  /** Fill color for redaction (hex format, e.g., "#000000") */
  readonly fillColor?: string;
  /** Page number (1-indexed) to apply redaction to */
  readonly pageNumber?: number;
}

/**
 * Options for smart redaction (pattern-based detection).
 */
export interface SmartRedactionOptions {
  /** Types of sensitive data to detect and redact */
  readonly typesToRedact: readonly SensitiveDataType[];
  /** Minimum confidence threshold (0-1) */
  readonly confidenceThreshold?: number;
  /** Fill color for redaction */
  readonly fillColor?: string;
}

/**
 * Analysis result showing detected patterns without redacting.
 */
export interface AnalysisResult {
  /** Array of detected patterns */
  readonly patterns: readonly DetectedPattern[];
  /** Total count of detected patterns */
  readonly totalCount: number;
  /** Count by type */
  readonly countByType: Readonly<Record<SensitiveDataType, number>>;
}
