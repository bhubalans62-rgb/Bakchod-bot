import { createWorker } from 'tesseract.js';

/**
 * Extract text from an uploaded image buffer using Tesseract.js OCR.
 * Gracefully degrades if offline language data cannot be fetched.
 */
export async function extractTextFromImage(imageBuffer) {
  let worker = null;
  try {
    worker = await createWorker('eng');
    const {
      data: { text, confidence }
    } = await worker.recognize(imageBuffer);
    const cleaned = String(text || '')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    return {
      success: true,
      text: cleaned,
      confidence: typeof confidence === 'number' ? Math.round(confidence) : null
    };
  } catch (err) {
    return {
      success: false,
      text: '',
      confidence: null,
      warning: `OCR unavailable or offline (${err.message}). Image uploaded successfully without extracted text.`
    };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // ignore cleanup error
      }
    }
  }
}
