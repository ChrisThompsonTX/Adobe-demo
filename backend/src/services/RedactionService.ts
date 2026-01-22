/**
 * @fileoverview Implementation of basic document redaction service.
 * @module services/RedactionService
 */

import type { IRedactionService } from '../interfaces/IRedactionService';
import type { 
  RedactionOptions, 
  SmartRedactionOptions, 
  RedactionResult
} from '../types/RedactionTypes';
import { PDFDocument, rgb } from 'pdf-lib';
import { detectAllPatterns } from '../utils/patternDetector';

/**
 * Custom error class for redaction-related errors.
 */
export class RedactionError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'RedactionError';
    Object.setPrototypeOf(this, RedactionError.prototype);
  }
}

/**
 * Implementation of IRedactionService for PDF documents.
 * 
 * This service provides coordinate-based redaction capabilities for PDF documents.
 * 
 * @public
 */
export class RedactionService implements IRedactionService {
  private readonly defaultFillColor = '#000000';

  /**
   * Creates a new instance of RedactionService.
   */
  constructor() {
    // Service initialization
  }

  /**
   * {@inheritDoc IRedactionService.redact}
   */
  async redact(documentBuffer: Buffer, options: RedactionOptions): Promise<Buffer> {
    try {
      this.validateInput(documentBuffer, options);

      // Load PDF document
      const pdfDoc = await PDFDocument.load(documentBuffer);
      const pages = pdfDoc.getPages();
      const pageNumber = options.pageNumber ?? 1;

      if (pageNumber < 1 || pageNumber > pages.length) {
        throw new RedactionError(
          `Page number ${pageNumber} is out of range (1-${pages.length})`,
          'INVALID_PAGE_NUMBER'
        );
      }

      const page = pages[pageNumber - 1];
      const { height } = page.getSize();

      // Parse fill color
      const fillColorRgb = this.parseColor(options.fillColor ?? this.defaultFillColor);
      const fillColor = rgb(fillColorRgb.r, fillColorRgb.g, fillColorRgb.b);

      // Get region coordinates
      const { topLeft, bottomRight } = options.region;

      // PDF coordinates start from bottom-left, so we need to convert
      const pdfY = height - bottomRight.y;
      const pdfHeight = bottomRight.y - topLeft.y;
      const pdfX = topLeft.x;
      const pdfWidth = bottomRight.x - topLeft.x;

      // Draw redaction rectangle
      page.drawRectangle({
        x: pdfX,
        y: pdfY,
        width: pdfWidth,
        height: pdfHeight,
        color: fillColor,
      });

      // Serialize PDF
      const pdfBytes = await pdfDoc.save();
      return Buffer.from(pdfBytes);
    } catch (error) {
      if (error instanceof RedactionError) {
        throw error;
      }
      throw new RedactionError(
        `Redaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'REDACTION_FAILED',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * {@inheritDoc IRedactionService.smartRedact}
   */
  async smartRedact(
    documentBuffer: Buffer,
    options: SmartRedactionOptions
  ): Promise<RedactionResult> {
    try {
      // Validate input
      if (!documentBuffer || documentBuffer.length === 0) {
        throw new RedactionError('Document buffer cannot be empty', 'INVALID_DOCUMENT');
      }

      if (!this.isSupported(documentBuffer)) {
        throw new RedactionError(
          'Unsupported document format. Only PDF documents are supported.',
          'UNSUPPORTED_FORMAT'
        );
      }

      if (!options.typesToRedact || options.typesToRedact.length === 0) {
        throw new RedactionError(
          'At least one type must be specified for redaction',
          'INVALID_OPTIONS'
        );
      }

      const confidenceThreshold = options.confidenceThreshold ?? 0.7;
      if (confidenceThreshold < 0 || confidenceThreshold > 1) {
        throw new RedactionError(
          'Confidence threshold must be between 0 and 1',
          'INVALID_CONFIDENCE_THRESHOLD'
        );
      }

      const fillColor = options.fillColor ?? this.defaultFillColor;
      if (!/^#[0-9A-Fa-f]{6}$/.test(fillColor)) {
        throw new RedactionError(
          'Invalid fill color format. Must be hex color (e.g., #000000)',
          'INVALID_COLOR'
        );
      }

      // Extract text from PDF
      const text = await this.extractText(documentBuffer);

      // Detect patterns
      const patterns = detectAllPatterns(
        text,
        options.typesToRedact,
        { confidenceThreshold },
        1 // Page number - simplified for demo (would need multi-page support)
      );

      // If no patterns found, return early
      if (patterns.length === 0) {
        return {
          originalText: text,
          redactedText: text,
          patterns: [],
          patternsRedacted: 0
        };
      }

      // Load PDF for redaction
      const pdfDoc = await PDFDocument.load(documentBuffer);
      const colorRgb = this.parseColor(fillColor);
      const color = rgb(colorRgb.r, colorRgb.g, colorRgb.b);

      // Redact each detected pattern
      for (const pattern of patterns) {
        const pages = pdfDoc.getPages();
        const page = pages[pattern.position.page - 1];
        if (!page) {
          continue;
        }

        const { height } = page.getSize();
        const { x, y, width: patternWidth, height: patternHeight } = pattern.position;

        // Convert coordinates (PDF uses bottom-left origin)
        const pdfY = height - (y + patternHeight);
        const pdfX = x;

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

      // Extract text from redacted PDF
      const redactedText = await this.extractText(redactedBuffer);

      return {
        originalText: text,
        redactedText: redactedText,
        patterns: patterns,
        patternsRedacted: patterns.length
      };
    } catch (error) {
      if (error instanceof RedactionError) {
        throw error;
      }
      throw new RedactionError(
        `Smart redaction failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        'SMART_REDACTION_FAILED',
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * {@inheritDoc IRedactionService.isSupported}
   */
  isSupported(documentBuffer: Buffer): boolean {
    if (!documentBuffer || documentBuffer.length === 0) {
      return false;
    }

    // Check PDF magic number
    const pdfHeader = documentBuffer.subarray(0, 4).toString();
    return pdfHeader === '%PDF';
  }

  /**
   * Validates input parameters for redaction operations.
   * 
   * @param documentBuffer - Document buffer to validate
   * @param options - Redaction options to validate
   * @throws {RedactionError} If validation fails
   * @private
   */
  private validateInput(documentBuffer: Buffer, options: RedactionOptions): void {
    if (!documentBuffer || documentBuffer.length === 0) {
      throw new RedactionError('Document buffer cannot be empty', 'INVALID_DOCUMENT');
    }

    if (!this.isSupported(documentBuffer)) {
      throw new RedactionError(
        'Unsupported document format. Only PDF documents are supported.',
        'UNSUPPORTED_FORMAT'
      );
    }

    if (!options.region) {
      throw new RedactionError('Redaction region must be specified', 'INVALID_REGION');
    }

    const { topLeft, bottomRight } = options.region;
    
    if (topLeft.x >= bottomRight.x || topLeft.y >= bottomRight.y) {
      throw new RedactionError(
        'Invalid region coordinates: topLeft must be above and to the left of bottomRight',
        'INVALID_REGION'
      );
    }

    if (options.fillColor && !/^#[0-9A-Fa-f]{6}$/.test(options.fillColor)) {
      throw new RedactionError(
        'Invalid fill color format. Must be hex color (e.g., #000000)',
        'INVALID_COLOR'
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
      // Use pdf-parse for proper text extraction from compressed PDFs
      const { PDFParse } = require('pdf-parse');
      // PDFParse is a class - instantiate it with the buffer as data
      const parser = new PDFParse({ data: documentBuffer });
      const pdfData = await parser.getText();
      return (pdfData.text || '').trim();
    } catch (error) {
      // Fallback to empty string if extraction fails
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
