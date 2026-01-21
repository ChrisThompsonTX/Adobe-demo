# Smart Redaction Demo

A full-stack application demonstrating AI-powered document redaction capabilities, built for Adobe's internal use.

## Features

- **Intelligent Pattern Detection**: Automatically detects SSNs, credit cards, emails, phone numbers, and bank account numbers
- **Visual Highlighting**: Color-coded bounding boxes show detected sensitive data with confidence scores
- **Before/After Comparison**: Toggle between original and redacted document views
- **Selective Redaction**: Choose which types of sensitive data to redact
- **PDF Export**: Download redacted PDF documents
- **Adobe Design System**: Professional UI with Adobe red (#E31837) accent color

## Project Structure

```
.
├── backend/          # Express + TypeScript API
│   ├── src/
│   │   ├── api/      # Express routes
│   │   ├── interfaces/
│   │   ├── services/ # RedactionService, SmartRedactionService
│   │   ├── types/    # TypeScript type definitions
│   │   └── utils/    # Pattern detection utilities
│   └── package.json
│
└── frontend/         # React + Vite + Tailwind
    ├── src/
    │   ├── components/ # React components
    │   ├── hooks/      # Custom hooks
    │   └── types/      # TypeScript types
    └── package.json
```

## Getting Started

### Backend Setup

```bash
cd backend
npm install
npm run dev
```

The backend API will run on `http://localhost:3001`

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend will run on `http://localhost:5173`

## API Endpoints

### POST /api/analyze
Analyzes a document to detect sensitive patterns without redacting.

**Request:**
- `file`: PDF file (multipart/form-data)
- `types`: Array of SensitiveDataType
- `confidenceThreshold`: Number (0-1, optional)

**Response:**
```json
{
  "patterns": [...],
  "totalCount": 5,
  "countByType": { "ssn": 2, "email": 3 }
}
```

### POST /api/redact
Performs smart redaction on a document.

**Request:**
- `file`: PDF file (multipart/form-data)
- `typesToRedact`: Array of SensitiveDataType
- `confidenceThreshold`: Number (0-1, optional)
- `fillColor`: Hex color string (optional)

**Response:**
```json
{
  "originalText": "...",
  "redactedText": "...",
  "patterns": [...],
  "patternsRedacted": 5,
  "redactedPdfBase64": "..."
}
```

## Technology Stack

### Backend
- Express.js
- TypeScript
- pdf-lib for PDF manipulation
- Multer for file uploads

### Frontend
- React 19
- Vite
- Tailwind CSS
- react-pdf for PDF viewing
- TypeScript

## License

UNLICENSED - Adobe Internal Use Only
