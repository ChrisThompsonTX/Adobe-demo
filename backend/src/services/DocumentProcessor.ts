/**
 * @fileoverview Higher-level document processor that orchestrates redaction operations.
 * @module services/DocumentProcessor
 */

import type { IRedactionService } from '../interfaces/IRedactionService';
import type { 
  RedactionOptions, 
  SmartRedactionOptions, 
  RedactionResult 
} from '../types/RedactionTypes';
import { RedactionService } from './RedactionService';
import { RedactionError } from './RedactionService';

/**
 * Higher-level document processor that provides a unified interface for
 * document redaction operations.
 * 
 * This class acts as a facade over the redaction service, providing
 * convenient methods for common redaction workflows.
 * 
 * @public
 */
export class DocumentProcessor {
  private readonly redactionService: IRedactionService;

  /**
   * Creates a new instance of DocumentProcessor.
   * 
   * @param redactionService - Optional redaction service instance. If not provided,
   *                          a new RedactionService will be created.
   */
  constructor(redactionService?: IRedactionService) {
    this.redactionService = redactionService ?? new RedactionService();
  }

  /**
   * Performs coordinate-based redaction on a document.
   * 
   * @param documentBuffer - The document content as a Buffer
   * @param options - Redaction options including region coordinates
   * @returns Promise resolving to redacted document buffer
   * @throws {RedactionError} If redaction fails
   * 
   * @example
   * ```typescript
   * const processor = new DocumentProcessor();
   * const redacted = await processor.redactRegion(documentBuffer, {
   *   region: {
   *     topLeft: { x: 100, y: 200 },
   *     bottomRight: { x: 300, y: 250 }
   *   },
   *   fillColor: '#000000',
   *   pageNumber: 1
   * });
   * ```
   */
  async redactRegion(
    documentBuffer: Buffer,
    options: RedactionOptions
  ): Promise<Buffer> {
    if (!this.redactionService.isSupported(documentBuffer)) {
      throw new RedactionError(
        'Unsupported document format',
        'UNSUPPORTED_FORMAT'
      );
    }

    return this.redactionService.redact(documentBuffer, options);
  }

  /**
   * Performs smart redaction by automatically detecting and redacting sensitive patterns.
   * 
   * This method uses pattern detection to find sensitive data (SSNs, credit cards, emails, etc.)
   * and automatically redacts them without requiring manual coordinate specification.
   * 
   * @param documentBuffer - The document content as a Buffer
   * @param options - Smart redaction options including types to detect
   * @returns Promise resolving to redaction result with detected patterns
   * @throws {RedactionError} If redaction fails
   * 
   * @example
   * ```typescript
   * const processor = new DocumentProcessor();
   * const result = await processor.smartRedact(documentBuffer, {
   *   typesToRedact: ['ssn', 'creditCard', 'email'],
   *   confidenceThreshold: 0.8,
   *   fillColor: '#000000'
   * });
   * console.log(`Redacted ${result.patternsRedacted} patterns`);
   * ```
   */
  async smartRedact(
    documentBuffer: Buffer,
    options: SmartRedactionOptions
  ): Promise<RedactionResult> {
    if (!this.redactionService.isSupported(documentBuffer)) {
      throw new RedactionError(
        'Unsupported document format',
        'UNSUPPORTED_FORMAT'
      );
    }

    return this.redactionService.smartRedact(documentBuffer, options);
  }

  /**
   * Checks if a document format is supported by the processor.
   * 
   * @param documentBuffer - The document content to check
   * @returns True if the document format is supported
   */
  isSupported(documentBuffer: Buffer): boolean {
    return this.redactionService.isSupported(documentBuffer);
  }

  /**
   * Gets the underlying redaction service instance.
   * 
   * @returns The redaction service instance
   */
  getRedactionService(): IRedactionService {
    return this.redactionService;
  }
}
