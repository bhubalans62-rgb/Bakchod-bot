import path from 'node:path';

/**
 * Remove control characters and null bytes from plain text inputs.
 */
export function sanitizeText(value, maxLength = 20000) {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\u0000/g, '')
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .slice(0, maxLength);
}

/**
 * Strip dangerous HTML elements and inline event handlers to mitigate XSS.
 */
export function sanitizeHtml(html) {
  if (typeof html !== 'string') return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<(iframe|object|embed|form|meta|link|base)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(iframe|object|embed|meta|link|base)\b[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:')
    .replace(/data\s*:\s*text\/html/gi, 'blocked:');
}

/**
 * Recursively sanitize strings inside a Tiptap JSON document tree.
 */
export function sanitizeTiptapDoc(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) {
    return node.map(sanitizeTiptapDoc);
  }
  const copy = { ...node };
  if (typeof copy.text === 'string') {
    copy.text = sanitizeText(copy.text, 100000);
  }
  if (copy.attrs && typeof copy.attrs === 'object') {
    const cleanAttrs = {};
    for (const [k, v] of Object.entries(copy.attrs)) {
      if (typeof v === 'string') {
        const lower = v.trim().toLowerCase();
        if ((k === 'src' || k === 'href') && lower.startsWith('javascript:')) {
          cleanAttrs[k] = '';
        } else {
          cleanAttrs[k] = sanitizeText(v, 4000);
        }
      } else {
        cleanAttrs[k] = v;
      }
    }
    copy.attrs = cleanAttrs;
  }
  if (Array.isArray(copy.content)) {
    copy.content = copy.content.map(sanitizeTiptapDoc);
  }
  return copy;
}

/**
 * Sanitize filenames so they never contain path separators or traversal segments.
 */
export function sanitizeFilename(name) {
  const base = path.basename(String(name || 'file'));
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'upload.bin';
}

/**
 * Resolve a file inside uploadsRoot/<projectId> and reject path traversal attempts.
 */
export function resolveSafeUploadPath(uploadsRoot, projectId, filename) {
  const safeProject = String(projectId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeFile = sanitizeFilename(filename);
  if (!safeProject || !safeFile) {
    throw new Error('Invalid projectId or filename');
  }
  const projectDir = path.resolve(uploadsRoot, safeProject);
  const resolved = path.resolve(projectDir, safeFile);
  if (!resolved.startsWith(projectDir + path.sep) && resolved !== projectDir) {
    throw new Error('Path traversal rejected');
  }
  return resolved;
}

/**
 * Verify image buffer magic bytes (PNG, JPEG, GIF, WEBP) instead of trusting extensions alone.
 */
export function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // GIF: GIF87a or GIF89a
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x38) {
    return 'image/gif';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}
