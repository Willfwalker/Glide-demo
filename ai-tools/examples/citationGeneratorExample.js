/**
 * Citation Generator Example Usage
 * 
 * This file demonstrates how to use the citation generator service
 * to generate citations from DOI, URL, or BibTeX input.
 */

const { generateCitation } = require('../services/citationGenerator');

/**
 * Example 1: Generate citation from DOI
 */
async function exampleDOI() {
  console.log('\n=== Example 1: DOI Citation ===');
  
  const doi = '10.1038/s41586-020-2649-2';
  
  // Generate APA citation
  const apaCitation = await generateCitation(doi, 'apa');
  console.log('APA:', apaCitation);
  
  // Generate MLA citation
  const mlaCitation = await generateCitation(doi, 'mla');
  console.log('MLA:', mlaCitation);
  
  // Generate Chicago citation
  const chicagoCitation = await generateCitation(doi, 'chicago');
  console.log('Chicago:', chicagoCitation);
}

/**
 * Example 2: Generate citation from URL
 */
async function exampleURL() {
  console.log('\n=== Example 2: URL Citation ===');
  
  const url = 'https://doi.org/10.1038/nature12373';
  
  const citation = await generateCitation(url, 'apa');
  console.log('APA:', citation);
}

/**
 * Example 3: Generate citation from BibTeX
 */
async function exampleBibTeX() {
  console.log('\n=== Example 3: BibTeX Citation ===');
  
  const bibtex = `@article{example2020,
    title={Example Article Title},
    author={Smith, John and Doe, Jane},
    journal={Nature},
    volume={586},
    pages={123--456},
    year={2020},
    publisher={Nature Publishing Group}
  }`;
  
  const citation = await generateCitation(bibtex, 'apa');
  console.log('APA:', citation);
}

/**
 * Example 4: Handle errors gracefully
 */
async function exampleError() {
  console.log('\n=== Example 4: Error Handling ===');
  
  // Invalid input
  const invalidCitation = await generateCitation('invalid-input', 'apa');
  console.log('Invalid input result:', invalidCitation);
  
  // Empty input
  const emptyCitation = await generateCitation('', 'apa');
  console.log('Empty input result:', emptyCitation);
}

/**
 * Example 5: Different citation styles
 */
async function exampleStyles() {
  console.log('\n=== Example 5: Different Citation Styles ===');
  
  const doi = '10.1126/science.aaa1234';
  
  const styles = ['apa', 'mla', 'chicago'];
  
  for (const style of styles) {
    const citation = await generateCitation(doi, style);
    console.log(`${style.toUpperCase()}:`, citation);
  }
}

/**
 * Run all examples
 */
async function runExamples() {
  console.log('Citation Generator Examples');
  console.log('===========================');
  
  try {
    await exampleDOI();
    await exampleURL();
    await exampleBibTeX();
    await exampleError();
    await exampleStyles();
    
    console.log('\n✅ All examples completed!');
  } catch (error) {
    console.error('❌ Error running examples:', error);
  }
}

// Run examples if this file is executed directly
if (require.main === module) {
  runExamples();
}

module.exports = {
  exampleDOI,
  exampleURL,
  exampleBibTeX,
  exampleError,
  exampleStyles
};

