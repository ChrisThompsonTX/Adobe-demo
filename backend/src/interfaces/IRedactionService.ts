/**
 * @fileoverview Interface defining contract for document redaction operations.
 * @module interfaces/IRedactionService
 */

import type { RedactionOptions } from '../types/RedactionTypes';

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
   * Validates that a document buffer is supported by this service.
   * 
   * @param documentBuffer - The document content to validate
   * @returns True if the document format is supported
   */
  isSupported(documentBuffer: Buffer): boolean;
}
