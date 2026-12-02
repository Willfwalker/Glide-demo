# Citation Generator - Quick Start Guide

## Overview

The Citation Generator is a powerful service built with the `citation-js` library that automatically generates properly formatted citations from DOI, URL, or BibTeX input.

## Features

✅ **Automatic Input Detection** - Detects whether input is a DOI, URL, or BibTeX string  
✅ **Multiple Citation Styles** - Supports APA, MLA, and Chicago formats  
✅ **Error Handling** - Returns clear error messages instead of throwing exceptions  
✅ **Batch Processing** - Generate multiple citations at once  
✅ **Metadata Extraction** - Extract citation metadata without formatting  

## Quick Start

### 1. Basic Usage (JavaScript)

```javascript
const { generateCitation } = require('./services/citationGenerator');

// Generate citation from DOI
const result = await generateCitation('10.1038/s41586-020-2649-2', 'apa');
console.log(result);
// Output: Harris, C. R., Millman, K. J., ... (2020). Array programming with NumPy. Nature, 585(7825), 357–362.
```

### 2. API Usage

#### Generate Single Citation

**Endpoint:** `POST /citation/generate`

**Request:**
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
  "citation": "Harris, C. R., Millman, K. J., ... (2020). Array programming with NumPy. Nature, 585(7825), 357–362.",
  "style": "apa",
  "inputType": "doi"
}
```

## Supported Input Types

### 1. DOI (Digital Object Identifier)

```javascript
await generateCitation('10.1038/s41586-020-2649-2', 'apa');
```

### 2. URL

```javascript
await generateCitation('https://doi.org/10.1038/nature12373', 'mla');
```

### 3. BibTeX

```javascript
const bibtex = `@article{example2020,
  title={Example Article Title},
  author={Smith, John and Doe, Jane},
  journal={Nature},
  volume={586},
  pages={123--456},
  year={2020}
}`;

await generateCitation(bibtex, 'chicago');
```

## Citation Styles

- **APA** - American Psychological Association
- **MLA** - Modern Language Association  
- **Chicago** - Chicago Manual of Style (Note-Bibliography)

## API Endpoints

### 1. Generate Single Citation
`POST /citation/generate`

### 2. Generate Batch Citations
`POST /citation/generate-batch`

### 3. Get Citation Metadata
`POST /citation/metadata`

### 4. Extract Metadata from URL
`POST /citation/extract-metadata`

### 5. Save Bibliography
`POST /citation/save-bibliography`

### 6. Get Saved Bibliographies
`GET /citation/saved-bibliographies`

## Testing

Run the test script:

```bash
cd ai-tools
node test-citation.js
```

## Example Output

### APA Format
```
Harris, C. R., Millman, K. J., van der Walt, S. J., ... (2020). 
Array programming with NumPy. Nature, 585(7825), 357–362. 
https://doi.org/10.1038/s41586-020-2649-2
```

### MLA Format
```
Kucsko, G., Maurer, P. C., Yao, N. Y., ... (2013). 
Nanometre-scale thermometry in a living cell. 
Nature, 500(7460), 54–58. https://doi.org/10.1038/nature12373
```

### Chicago Format
```
Smith, J., & Doe, J. (2020). Example Article Title. 
Nature, 586, 123–456.
```

## Error Handling

The service returns descriptive error messages:

```javascript
// Invalid input
await generateCitation('invalid-input', 'apa');
// Returns: "Error: Could not detect input type. Please provide a valid DOI, URL, or BibTeX string."

// Empty input
await generateCitation('', 'apa');
// Returns: "Error: Input cannot be empty."
```

## Documentation

For complete documentation, see:
- [Full Documentation](./docs/CITATION_GENERATOR.md)
- [Example Usage](./examples/citationGeneratorExample.js)

## Dependencies

- `@citation-js/core` - Core citation-js functionality
- `@citation-js/plugin-csl` - CSL output formatting
- `@citation-js/plugin-doi` - DOI input support
- `@citation-js/plugin-bibtex` - BibTeX input/output support

## Notes

- Requires internet connection to fetch metadata from external sources (CrossRef for DOIs)
- Some DOIs or URLs may not have complete metadata available
- All API endpoints require authentication

