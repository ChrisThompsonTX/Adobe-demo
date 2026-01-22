/**
 * @fileoverview Overlay component that highlights detected sensitive data patterns.
 * @module components/RedactionOverlay
 */

import type { DetectedPattern } from '../types';
import { PATTERN_COLORS } from '../types';

interface RedactionOverlayProps {
  /** Detected patterns to highlight */
  patterns: readonly DetectedPattern[];
  /** Current page number */
  currentPage: number;
  /** Scale factor for PDF rendering */
  scale: number;
  /** Canvas offset within container */
  canvasOffset?: { x: number; y: number };
  /** Canvas size */
  canvasSize?: { width: number; height: number };
  /** Callback when a pattern is hovered */
  onPatternHover?: (pattern: DetectedPattern | null) => void;
}

/**
 * Overlay component that displays bounding boxes for detected sensitive data.
 * 
 * @param props - Component props
 * @returns Redaction overlay component
 */
export function RedactionOverlay({
  patterns,
  currentPage,
  scale,
  canvasOffset = { x: 0, y: 0 },
  canvasSize = { width: 0, height: 0 },
  onPatternHover
}: RedactionOverlayProps) {
  // Filter patterns for current page
  const pagePatterns = patterns.filter(p => p.position.page === currentPage);

  const handleMouseEnter = (pattern: DetectedPattern) => {
    onPatternHover?.(pattern);
  };

  const handleMouseLeave = () => {
    onPatternHover?.(null);
  };

  return (
    <div 
      className="absolute pointer-events-none"
      style={{
        left: `${canvasOffset.x}px`,
        top: `${canvasOffset.y}px`,
        width: canvasSize.width > 0 ? `${canvasSize.width}px` : '100%',
        height: canvasSize.height > 0 ? `${canvasSize.height}px` : '100%',
      }}
    >
      {pagePatterns.map((pattern, index) => {
        const { x, y, width, height } = pattern.position;
        const scaledX = x * scale;
        // PDF text coordinates are typically at the baseline, but we want the box to start above the text
        // Subtract the text height to position the box at the top of the text instead of the baseline
        const scaledY = (y - height) * scale;
        const scaledWidth = width * scale;
        // Add a few pixels of padding at the bottom for better visual coverage
        const bottomPadding = 3; // pixels
        const scaledHeight = (height * scale) + bottomPadding;
        const color = PATTERN_COLORS[pattern.type];

        return (
          <div
            key={index}
            className="absolute border-2 pointer-events-auto cursor-pointer transition-opacity hover:opacity-80"
            style={{
              left: `${scaledX}px`,
              top: `${scaledY}px`,
              width: `${scaledWidth}px`,
              height: `${scaledHeight}px`,
              borderColor: color,
              backgroundColor: `${color}20`,
            }}
            onMouseEnter={() => handleMouseEnter(pattern)}
            onMouseLeave={handleMouseLeave}
            title={`${pattern.type}: ${pattern.value} (${Math.round(pattern.confidence * 100)}% confidence)`}
          >
            <div
              className="absolute -top-6 left-0 text-xs font-semibold px-2 py-1 rounded text-white whitespace-nowrap"
              style={{ backgroundColor: color }}
            >
              {pattern.type} ({Math.round(pattern.confidence * 100)}%)
            </div>
          </div>
        );
      })}
    </div>
  );
}
