/**
 * @fileoverview Express controller for redaction API endpoints.
 * @module api/redactionController
 */

import type { Request, Response } from 'express';
import { SmartRedactionService } from '../services/SmartRedactionService';
import { RedactionService } from '../services/RedactionService';
import { RedactionError } from '../services/RedactionService';
import type { SensitiveDataType, DetectedPattern } from '../types/RedactionTypes';
import { PDFDocument } from 'pdf-lib';

const smartRedactionService = new SmartRedactionService();
const redactionService = new RedactionService();

/**
 * Analyzes a document to detect sensitive patterns.
 * 
 * POST /api/analyze
 * Body: { file: Buffer, types: SensitiveDataType[], confidenceThreshold?: number }
 */
export async function analyzeDocument(req: Request, res: Response): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    // Parse types from JSON string (FormData sends all fields as strings)
    let types: SensitiveDataType[];
    try {
      types = typeof req.body.types === 'string' 
        ? JSON.parse(req.body.types) 
        : req.body.types;
    } catch (parseError) {
      res.status(400).json({ error: 'Invalid types format. Expected JSON array.' });
      return;
    }

    if (!types || !Array.isArray(types) || types.length === 0) {
      res.status(400).json({ error: 'Types array is required' });
      return;
    }

    const confidenceThreshold = req.body.confidenceThreshold 
      ? parseFloat(req.body.confidenceThreshold) 
      : 0.7;

    if (isNaN(confidenceThreshold) || confidenceThreshold < 0 || confidenceThreshold > 1) {
      res.status(400).json({ error: 'Confidence threshold must be between 0 and 1' });
      return;
    }

    const result = await smartRedactionService.analyze(
      req.file.buffer,
      types,
      confidenceThreshold
    );

    res.json(result);
  } catch (error) {
    if (error instanceof RedactionError) {
      res.status(400).json({ error: error.message, code: error.code });
      return;
    }
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Internal server error' 
    });
  }
}

/**
 * Performs smart redaction on a document.
 * 
 * POST /api/redact
 * Body: { file: Buffer, typesToRedact: SensitiveDataType[], confidenceThreshold?: number, fillColor?: string }
 */
export async function redactDocument(req: Request, res: Response): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    // Parse typesToRedact from JSON string (FormData sends all fields as strings)
    let typesToRedact: SensitiveDataType[];
    try {
      typesToRedact = typeof req.body.typesToRedact === 'string' 
        ? JSON.parse(req.body.typesToRedact) 
        : req.body.typesToRedact;
    } catch (parseError) {
      res.status(400).json({ error: 'Invalid typesToRedact format. Expected JSON array.' });
      return;
    }

    if (!typesToRedact || !Array.isArray(typesToRedact) || typesToRedact.length === 0) {
      res.status(400).json({ error: 'typesToRedact array is required' });
      return;
    }

    const confidenceThreshold = req.body.confidenceThreshold 
      ? parseFloat(req.body.confidenceThreshold) 
      : 0.7;

    const fillColor = req.body.fillColor || '#000000';

    const result = await smartRedactionService.smartRedact(req.file.buffer, {
      typesToRedact,
      confidenceThreshold,
      fillColor
    });

    // Get redacted buffer from extended result
    const extendedResult = result as typeof result & { redactedBuffer?: Buffer };
    const redactedBuffer = extendedResult.redactedBuffer 
      ?? await createRedactedPdf(req.file.buffer, result.patterns, fillColor);

    res.json({
      originalText: result.originalText,
      redactedText: result.redactedText,
      patterns: result.patterns,
      patternsRedacted: result.patternsRedacted,
      redactedPdfBase64: redactedBuffer.toString('base64')
    });
  } catch (error) {
    if (error instanceof RedactionError) {
      res.status(400).json({ error: error.message, code: error.code });
      return;
    }
    res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Internal server error' 
    });
  }
}

/**
 * Helper function to create redacted PDF from patterns.
 * 
 * @param originalBuffer - Original PDF buffer
 * @param patterns - Detected patterns to redact
 * @param fillColor - Fill color for redaction
 * @returns Redacted PDF buffer
 * @private
 */
async function createRedactedPdf(
  originalBuffer: Buffer,
  patterns: readonly DetectedPattern[],
  fillColor: string
): Promise<Buffer> {
  const pdfDoc = await PDFDocument.load(originalBuffer);
  const color = parseColor(fillColor);

  for (const pattern of patterns) {
    const page = pdfDoc.getPages()[pattern.position.page - 1];
    if (!page) continue;

    const { width, height } = page.getSize();
    const { x, y, width: patternWidth, height: patternHeight } = pattern.position;

    const pdfY = height - (y + patternHeight);
    const pdfX = x;

    page.drawRectangle({
      x: pdfX,
      y: pdfY,
      width: patternWidth,
      height: patternHeight,
      color: color,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}

/**
 * Parses a hex color string to RGB.
 * 
 * @param hexColor - Hex color string
 * @returns RGB color object
 * @private
 */
function parseColor(hexColor: string): { r: number; g: number; b: number } {
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;
  return { r, g, b };
}

/**
 * Health check endpoint.
 * 
 * GET /api/health
 */
export function healthCheck(_req: Request, res: Response): void {
  res.json({ status: 'ok', service: 'smart-redaction-api' });
}
