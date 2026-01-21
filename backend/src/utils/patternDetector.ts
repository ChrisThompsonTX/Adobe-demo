/**
 * @fileoverview Pattern detection utilities for sensitive data identification.
 * @module utils/patternDetector
 */

import type { DetectedPattern, SensitiveDataType, PatternPosition } from '../types/RedactionTypes';

/**
 * Configuration for pattern detection.
 */
interface DetectionConfig {
  /** Minimum confidence threshold (0-1) */
  readonly confidenceThreshold: number;
}

/**
 * Base confidence scores for different pattern types.
 */
const BASE_CONFIDENCE: Readonly<Record<SensitiveDataType, number>> = {
  ssn: 0.95,
  creditCard: 0.90,
  email: 0.85,
  phone: 0.80,
  bankAccount: 0.75
};

/**
 * Regular expression patterns for sensitive data detection.
 */
const PATTERNS: Readonly<Record<SensitiveDataType, RegExp>> = {
  // SSN: XXX-XX-XXXX or XXXXXXXXX
  ssn: /\b\d{3}-?\d{2}-?\d{4}\b/g,
  
  // Credit Card: XXXX-XXXX-XXXX-XXXX or XXXXXXXXXXXXXXXX
  creditCard: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
  
  // Email: standard email format
  email: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
  
  // Phone: (XXX) XXX-XXXX, XXX-XXX-XXXX, XXX.XXX.XXXX, etc.
  phone: /\b(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]?\d{4}\b/g,
  
  // Bank Account: 8-12 digits, optionally near keywords
  bankAccount: /\b\d{8,12}\b/g
};

/**
 * Keywords that indicate bank account numbers nearby.
 */
const BANK_ACCOUNT_KEYWORDS = [
  'account', 'account number', 'acct', 'acct no', 'routing', 
  'checking', 'savings', 'bank account'
];

/**
 * Validates an SSN format.
 * 
 * @param ssn - SSN string to validate
 * @returns True if format appears valid
 * @internal
 */
function validateSSN(ssn: string): boolean {
  const cleaned = ssn.replace(/[-\s]/g, '');
  // Should not be all zeros or start with 000
  return cleaned.length === 9 && 
         !cleaned.startsWith('000') && 
         cleaned !== '000000000' &&
         cleaned !== '123456789' &&
         cleaned !== '111111111';
}

/**
 * Validates a credit card number using Luhn algorithm.
 * 
 * @param cardNumber - Credit card number to validate
 * @returns True if passes Luhn check
 * @internal
 */
function validateCreditCard(cardNumber: string): boolean {
  const cleaned = cardNumber.replace(/[-\s]/g, '');
  if (cleaned.length < 13 || cleaned.length > 19) {
    return false;
  }

  let sum = 0;
  let isEven = false;

  for (let i = cleaned.length - 1; i >= 0; i--) {
    const digit = parseInt(cleaned[i] ?? '0', 10);
    if (isNaN(digit)) {
      return false;
    }

    if (isEven) {
      const doubled = digit * 2;
      sum += doubled > 9 ? doubled - 9 : doubled;
    } else {
      sum += digit;
    }
    isEven = !isEven;
  }

  return sum % 10 === 0;
}

/**
 * Validates an email format.
 * 
 * @param email - Email string to validate
 * @returns True if format appears valid
 * @internal
 */
function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 254;
}

/**
 * Validates a phone number format.
 * 
 * @param phone - Phone number string to validate
 * @returns True if format appears valid
 * @internal
 */
function validatePhone(phone: string): boolean {
  const cleaned = phone.replace(/[^\d]/g, '');
  return cleaned.length >= 10 && cleaned.length <= 15;
}

/**
 * Checks if text contains bank account keywords near a number.
 * 
 * @param text - Full text content
 * @param matchIndex - Index where number was found
 * @returns True if keywords found nearby
 * @internal
 */
