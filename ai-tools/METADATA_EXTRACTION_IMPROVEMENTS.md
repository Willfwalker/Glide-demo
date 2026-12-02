# Metadata Extraction Improvements

## Problem

The citation generator was not extracting author information from certain websites, particularly encyclopedia sites like Britannica. This resulted in citations missing the author:

**Before:**
```
Book banning | Definition, Examples, & Facts | Britannica." Encyclopedia Britannica, 
2025-10-01T00:00:00CDT, https://www.britannica.com/topic/book-banning. Accessed 6 Oct 2025.
```

**After:**
```
Volle, Adam. "Book banning." Encyclopedia Britannica, 1 Oct. 2025, 
https://www.britannica.com/topic/book-banning. Accessed 6 Oct. 2025.
```

## Root Cause

The original metadata extraction only checked basic meta tags and CSS selectors:
- `<meta name="author">`
- `<meta property="article:author">`
- `.author` class

Many modern websites use more sophisticated methods to store author information:
- **JSON-LD structured data** (schema.org)
- **Data attributes** (e.g., `data-authors`)
- **Specific CSS selectors** (e.g., `.byline`, `.contributor`)

## Solution

Enhanced the metadata extraction in `ai-tools/controllers/citationController.js` to use a multi-method approach:

### 1. Enhanced Author Extraction

```javascript
// Method 1: Standard meta tags
author = $('meta[name="author"]').attr('content') || ...

// Method 2: JSON-LD structured data (NEW)
const jsonLdScripts = $('script[type="application/ld+json"]');
// Parse and extract author from structured data

// Method 3: Data attributes (NEW)
author = $('[data-authors]').first().attr('data-authors') || ...

// Method 4: Extended CSS selectors (IMPROVED)
author = $('.author').first().text().trim() ||
         $('.byline').first().text().trim() ||
         $('.contributor').first().text().trim() ||
         $('a[href*="/contributor/"]').first().text().trim() || ...
```

### 2. Enhanced Title Extraction

```javascript
// Prefer og:title over <title> tag
title = $('meta[property="og:title"]').attr('content') || ...

// Clean up title - remove site name
title = title
  .split('|')[0]
  .split(' - ')[0]
  .trim();
```

### 3. Author Name Cleanup

```javascript
// Remove "By" prefix and extra whitespace
author = author
  .replace(/^By\s+/i, '')
  .replace(/\s+/g, ' ')
  .trim();
```

## What Changed

### Files Modified

**`ai-tools/controllers/citationController.js`**
- Enhanced `extractMetadata()` function
- Added JSON-LD parsing for structured data
- Added data attribute extraction
- Expanded CSS selector coverage
- Added title and author cleanup logic

### Files Created

**`ai-tools/test-metadata-extraction.js`**
- Test script to verify metadata extraction
- Tests with Britannica and other sites

## How It Works

### JSON-LD Structured Data

Many modern websites include structured data in JSON-LD format:

```html
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "Book banning",
  "author": [
    {
      "name": "Adam Volle",
      "url": "https://www.britannica.com/contributor/adam-volle/12852710",
      "@type": "Person"
    }
  ],
  "publisher": {
    "name": "Encyclopedia Britannica",
    "@type": "Organization"
  }
}
</script>
```

The improved extraction now:
1. Finds all `<script type="application/ld+json">` tags
2. Parses the JSON data
3. Extracts author information (handles arrays, objects, strings)
4. Handles multiple authors by joining with commas

### Data Attributes

Some sites use data attributes:

```html
<div data-authors="Volle, Adam">...</div>
```

The improved extraction now checks:
- `data-authors`
- `data-author`

### Extended CSS Selectors

Added more common author selectors:
- `.byline` - Common on news sites
- `.contributor` - Common on encyclopedias
- `a[href*="/contributor/"]` - Author links
- `a[href*="/author/"]` - Author links

## Testing

Run the test script to verify:

```bash
cd ai-tools
node test-metadata-extraction.js
```

**Expected Output:**
```
Extracting metadata from: https://www.britannica.com/topic/book-banning
============================================================

Extracted Metadata:
-------------------
Title: Book banning
Author: Adam Volle
Publisher: Encyclopedia Britannica
Publish Date: 2025-10-01
Access Date: 2025-10-07
```

## Supported Websites

The improved extraction now works better with:

✅ **Encyclopedia Britannica** - Uses JSON-LD and data attributes  
✅ **News sites** - Uses byline classes and article:author meta tags  
✅ **Academic sites** - Uses citation_author meta tags  
✅ **Blogs** - Uses author classes and rel="author" links  
✅ **General websites** - Fallback to multiple methods  

## Citation Quality Improvement

### Before (Missing Author)
```
"Book banning | Definition, Examples, & Facts | Britannica." Encyclopedia Britannica, 
2025-10-01T00:00:00CDT, https://www.britannica.com/topic/book-banning. Accessed 6 Oct 2025.
```

### After (With Author)
```
Volle, Adam. "Book banning." Encyclopedia Britannica, 1 Oct. 2025, 
https://www.britannica.com/topic/book-banning. Accessed 6 Oct. 2025.
```

## Fallback Strategy

The extraction uses a cascading fallback approach:

1. **Try standard meta tags** (fastest, most reliable)
2. **Try JSON-LD structured data** (modern, comprehensive)
3. **Try data attributes** (site-specific)
4. **Try CSS selectors** (visual elements)
5. **Return empty string** (graceful degradation)

This ensures maximum compatibility while maintaining performance.

## Future Improvements

Potential enhancements:
- Add support for more structured data formats (RDFa, Microdata)
- Implement author name parsing (Last, First format)
- Add caching for frequently accessed URLs
- Support for multiple authors with proper formatting
- Detect and handle corporate authors vs. individual authors

## Summary

✅ **Problem Fixed:** Author extraction now works on Britannica and similar sites  
✅ **Method:** Multi-method extraction with JSON-LD, data attributes, and extended selectors  
✅ **Impact:** Better citation quality with complete author information  
✅ **Compatibility:** Works with a wide range of website structures  
✅ **Tested:** Verified with Britannica URL  

The metadata extraction is now significantly more robust and will find author information on most modern websites.

