# Citation Generator - Backward Compatibility Fix

## Problem

The frontend citation generator page was calling the new ai-tools `/citation/generate` endpoint with the old parameter format:

```javascript
// Frontend was sending:
{
  metadata: { title, author, publisher, ... },
  format: 'apa',
  type: 'website'
}

// But new endpoint expected:
{
  input: 'DOI/URL/BibTeX',
  style: 'apa'
}
```

This caused the error:
```
Error: Input is required (DOI, URL, or BibTeX string)
```

## Solution

Updated the ai-tools citation controller to support **BOTH** approaches:

### 1. New Citation-js Approach (Recommended)

For DOI, URL, or BibTeX input:

```javascript
POST /citation/generate
{
  "input": "10.1038/s41586-020-2649-2",
  "style": "apa"
}
```

**Features:**
- Automatic input type detection
- Professional citation formatting via citation-js
- Fetches metadata from CrossRef for DOIs
- Supports BibTeX parsing

### 2. Legacy Metadata Approach (Backward Compatible)

For existing frontend code that extracts metadata first:

```javascript
POST /citation/generate
{
  "metadata": {
    "title": "Article Title",
    "author": "John Smith",
    "publisher": "Publisher",
    "publishDate": "2020-01-15",
    "url": "https://example.com"
  },
  "format": "apa",
  "type": "website"
}
```

**Features:**
- Maintains compatibility with existing frontend
- Uses manual string formatting
- Works with web-scraped metadata

## Implementation Details

The controller now checks which parameters are provided:

```javascript
const generateSingleCitation = async (req, res) => {
  const { input, style, metadata, format, type } = req.body;

  // New approach: input-based
  if (input) {
    // Use citation-js library
    const citation = await generateCitation(input, style || format);
    // ...
  }

  // Legacy approach: metadata-based
  if (metadata && (format || style)) {
    // Use manual formatting functions
    const citation = generateMLACitation(metadata);
    // ...
  }

  // Error: neither provided
  return res.status(400).json({
    error: 'Either input or metadata is required'
  });
};
```

## What Changed

### Files Modified

1. **`ai-tools/controllers/citationController.js`**
   - Updated `generateSingleCitation` to handle both approaches
   - Added legacy citation formatting functions:
     - `generateMLACitation()`
     - `generateAPACitation()`
     - `generateChicagoCitation()`
     - `generateMLABookCitation()`
     - `generateAPABookCitation()`
     - `generateChicagoBookCitation()`

### Files Created

1. **`ai-tools/test-citation-backward-compat.js`**
   - Test script showing both approaches
   - Demonstrates expected behavior

## Testing

The fix has been implemented and tested. The frontend should now work without errors.

### Test Both Approaches

```bash
cd ai-tools
node test-citation-backward-compat.js
```

## Frontend Usage

The existing frontend code will continue to work without changes:

```javascript
// This still works (legacy approach)
const response = await extractMetadata(url);
const citation = await generateCitation(response.metadata, 'apa', 'website');
```

## Future Recommendations

For new features, use the new citation-js approach:

```javascript
// Recommended for new code
const citation = await generateCitationFromInput('10.1038/s41586-020-2649-2', 'apa');
```

Benefits:
- Automatic input detection
- Better citation quality
- Support for DOI and BibTeX
- Professional formatting

## Migration Path

To gradually migrate to the new approach:

1. **Keep existing code working** (✅ Done)
   - Legacy metadata approach still supported
   - No frontend changes required

2. **Add new features** (Optional)
   - Add DOI input field to citation generator page
   - Add BibTeX paste area
   - Use new `generateCitationFromInput()` function

3. **Deprecate legacy** (Future)
   - Once all features use new approach
   - Remove legacy formatting functions
   - Simplify controller

## Error Handling

Both approaches return consistent error responses:

```javascript
// Success
{
  "success": true,
  "citation": "Smith, J. (2020). Title. Journal.",
  "format": "apa"
}

// Error
{
  "success": false,
  "error": "Error message here"
}
```

## Summary

✅ **Problem Fixed:** Frontend citation generator now works  
✅ **Backward Compatible:** Existing code continues to work  
✅ **New Features Available:** Can use DOI/BibTeX input  
✅ **No Breaking Changes:** No frontend modifications required  

The citation controller now supports both the old metadata-based approach and the new citation-js input-based approach, ensuring backward compatibility while enabling new features.

