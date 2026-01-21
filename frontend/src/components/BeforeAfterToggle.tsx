/**
 * @fileoverview Toggle component for switching between original and redacted views.
 * @module components/BeforeAfterToggle
 */

interface BeforeAfterToggleProps {
  /** Current view mode */
  viewMode: 'original' | 'redacted';
  /** Callback when view mode changes */
  onViewModeChange: (mode: 'original' | 'redacted') => void;
  /** Whether toggle is disabled */
  disabled?: boolean;
}

/**
 * Toggle component for switching between original and redacted document views.
 * 
 * @param props - Component props
 * @returns Before/after toggle component
 */
export function BeforeAfterToggle({
  viewMode,
  onViewModeChange,
  disabled = false
}: BeforeAfterToggleProps) {
  return (
    <div className="flex items-center gap-2 bg-white rounded-lg p-1 border border-gray-200">
      <button
        onClick={() => !disabled && onViewModeChange('original')}
        disabled={disabled}
        className={`
          px-4 py-2 rounded text-sm font-medium transition-colors
          ${viewMode === 'original'
            ? 'bg-adobe-red text-white'
            : 'text-gray-600 hover:bg-gray-100'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        Original
      </button>
      <button
        onClick={() => !disabled && onViewModeChange('redacted')}
        disabled={disabled}
        className={`
          px-4 py-2 rounded text-sm font-medium transition-colors
          ${viewMode === 'redacted'
            ? 'bg-adobe-red text-white'
            : 'text-gray-600 hover:bg-gray-100'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        Redacted
      </button>
    </div>
  );
}
