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
import { PDFDocument, rgb } from 'pdf-lib';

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

      // Extract text from PDF with positions
      const { text, textItems } = await this.extractTextWithPositions(documentBuffer);
      
      // Detect patterns in text
      const detectedPatterns = detectAllPatterns(
        text,
        typesToDetect,
        { confidenceThreshold },
        1 // Page number - will be updated with actual positions
      );

      // Map detected patterns to actual PDF positions
      const patterns = this.mapPatternsToPositions(detectedPatterns, text, textItems);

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

        // Parse color and convert to pdf-lib Color type
        const colorRgb = this.parseColor(fillColor);
        const color = rgb(colorRgb.r, colorRgb.g, colorRgb.b);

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
   * Extracts text content from a PDF document with position information.
   * 
   * @param documentBuffer - PDF document buffer
   * @returns Object with extracted text and text items with positions
   * @private
   */
  private async extractTextWithPositions(documentBuffer: Buffer): Promise<{
    text: string;
    textItems: Array<{ text: string; x: number; y: number; width: number; height: number; page: number; charIndex: number }>;
  }> {
    try {
      // Use pdf-parse for text extraction (works in Node.js)
      // Then use pdf-lib to get approximate positions
      const { PDFParse } = require('pdf-parse');
      const parser = new PDFParse({ data: documentBuffer });
      const pdfData = await parser.getText();
      const extractedText = pdfData.text || '';
      
      // Use pdf-lib to get page dimensions and estimate positions
      const pdfDoc = await PDFDocument.load(documentBuffer);
      const textItems: Array<{ text: string; x: number; y: number; width: number; height: number; page: number; charIndex: number }> = [];
      
      // Split text by lines and estimate positions
      const lines = extractedText.split('\n');
      let charIndex = 0;
      const lineHeight = 14;
      const charWidth = 6;
      
      for (let pageNum = 0; pageNum < pdfDoc.getPageCount(); pageNum++) {
        const page = pdfDoc.getPages()[pageNum];
        const { width: pageWidth, height: pageHeight } = page.getSize();
        
        // Estimate positions based on line/character position
        // This is approximate but better than the previous naive approach
        const pageStartLine = Math.floor((lines.length / pdfDoc.getPageCount()) * pageNum);
        const pageEndLine = Math.floor((lines.length / pdfDoc.getPageCount()) * (pageNum + 1));
        
        // Better estimation: use actual text content to estimate positions
        // Account for typical PDF margins and spacing
        const topMargin = 72; // 1 inch = 72 points
        const leftMargin = 72;
        const rightMargin = 72;
        const bottomMargin = 72;
        const usableHeight = pageHeight - topMargin - bottomMargin;
        const usableWidth = pageWidth - leftMargin - rightMargin;
        
        // Estimate line height based on usable space and number of lines
        const linesInPage = Math.max(1, pageEndLine - pageStartLine);
        const estimatedLineHeight = usableHeight / Math.max(linesInPage, 1);
        
        for (let lineIdx = pageStartLine; lineIdx < pageEndLine && lineIdx < lines.length; lineIdx++) {
          const line = lines[lineIdx];
          // Calculate Y from top (PDF coordinates are bottom-left, but we want top-left for display)
          // Convert to top-left: pageHeight - (y_from_bottom) - height
          const lineNumberInPage = lineIdx - pageStartLine;
          const yFromTop = topMargin + (lineNumberInPage * estimatedLineHeight);
          const y = yFromTop; // Store as top-left coordinate
          
          // Split line into words and estimate positions
          const words = line.split(/\s+/);
          let x = leftMargin;
          
          // Estimate character width based on line length and usable width
          const lineLength = line.length;
          const estimatedCharWidth = lineLength > 0 ? usableWidth / Math.max(lineLength, 1) : charWidth;
          
          for (const word of words) {
            if (word.length > 0) {
              const wordWidth = word.length * estimatedCharWidth;
              
              textItems.push({
                text: word + ' ',
                x,
                y,
                width: wordWidth,
                height: estimatedLineHeight,
                page: pageNum + 1,
                charIndex
              });
              
              charIndex += word.length + 1; // +1 for space
              x += wordWidth + (estimatedCharWidth * 0.5); // Space between words
            }
          }
          
          charIndex += 1; // for newline
        }
      }

      return { text: extractedText.trim(), textItems };
    } catch (error) {
      // Fallback to empty string if extraction fails
      return { text: '', textItems: [] };
    }
  }

  /**
   * Extracts text content from a PDF document (legacy method for compatibility).
   * 
   * @param documentBuffer - PDF document buffer
   * @returns Extracted text content
   * @private
   */
  private async extractText(documentBuffer: Buffer): Promise<string> {
    const result = await this.extractTextWithPositions(documentBuffer);
    return result.text;
  }

  /**
   * Maps detected patterns to actual PDF positions using text items.
   * 
   * @param detectedPatterns - Patterns detected in text
   * @param text - Full extracted text
   * @param textItems - Text items with positions
   * @returns Patterns with corrected positions
   * @private
   */
  private mapPatternsToPositions(
    detectedPatterns: readonly DetectedPattern[],
    text: string,
    textItems: Array<{ text: string; x: number; y: number; width: number; height: number; page: number; charIndex: number }>
  ): DetectedPattern[] {
    const mappedPatterns: DetectedPattern[] = [];
    
    for (const pattern of detectedPatterns) {
      // Find the pattern value in the text
      const patternIndex = text.indexOf(pattern.value);

      if (patternIndex === -1) {
        continue;
      }

      // Find text items that contain this pattern
      let startItemIndex = -1;
      let endItemIndex = -1;
      let currentIndex = 0;
      
      for (let i = 0; i < textItems.length; i++) {
        const item = textItems[i];
        const itemEndIndex = currentIndex + item.text.length;
        
        if (patternIndex >= currentIndex && patternIndex < itemEndIndex) {
          // Pattern starts in this item
          startItemIndex = i;
          const offsetInItem = patternIndex - currentIndex;
          endItemIndex = i;
          
          // Check if pattern spans multiple items
          let remainingLength = pattern.value.length - (item.text.length - offsetInItem);
          let j = i + 1;
          while (remainingLength > 0 && j < textItems.length) {
            remainingLength -= textItems[j].text.length;
            endItemIndex = j;
            j++;
          }
          break;
        }
        currentIndex = itemEndIndex;
      }

      if (startItemIndex >= 0 && endItemIndex >= 0 && startItemIndex < textItems.length && endItemIndex < textItems.length) {
        const startItem = textItems[startItemIndex];
        
        // Calculate bounding box from all items in range
        const itemsInRange = textItems.slice(startItemIndex, endItemIndex + 1);
        const minX = Math.min(...itemsInRange.map(item => item.x));
        const maxX = Math.max(...itemsInRange.map(item => item.x + item.width));
        const minY = Math.min(...itemsInRange.map(item => item.y));
        const maxY = Math.max(...itemsInRange.map(item => item.y + item.height));
        
        const position = {
          page: startItem.page,
          x: minX,
          y: minY,
          width: maxX - minX,
          height: maxY - minY
        };

        mappedPatterns.push({
          ...pattern,
          position
        });
      } else {
        // Fallback to original position if mapping fails
        mappedPatterns.push(pattern);
      }
    }

    return mappedPatterns;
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
