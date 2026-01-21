/**
 * @fileoverview AI-powered smart redaction service with pattern detection.
 * @module services/SmartRedactionService
 */

import type { 
  DetectedPattern, 
  SmartRedactionOptions, 
  RedactionResult,
  AnalysisResult,
  SensitiveDataType 
} from '../types/RedactionTypes';
import { RedactionService } from './RedactionService';
import { RedactionError } from './RedactionService';
import { detectAllPatterns } from '../utils/patternDetector';
import { PDFDocument } from 'pdf-lib';

/**
 * Service for intelligent pattern-based document redaction.
 * 
 * This service analyzes documents to detect sensitive information patterns
 * and automatically redacts them.
 * 
 * @public
 */
export class SmartRedactionService {
  private readonly redactionService: RedactionService;

  /**
   * Creates a new instance of SmartRedactionService.
   */
  constructor() {
    this.redactionService = new RedactionService();
  }

  /**
   * Analyzes a document to detect sensitive patterns without redacting.
   * 
   * @param documentBuffer - The document content as a Buffer
   * @param typesToDetect - Types of sensitive data to detect
   * @param confidenceThreshold - Minimum confidence threshold (default: 0.7)
   * @returns Promise resolving to analysis result
   * @throws {RedactionError} If analysis fails
   * 
   * @example
   * ```typescript
   * const result = await service.analyze(documentBuffer, ['ssn', 'email'], 0.8);
   * console.log(`Found ${result.totalCount} sensitive patterns`);
   * ```
   */
  async analyze(
    documentBuffer: Buffer,
    typesToDetect: readonly SensitiveDataType[],
    confidenceThreshold = 0.7
  ): Promise<AnalysisResult> {
    try {
      if (!this.redactionService.isSupported(documentBuffer)) {
        throw new RedactionError(
          'Unsupported document format',
          'UNSUPPORTED_FORMAT'
        );
      }

      // Extract text from PDF
      const text = await this.extractText(documentBuffer);
      
      // Detect patterns
      const patterns = detectAllPatterns(
        text,
        typesToDetect,
        { confidenceThreshold },
        1 // Page number - simplified for demo
      );

      // Count by type
      const countByType: Record<SensitiveDataType, number> = {
        ssn: 0,
        creditCard: 0,
        email: 0,
        phone: 0,
        bankAccount: 0
      };

      for (const pattern of patterns) {
        countByType[pattern.type]++;
      }

      return {
        patterns,
        totalCount: patterns.length,
        countByType
      };
    } catch (error) {
      throw new RedactionError(
        `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'ANALYSIS_FAILED',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Performs smart redaction by detecting and redacting sensitive patterns.
   * 
   * @param documentBuffer - The document content as a Buffer
   * @param options - Smart redaction options
   * @returns Promise resolving to redaction result with detected patterns
   * @throws {RedactionError} If redaction fails
   * 
   * @example
   * ```typescript
   * const result = await service.smartRedact(documentBuffer, {
   *   typesToRedact: ['ssn', 'creditCard', 'email'],
   *   confidenceThreshold: 0.8,
   *   fillColor: '#000000'
   * });
   * ```
   */
  async smartRedact(
    documentBuffer: Buffer,
    options: SmartRedactionOptions
  ): Promise<RedactionResult> {
    try {
      // First, analyze to detect patterns
      const analysis = await this.analyze(
        documentBuffer,
        options.typesToRedact,
        options.confidenceThreshold ?? 0.7
      );

      if (analysis.patterns.length === 0) {
        const text = await this.extractText(documentBuffer);
        return {
          originalText: text,
          redactedText: text,
          patterns: [],
          patternsRedacted: 0
        };
      }

      // Load PDF for redaction
      let pdfDoc = await PDFDocument.load(documentBuffer);
      const fillColor = options.fillColor ?? '#000000';

      // Redact each detected pattern
      for (const pattern of analysis.patterns) {
        const page = pdfDoc.getPages()[pattern.position.page - 1];
        if (!page) {
          continue;
        }

        const { width, height } = page.getSize();
        const { x, y, width: patternWidth, height: patternHeight } = pattern.position;

        // Convert coordinates (PDF uses bottom-left origin)
        const pdfY = height - (y + patternHeight);
        const pdfX = x;

        // Parse color
        const color = this.parseColor(fillColor);

        // Draw redaction rectangle
        page.drawRectangle({
          x: pdfX,
          y: pdfY,
          width: patternWidth,
          height: patternHeight,
          color: color,
        });
      }

      // Serialize redacted PDF
      const redactedBytes = await pdfDoc.save();
      const redactedBuffer = Buffer.from(redactedBytes);

      // Extract text for result
      const originalText = await this.extractText(documentBuffer);
      const redactedText = await this.extractText(redactedBuffer);

      // Return result with buffer attached
      const result = {
        originalText,
        redactedText,
        patterns: analysis.patterns,
        patternsRedacted: analysis.patterns.length
      };
      
      // Attach buffer to result object
      (result as any).redactedBuffer = redactedBuffer;
      
      return result as RedactionResult & { redactedBuffer: Buffer };
    } catch (error) {
      throw new RedactionError(
        `Smart redaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SMART_REDACTION_FAILED',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Extracts text content from a PDF document.
   * 
   * @param documentBuffer - PDF document buffer
   * @returns Extracted text content
   * @private
   */
  private async extractText(documentBuffer: Buffer): Promise<string> {
    try {
      const pdfDoc = await PDFDocument.load(documentBuffer);
      // In a real implementation, would use pdf-parse or similar for text extraction
      // For demo purposes, we'll extract from embedded text objects
      const pdfString = documentBuffer.toString('utf8', 0, Math.min(documentBuffer.length, 100000));
      
      // Extract text from PDF text objects (simplified)
      const textMatches = pdfString.match(/\(([^)]+)\)/g);
      if (textMatches && textMatches.length > 0) {
        return textMatches
          .map(match => match.replace(/[()]/g, ''))
          .filter(text => text.length > 2 && /[a-zA-Z0-9]/.test(text))
          .join(' ');
      }
      
      return '';
    } catch (error) {
      return '';
    }
  }

  /**
   * Parses a hex color string to RGB.
   * 
   * @param hexColor - Hex color string (e.g., "#000000")
   * @returns RGB color object
   * @private
   */
  private parseColor(hexColor: string): { r: number; g: number; b: number } {
    const hex = hexColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16) / 255;
    const g = parseInt(hex.substring(2, 4), 16) / 255;
    const b = parseInt(hex.substring(4, 6), 16) / 255;
    return { r, g, b };
  }
}
