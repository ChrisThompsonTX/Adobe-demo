/**
 * @fileoverview Controls for selecting which sensitive data types to redact.
 * @module components/RedactionControls
 */

import type { SensitiveDataType } from '../types';
import { PATTERN_LABELS } from '../types';

interface RedactionControlsProps {
  /** Currently selected types */
  selectedTypes: readonly SensitiveDataType[];
  /** Callback when selection changes */
  onSelectionChange: (types: SensitiveDataType[]) => void;
  /** Whether controls are disabled */
  disabled?: boolean;
}

/**
 * Component for selecting which sensitive data types to redact.
 * 
 * @param props - Component props
 * @returns Redaction controls component
 */
export function RedactionControls({
  selectedTypes,
  onSelectionChange,
  disabled = false
}: RedactionControlsProps) {
  const allTypes: SensitiveDataType[] = ['ssn', 'creditCard', 'email', 'phone', 'bankAccount'];

  const handleToggle = (type: SensitiveDataType) => {
    if (disabled) return;

    if (selectedTypes.includes(type)) {
      onSelectionChange(selectedTypes.filter(t => t !== type));
    } else {
      onSelectionChange([...selectedTypes, type]);
    }
  };

  const handleSelectAll = () => {
    if (disabled) return;
    onSelectionChange(allTypes);
  };

  const handleDeselectAll = () => {
    if (disabled) return;
    onSelectionChange([]);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900">
          Sensitive Data Types
        </h3>
        <div className="flex gap-2">
          <button
            onClick={handleSelectAll}
            disabled={disabled}
            className="text-sm text-adobe-red hover:underline disabled:opacity-50"
          >
            Select All
          </button>
          <span className="text-gray-300">|</span>
          <button
            onClick={handleDeselectAll}
            disabled={disabled}
            className="text-sm text-gray-600 hover:underline disabled:opacity-50"
          >
            Deselect All
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {allTypes.map(type => (
          <label
            key={type}
            className={`
              flex items-center space-x-3 p-3 rounded-lg border-2 cursor-pointer
              transition-colors
              ${selectedTypes.includes(type)
                ? 'border-adobe-red bg-red-50'
                : 'border-gray-200 hover:border-gray-300'
              }
              ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
          >
            <input
              type="checkbox"
              checked={selectedTypes.includes(type)}
              onChange={() => handleToggle(type)}
              disabled={disabled}
              className="w-4 h-4 text-adobe-red border-gray-300 rounded focus:ring-adobe-red"
            />
            <span className="text-sm font-medium text-gray-700">
              {PATTERN_LABELS[type]}
            </span>
          </label>
        ))}
      </div>

      {selectedTypes.length === 0 && (
        <p className="mt-4 text-sm text-amber-600">
          Please select at least one data type to redact
        </p>
      )}
    </div>
  );
}
