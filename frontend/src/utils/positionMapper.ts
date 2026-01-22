/**
 * @fileoverview Utility to map detected patterns to actual PDF text positions.
 * @module utils/positionMapper
 */

import type { DetectedPattern } from '../types';
import { pdfjs } from 'react-pdf';

/**
 * Extracts text with positions from a PDF and maps detected patterns to those positions.
 * 
 * @param pdfFile - PDF file or data URL
 * @param patterns - Detected patterns (may have inaccurate positions)
 * @returns Patterns with accurate positions mapped from PDF text
 */
export async function mapPatternsToPositions(
  pdfFile: File | string,
  patterns: readonly DetectedPattern[]
): Promise<DetectedPattern[]> {
  try {
    // Convert File to ArrayBuffer or use string directly
    let pdfData: ArrayBuffer | string;
    if (pdfFile instanceof File) {
      pdfData = await pdfFile.arrayBuffer();
    } else if (typeof pdfFile === 'string' && pdfFile.startsWith('data:')) {
      // Handle base64 data URL
      const base64Data = pdfFile.split(',')[1];
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      pdfData = bytes.buffer;
    } else {
      pdfData = pdfFile;
    }

    // Load PDF document using the same pdfjs instance as react-pdf
    const loadingTask = pdfjs.getDocument({ data: pdfData });
    const pdfDocument = await loadingTask.promise;
    
    // Extract text with positions from all pages
    const textItems: Array<{
      text: string;
      x: number;
      y: number;
      width: number;
      height: number;
      page: number;
      charIndex: number;
    }> = [];
    
    let globalCharIndex = 0;
    let fullText = '';
    
    for (let pageNum = 1; pageNum <= pdfDocument.numPages; pageNum++) {
      const page = await pdfDocument.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });
      const textContent = await page.getTextContent();
      
      for (const item of textContent.items) {
        if ('str' in item && item.str) {
          const itemText = item.str;
          fullText += itemText;
          
          // Get position from transform matrix
          const transform = item.transform || [1, 0, 0, 1, 0, 0];
          const x = transform[4];
          // PDF Y is bottom-up, convert to top-down for display
          const y = viewport.height - transform[5];
          const width = item.width || 0;
          const height = item.height || 0;
          
          textItems.push({
            text: itemText,
            x,
            y,
            width,
            height,
            page: pageNum,
            charIndex: globalCharIndex
          });
          
          globalCharIndex += itemText.length;
        }
      }
    }

    // Map detected patterns to actual positions
    const mappedPatterns: DetectedPattern[] = [];
    
    for (const pattern of patterns) {
      // Find the pattern value in the extracted text
      const patternIndex = fullText.indexOf(pattern.value);
      
      if (patternIndex === -1) {
        // Pattern not found in text, skip it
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
          endItemIndex = i;
          
          // Check if pattern spans multiple items
          let remainingLength = pattern.value.length - (item.text.length - (patternIndex - currentIndex));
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
  } catch (error) {
    console.error('Error mapping patterns to positions:', error);
    // Return original patterns if mapping fails
    return [...patterns];
  }
}
