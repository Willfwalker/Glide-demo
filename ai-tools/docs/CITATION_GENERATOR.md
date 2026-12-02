# Citation Generator

A robust citation generation service using the `citation-js` library to generate properly formatted citations from DOI, URL, or BibTeX input.

## Features

- ✅ **Multiple Input Types**: Accepts DOI, URL, or BibTeX strings
- ✅ **Automatic Detection**: Automatically detects the input type
- ✅ **Multiple Styles**: Supports APA, MLA, and Chicago citation styles
- ✅ **Error Handling**: Returns clear error messages instead of throwing exceptions
- ✅ **Batch Processing**: Generate multiple citations at once
- ✅ **Metadata Extraction**: Extract citation metadata without formatting

## Installation

The required dependencies are already installed in the `ai-tools` package:

```json
{
  "@citation-js/core": "^0.7.18",
  "@citation-js/plugin-csl": "^0.7.18"
}
```

## Usage

### Basic Usage

```javascript
import { generateCitation } from './services/citationGenerator.js';

// Generate citation from DOI
const result = await generateCitation('10.1038/s41586-020-2649-2', 'apa');
console.log(result);
// Output: Author, A. A., & Author, B. B. (2020). Paper title. Nature.
```

### Supported Input Types

#### 1. DOI (Digital Object Identifier)

```javascript
const citation = await generateCitation('10.1038/s41586-020-2649-2', 'apa');
```

#### 2. URL

```javascript
const citation = await generateCitation('https://doi.org/10.1038/nature12373', 'mla');
```

#### 3. BibTeX

```javascript
const bibtex = `@article{example2020,
  title={Example Article Title},
  author={Smith, John and Doe, Jane},
  journal={Nature},
  volume={586},
  pages={123--456},
  year={2020},
  publisher={Nature Publishing Group}
}`;

const citation = await generateCitation(bibtex, 'chicago');
```

### Citation Styles

The service supports three major citation styles:

- **APA** (American Psychological Association)
- **MLA** (Modern Language Association)
- **Chicago** (Chicago Manual of Style - Note-Bibliography)

```javascript
// APA style
const apa = await generateCitation(doi, 'apa');

// MLA style
const mla = await generateCitation(doi, 'mla');

// Chicago style
const chicago = await generateCitation(doi, 'chicago');
```

## API Endpoints

### 1. Generate Single Citation

**POST** `/citation/generate`

Generate a single citation from DOI, URL, or BibTeX input.

**Request Body:**
```json
{
  "input": "10.1038/s41586-020-2649-2",
  "style": "apa"
}
```

**Response:**
```json
{
  "success": true,
  "citation": "Author, A. A., & Author, B. B. (2020). Paper title. Nature.",
  "style": "apa",
  "inputType": "doi"
}
```

### 2. Generate Batch Citations

**POST** `/citation/generate-batch`

Generate multiple citations at once.

**Request Body:**
```json
{
  "citations": [
    { "input": "10.1038/s41586-020-2649-2", "style": "apa" },
    { "input": "10.1126/science.aaa1234", "style": "mla" }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "results": [
    {
      "input": "10.1038/s41586-020-2649-2",
      "citation": "Author, A. A., & Author, B. B. (2020). Paper title. Nature.",
      "style": "apa",
      "success": true
    },
    {
      "input": "10.1126/science.aaa1234",
      "citation": "Smith, John, and Jane Doe. \"Article Title.\" Science, 2020.",
      "style": "mla",
      "success": true
    }
  ],
  "summary": {
    "total": 2,
    "successful": 2,
    "failed": 0
  }
}
```

### 3. Get Citation Metadata

**POST** `/citation/metadata`

Extract citation metadata without formatting.

**Request Body:**
```json
{
  "input": "10.1038/s41586-020-2649-2"
}
```

**Response:**
```json
{
  "success": true,
  "inputType": "doi",
  "metadata": [
    {
      "title": "Paper title",
      "author": [
        { "family": "Author", "given": "A. A." }
      ],
      "issued": { "date-parts": [[2020]] },
      "container-title": "Nature"
    }
  ],
  "count": 1
}
```

### 4. Extract Metadata from URL

**POST** `/citation/extract-metadata`

Extract metadata from a webpage URL using web scraping.

**Request Body:**
```json
{
  "url": "https://example.com/article"
}
```

**Response:**
```json
{
  "success": true,
  "metadata": {
    "title": "Article Title",
    "author": "John Smith",
    "publishDate": "2020-01-15",
    "publisher": "example.com",
    "url": "https://example.com/article",
    "accessDate": "2025-10-07",
    "description": "Article description"
  }
}
```

### 5. Save Bibliography

**POST** `/citation/save-bibliography`

Save a bibliography to Firebase.

**Request Body:**
```json
{
  "bibliography": {
    "name": "My Research Bibliography",
    "format": "apa",
    "citations": [...]
  }
}
```

### 6. Get Saved Bibliographies

**GET** `/citation/saved-bibliographies`

Retrieve all saved bibliographies for the authenticated user.

## Error Handling

The citation generator returns clear error messages instead of throwing exceptions:

```javascript
// Invalid input
const result = await generateCitation('invalid-input', 'apa');
console.log(result);
// Output: "Error: Could not detect input type. Please provide a valid DOI, URL, or BibTeX string."

// Empty input
const result = await generateCitation('', 'apa');
console.log(result);
// Output: "Error: Input cannot be empty."

// Parse error
const result = await generateCitation('10.invalid/doi', 'apa');
console.log(result);
// Output: "Error: Failed to parse doi. Invalid format."
```

## Service Functions

### `generateCitation(input, style)`

Generate a formatted citation from DOI, URL, or BibTeX input.

**Parameters:**
- `input` (string): The DOI, URL, or BibTeX string
- `style` (string): The citation style ('apa', 'mla', or 'chicago')

**Returns:** Promise<string> - The formatted citation or error message

### `generateMultipleCitations(inputs)`

Generate multiple citations in batch.

**Parameters:**
- `inputs` (Array): Array of objects with `input` and `style` properties

**Returns:** Promise<Array> - Array of citation results

### `getCitationMetadata(input)`

Get citation metadata without formatting.

**Parameters:**
- `input` (string): The DOI, URL, or BibTeX string

**Returns:** Promise<Object> - Metadata object with success status

### `detectInputType(input)`

Detect the type of input (DOI, URL, or BibTeX).

**Parameters:**
- `input` (string): The input string

**Returns:** string - 'doi', 'url', 'bibtex', or 'unknown'

## Examples

See `ai-tools/examples/citationGeneratorExample.js` for comprehensive usage examples.

Run the examples:

```bash
cd ai-tools
node examples/citationGeneratorExample.js
```

## Testing

You can test the citation generator using curl:

```bash
# Generate APA citation from DOI
curl -X POST http://localhost:3002/citation/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "input": "10.1038/s41586-020-2649-2",
    "style": "apa"
  }'
```

## Notes

- The citation-js library fetches metadata from external sources (like CrossRef for DOIs), so an internet connection is required
- Some DOIs or URLs may not have complete metadata available
- The service automatically cleans up extra whitespace and newlines in the output
- All API endpoints require authentication via the `authMiddleware`

## References

- [citation-js Documentation](https://citation.js.org/)
- [CSL Styles Repository](https://github.com/citation-style-language/styles)
- [CrossRef API](https://www.crossref.org/documentation/retrieve-metadata/)

