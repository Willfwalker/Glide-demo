/**
 * Firebase Storage Upload Utility
 * Handles uploading audio chunks to Firebase Storage for large file processing
 */

import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { storage } from "../config/firebase";

/**
 * Upload an audio chunk to Firebase Storage
 * @param {Blob} chunk - The audio chunk blob
 * @param {string} userId - User ID for organizing storage
 * @param {string} jobId - Job ID for this upload session
 * @param {number} chunkIndex - Index of this chunk
 * @param {string} fileType - MIME type of the audio file
 * @returns {Promise<string>} - Download URL for the uploaded chunk
 */
export async function uploadChunkToStorage(chunk, userId, jobId, chunkIndex, fileType = 'audio/mpeg') {
  const extension = getExtensionFromMimeType(fileType);
  const path = `lecture-audio/${userId}/${jobId}/chunk_${chunkIndex}${extension}`;
  const storageRef = ref(storage, path);


  const metadata = {
    contentType: fileType,
    customMetadata: {
      chunkIndex: String(chunkIndex),
      jobId: jobId,
      uploadedAt: new Date().toISOString()
    }
  };

  await uploadBytes(storageRef, chunk, metadata);
  const downloadUrl = await getDownloadURL(storageRef);


  return downloadUrl;
}

/**
 * Upload all chunks for a large audio file
 * @param {Array<{blob: Blob, index: number}>} chunks - Array of chunk objects
 * @param {string} userId - User ID
 * @param {string} jobId - Job ID
 * @param {string} fileType - MIME type
 * @param {Function} onProgress - Progress callback (0-100)
 * @returns {Promise<string[]>} - Array of download URLs
 */
export async function uploadAllChunks(chunks, userId, jobId, fileType, onProgress = null) {
  const urls = [];

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const url = await uploadChunkToStorage(chunk.blob, userId, jobId, chunk.index, fileType);
    urls.push(url);

    if (onProgress) {
      const progress = ((i + 1) / chunks.length) * 100;
      onProgress(progress, i + 1, chunks.length);
    }
  }

  return urls;
}

/**
 * Delete all chunks for a job from Firebase Storage
 * @param {string} userId - User ID
 * @param {string} jobId - Job ID
 * @param {number} chunkCount - Number of chunks to delete
 * @param {string} fileType - MIME type for extension
 */
export async function deleteJobChunks(userId, jobId, chunkCount, fileType = 'audio/mpeg') {
  const extension = getExtensionFromMimeType(fileType);

  const deletePromises = [];
  for (let i = 0; i < chunkCount; i++) {
    const path = `lecture-audio/${userId}/${jobId}/chunk_${i}${extension}`;
    const storageRef = ref(storage, path);
    deletePromises.push(
      deleteObject(storageRef).catch(err => {
        console.warn(`[StorageUpload] Failed to delete chunk ${i}:`, err.message);
      })
    );
  }

  await Promise.all(deletePromises);
}

/**
 * Get file extension from MIME type
 * @param {string} mimeType - MIME type
 * @returns {string} - File extension including dot
 */
function getExtensionFromMimeType(mimeType) {
  const mimeToExt = {
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/wav': '.wav',
    'audio/wave': '.wav',
    'audio/x-wav': '.wav',
    'audio/m4a': '.m4a',
    'audio/mp4': '.m4a',
    'audio/flac': '.flac',
    'audio/ogg': '.ogg',
    'audio/aac': '.aac',
    'audio/webm': '.webm'
  };

  return mimeToExt[mimeType] || '.mp3';
}
