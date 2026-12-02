# Citation Generator - Frontend Integration Guide

## Overview

This guide shows how to integrate the new citation-js powered citation generator into the existing Glide frontend.

## Current vs New Implementation

### Current Implementation (expressjs-backend)
- Manual string formatting
- Limited to basic metadata extraction
- Custom citation formatting functions

### New Implementation (ai-tools)
- Uses citation-js library
- Automatic DOI/URL/BibTeX detection
- Professional citation formatting
- Supports multiple citation styles

## Migration Path

### Option 1: Update Existing Frontend (Recommended)

Update `frontend/src/services/api.js` to use the new ai-tools endpoint:

```javascript
/**
 * Generate citation using citation-js (NEW)
 * @param {string} input - DOI, URL, or BibTeX string
 * @param {string} style - Citation style (apa, mla, chicago)
 * @returns {Promise<Object>} Generated citation
 */
export const generateCitationFromInput = async (input, style = 'apa') => {
  try {
    const token = await getIdToken();
    const user = auth.currentUser;

    if (!user) {
      throw new Error('User not authenticated');
    }

    const url = joinUrl(AI_TOOLS_API_URL, 'citation/generate');
    console.log(`Generating citation from input: ${input}, style: ${style}`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ input, style })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || errorData.detail || `API error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Failed to generate citation:', error);
    throw error;
  }
};
```

### Option 2: Add New Feature to Citation Generator Page

Add a new input mode to `frontend/src/app/study-center/citation-generator/page.tsx`:

```tsx
// Add new state for DOI/BibTeX input
const [inputMode, setInputMode] = useState<'url' | 'doi' | 'bibtex'>('url');
const [directInput, setDirectInput] = useState('');

// Add new handler
const handleDirectInput = async () => {
  if (!directInput.trim()) {
    alert('Please enter a DOI, URL, or BibTeX string');
    return;
  }

  try {
    setLoading(true);
    
    // Call new citation-js endpoint
    const response = await generateCitationFromInput(directInput, selectedFormat);
    
    if (response.success) {
      const newCitation: Citation = {
        id: Date.now().toString(),
        metadata: response.metadata || {},
        citation: response.citation,
        format: selectedFormat,
        type: response.inputType === 'doi' ? 'article' : 'website'
      };

      setBibliography(prev => ({
        ...prev,
        format: selectedFormat,
        citations: [...prev.citations, newCitation]
      }));

      setDirectInput('');
    }
  } catch (error) {
    console.error('Error generating citation:', error);
    alert('Failed to generate citation. Please try again.');
  } finally {
    setLoading(false);
  }
};

// Add UI for input mode selection
<div className="flex gap-2 mb-4">
  <button
    onClick={() => setInputMode('url')}
    className={inputMode === 'url' ? 'active' : ''}
  >
    URL
  </button>
  <button
    onClick={() => setInputMode('doi')}
    className={inputMode === 'doi' ? 'active' : ''}
  >
    DOI
  </button>
  <button
    onClick={() => setInputMode('bibtex')}
    className={inputMode === 'bibtex' ? 'active' : ''}
  >
    BibTeX
  </button>
</div>

{inputMode === 'url' && (
  // Existing URL input
)}

{inputMode === 'doi' && (
  <div>
    <input
      type="text"
      placeholder="Enter DOI (e.g., 10.1038/s41586-020-2649-2)"
      value={directInput}
      onChange={(e) => setDirectInput(e.target.value)}
    />
    <button onClick={handleDirectInput}>Generate Citation</button>
  </div>
)}

{inputMode === 'bibtex' && (
  <div>
    <textarea
      placeholder="Paste BibTeX entry here"
      value={directInput}
      onChange={(e) => setDirectInput(e.target.value)}
      rows={8}
    />
    <button onClick={handleDirectInput}>Generate Citation</button>
  </div>
)}
```

## API Endpoints

### New Endpoints (ai-tools)

All endpoints are prefixed with `AI_TOOLS_API_URL` (e.g., `https://glide-chi.vercel.app`)