function hasBankAccountKeywords(text: string, matchIndex: number): boolean {
  const contextStart = Math.max(0, matchIndex - 50);
  const contextEnd = Math.min(text.length, matchIndex + 100);
  const context = text.substring(contextStart, contextEnd).toLowerCase();
  
  return BANK_ACCOUNT_KEYWORDS.some(keyword => context.includes(keyword));
}

/**
 * Calculates confidence score for a detected pattern.
 * 
 * @param type - Type of sensitive data
 * @param value - The detected value
 * @param text - Full text content
 * @param matchIndex - Index where match was found
 * @returns Confidence score between 0 and 1
 * @internal
 */
function calculateConfidence(
  type: SensitiveDataType,
  value: string,
  text: string,
  matchIndex: number
): number {
  const baseConfidence = BASE_CONFIDENCE[type] ?? 0.7;
  
  switch (type) {
    case 'ssn':
      return validateSSN(value) ? baseConfidence : baseConfidence * 0.5;
    
    case 'creditCard':
      return validateCreditCard(value) ? baseConfidence : baseConfidence * 0.6;
    
    case 'email':
      return validateEmail(value) ? baseConfidence : baseConfidence * 0.7;
    
    case 'phone':
      return validatePhone(value) ? baseConfidence : baseConfidence * 0.7;
    
    case 'bankAccount':
      return hasBankAccountKeywords(text, matchIndex) 
        ? baseConfidence 
        : baseConfidence * 0.6;
    
    default:
      return baseConfidence;
  }
}

/**
 * Estimates bounding box position for a text match.
 * 
 * In a real implementation, this would use OCR/layout analysis.
 * 
 * @param text - Full text content
 * @param matchIndex - Start index of match
 * @param matchLength - Length of matched text
 * @param pageNumber - Page number
 * @returns Estimated position
 * @internal
 */
function estimatePosition(
  text: string,
  matchIndex: number,
  matchLength: number,
  pageNumber: number
): PatternPosition {
  // Estimate based on character position
  // Real implementation would use OCR coordinates
  const lines = text.substring(0, matchIndex).split('\n');
  const lineNumber = lines.length - 1;
  const column = lines[lines.length - 1]?.length ?? 0;
  
  // Estimate: 8px per character, 18px line height
  const x = column * 8;
  const y = lineNumber * 18;
  const width = matchLength * 8;
  const height = 14;

  return {
    page: pageNumber,
    x,
    y,
    width,
    height
  };
}

/**
 * Detects patterns of a specific type in text content.
 * 
 * @param text - Text to search
 * @param type - Type of pattern to detect
 * @param config - Detection configuration
 * @param pageNumber - Page number (default: 1)
 * @returns Array of detected patterns
 * @public
 */
export function detectPatterns(
  text: string,
  type: SensitiveDataType,
  config: DetectionConfig,
  pageNumber = 1
): readonly DetectedPattern[] {
  const pattern = PATTERNS[type];
  if (!pattern) {
    return [];
  }

  const matches: DetectedPattern[] = [];
  let match: RegExpExecArray | null;

  // Reset regex lastIndex
  pattern.lastIndex = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index === undefined || match[0] === undefined) {
      continue;
    }

    const value = match[0];
    const confidence = calculateConfidence(type, value, text, match.index);

    if (confidence >= config.confidenceThreshold) {
      matches.push({
        type,
        value,
        confidence,
        position: estimatePosition(text, match.index, value.length, pageNumber)
      });
    }
  }

  return matches;
}

/**
 * Detects all specified pattern types in text content.
 * 
 * @param text - Text to search
 * @param types - Array of pattern types to detect
 * @param config - Detection configuration
 * @param pageNumber - Page number (default: 1)
 * @returns Array of all detected patterns
 * @public
 */
export function detectAllPatterns(
  text: string,
  types: readonly SensitiveDataType[],
  config: DetectionConfig,
  pageNumber = 1
): readonly DetectedPattern[] {
  const allMatches: DetectedPattern[] = [];

  for (const type of types) {
    const matches = detectPatterns(text, type, config, pageNumber);
    allMatches.push(...matches);
  }

  // Sort by confidence (highest first)
  return allMatches.sort((a, b) => b.confidence - a.confidence);
}
