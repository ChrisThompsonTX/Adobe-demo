/**
 * @fileoverview Interface defining contract for document redaction operations.
 * @module interfaces/IRedactionService
 */

import type { RedactionOptions, SmartRedactionOptions, RedactionResult } from '../types/RedactionTypes';

/**
 * Interface for document redaction service implementations.
 * 
 * This interface defines the contract that all redaction service implementations
 * must follow, ensuring consistent behavior across different document formats.
 * 
 * @public
 */
export interface IRedactionService {
  /**
   * Redacts a specified region in a document.
   * 
   * @param documentBuffer - The document content as a Buffer
   * @param options - Redaction options including region coordinates
   * @returns Promise resolving to redacted document buffer
   * @throws {Error} If redaction fails due to invalid input or processing error
   * 
   * @example
   * ```typescript
   * const redactedBuffer = await redactionService.redact(documentBuffer, {
   *   region: {
   *     topLeft: { x: 100, y: 200 },
   *     bottomRight: { x: 300, y: 250 }
   *   },
   *   fillColor: '#000000',
   *   pageNumber: 1
   * });
   * ```
   */
  redact(documentBuffer: Buffer, options: RedactionOptions): Promise<Buffer>;

  /**
   * Automatically detects and redacts sensitive patterns in a document.
   * 
   * This method scans the document for sensitive data patterns (SSNs, credit cards,
   * emails, etc.) and automatically redacts them without requiring manual coordinate
   * specification.
   * 
   * @param documentBuffer - The document content as a Buffer
   * @param options - Smart redaction options including types to detect
   * @returns Promise resolving to redaction result with detected patterns
   * @throws {Error} If redaction fails due to invalid input or processing error
   * 
   * @example
   * ```typescript
   * const result = await redactionService.smartRedact(documentBuffer, {
   *   typesToRedact: ['ssn', 'creditCard', 'email'],
   *   confidenceThreshold: 0.8,
   *   fillColor: '#000000'
   * });
   * console.log(`Redacted ${result.patternsRedacted} patterns`);
   * ```
   */
  smartRedact(documentBuffer: Buffer, options: SmartRedactionOptions): Promise<RedactionResult>;

  /**
   * Validates that a document buffer is supported by this service.
   * 
   * @param documentBuffer - The document content to validate
   * @returns True if the document format is supported
   */
  isSupported(documentBuffer: Buffer): boolean;
}