#### 1. Generate Citation from Input
```
POST /citation/generate
Body: { input: string, style: string }
Response: { success: boolean, citation: string, style: string, inputType: string }
```

#### 2. Generate Batch Citations
```
POST /citation/generate-batch
Body: { citations: [{ input: string, style: string }] }
Response: { success: boolean, results: [...], summary: {...} }
```

#### 3. Get Citation Metadata
```
POST /citation/metadata
Body: { input: string }
Response: { success: boolean, inputType: string, metadata: {...} }
```

### Existing Endpoints (expressjs-backend)

Keep these for backward compatibility:

```
POST /citation/extract-metadata - Extract metadata from URL
POST /citation/generate - Generate from metadata object
POST /citation/save - Save bibliography
GET /citation/saved - Get saved bibliographies
```

## Example Usage Scenarios

### Scenario 1: User Enters DOI

```javascript
// User enters: 10.1038/s41586-020-2649-2
const response = await generateCitationFromInput('10.1038/s41586-020-2649-2', 'apa');

// Response:
{
  success: true,
  citation: "Harris, C. R., Millman, K. J., ... (2020). Array programming with NumPy. Nature, 585(7825), 357–362.",
  style: "apa",
  inputType: "doi"
}
```

### Scenario 2: User Pastes BibTeX

```javascript
// User pastes BibTeX entry
const bibtex = `@article{example2020,
  title={Example Article Title},
  author={Smith, John and Doe, Jane},
  journal={Nature},
  year={2020}
}`;

const response = await generateCitationFromInput(bibtex, 'mla');

// Response:
{
  success: true,
  citation: "Smith, John, and Jane Doe. \"Example Article Title.\" Nature, 2020.",
  style: "mla",
  inputType: "bibtex"
}
```

### Scenario 3: User Enters URL

```javascript
// User enters: https://doi.org/10.1038/nature12373
const response = await generateCitationFromInput('https://doi.org/10.1038/nature12373', 'chicago');

// Response:
{
  success: true,
  citation: "Kucsko, G., Maurer, P. C., ... (2013). Nanometre-scale thermometry in a living cell. Nature, 500(7460), 54–58.",
  style: "chicago",
  inputType: "url"
}
```

## Benefits of New Implementation

1. **Automatic Detection** - No need to specify input type
2. **Professional Formatting** - Uses industry-standard citation-js library
3. **Better Accuracy** - Fetches metadata directly from CrossRef for DOIs
4. **More Formats** - Easy to add more citation styles
5. **Error Handling** - Clear error messages for invalid input

## Testing

Test the new endpoints:

```bash
# Test DOI
curl -X POST http://localhost:3002/citation/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"input": "10.1038/s41586-020-2649-2", "style": "apa"}'

# Test URL
curl -X POST http://localhost:3002/citation/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"input": "https://doi.org/10.1038/nature12373", "style": "mla"}'

# Test BibTeX
curl -X POST http://localhost:3002/citation/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"input": "@article{test2020, title={Test}, author={Smith}, year={2020}}", "style": "chicago"}'
```

## Backward Compatibility

The existing citation endpoints in expressjs-backend will continue to work. You can:

1. Keep both implementations running
2. Gradually migrate to the new implementation
3. Use the new implementation for DOI/BibTeX, old for URL scraping

## Next Steps

1. Add the new API function to `frontend/src/services/api.js`
2. Update the citation generator page to support DOI/BibTeX input
3. Test with real DOIs and BibTeX entries
4. Consider deprecating the old manual formatting in favor of citation-js

## Support

For issues or questions:
- See documentation: `ai-tools/docs/CITATION_GENERATOR.md`
- Run test script: `cd ai-tools && node test-citation.js`
- Check examples: `ai-tools/examples/citationGeneratorExample.js`

