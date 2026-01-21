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
    <div className="absolute inset-0 pointer-events-none">
      {pagePatterns.map((pattern, index) => {
        const { x, y, width, height } = pattern.position;
        const scaledX = x * scale;
        const scaledY = y * scale;
        const scaledWidth = width * scale;
        const scaledHeight = height * scale;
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
