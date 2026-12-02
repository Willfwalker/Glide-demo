/**
 * Audio Splitter Utility
 * Splits large audio files into smaller chunks using byte slicing
 * Works instantly without audio processing - relies on MP3 frame independence
 */

// 20MB chunks - Groq's actual URL limit is 25MB (leaving 5MB safety margin)
const CHUNK_SIZE = 20 * 1024 * 1024;

/**
 * Check if a file needs to be split into chunks
 * @param {File} file - The audio file to check
 * @returns {boolean} - True if file exceeds chunk size
 */
export function needsSplitting(file) {
  return file.size > CHUNK_SIZE;
}

/**
 * Split an audio file into chunks
 * Uses File.slice() which is instant - creates views into the file, not copies
 * @param {File} file - The audio file to split
 * @returns {Array<{blob: Blob, index: number, size: number}>} - Array of chunk objects
 */
export function splitAudioFile(file) {
  const chunks = [];
  let offset = 0;
  let index = 0;

  while (offset < file.size) {
    const end = Math.min(offset + CHUNK_SIZE, file.size);
    const chunk = file.slice(offset, end, file.type);

    chunks.push({
      blob: chunk,
      index: index,
      size: chunk.size,
      isLast: end >= file.size
    });

    offset = end;
    index++;
  }


  return chunks;
}

/**
 * Get chunk size constant
 * @returns {number} - Chunk size in bytes
 */
export function getChunkSize() {
  return CHUNK_SIZE;
}
