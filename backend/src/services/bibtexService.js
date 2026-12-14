/**
 * BibTeX parser, citation formatter (IEEE / APA), and inline reference resolver.
 */

function splitTopLevelFields(body) {
  const fields = [];
  let current = '';
  let depth = 0;
  let inQuotes = false;

  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    const prev = i > 0 ? body[i - 1] : '';

    if (ch === '"' && prev !== '\\' && depth === 0) {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === '{') depth += 1;
      else if (ch === '}') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        if (current.trim()) fields.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) fields.push(current.trim());
  return fields;
}

function cleanValue(raw) {
  let v = raw.trim();
  if ((v.startsWith('{') && v.endsWith('}')) || (v.startsWith('"') && v.endsWith('"'))) {
    v = v.slice(1, -1);
  }
  return v.replace(/\s+/g, ' ').trim();
}

/**
 * Parse one or more BibTeX entries into structured citation objects.
 */
export function parseBibTeX(bibtexString) {
  if (typeof bibtexString !== 'string' || !bibtexString.trim()) {
    return [];
  }

  const entries = [];
  const regex = /@([a-zA-Z]+)\s*\{\s*([^,\s]+)\s*,/g;
  let match;

  while ((match = regex.exec(bibtexString)) !== null) {
    const entryType = match[1].toLowerCase();
    const key = match[2].trim();
    let idx = regex.lastIndex;
    let depth = 1;

    while (idx < bibtexString.length && depth > 0) {
      if (bibtexString[idx] === '{') depth += 1;
      else if (bibtexString[idx] === '}') depth -= 1;
      idx += 1;
    }

    const body = bibtexString.slice(regex.lastIndex, idx - 1);
    const rawFields = splitTopLevelFields(body);
    const fields = {};

    for (const part of rawFields) {
      const eqIdx = part.indexOf('=');
      if (eqIdx === -1) continue;
      const fieldName = part.slice(0, eqIdx).trim().toLowerCase();
      const fieldVal = cleanValue(part.slice(eqIdx + 1));
      fields[fieldName] = fieldVal;
    }

    entries.push({
      id: key,
      key,
      entryType,
      title: fields.title || 'Untitled Reference',
      authors: fields.author || 'Unknown Author',
      year: fields.year || 'n.d.',
      venue: fields.journal || fields.booktitle || fields.publisher || fields.institution || fields.howpublished || '',
      url: fields.url || '',
      doi: fields.doi || '',
      excerpt: fields.abstract || fields.note || fields.excerpt || ''
    });

    regex.lastIndex = idx;
  }

  return entries;
}

/**
 * Format a citation object in IEEE or APA style.
 */
export function formatCitation(ref, style = 'IEEE', indexNumber = null) {
  const prefix = indexNumber !== null ? `[${indexNumber}] ` : '';
  const authors = ref.authors || 'Unknown Author';
  const title = ref.title || 'Untitled';
  const venue = ref.venue ? `${ref.venue}, ` : '';
  const year = ref.year || 'n.d.';
  const urlPart = ref.url ? ` Available: ${ref.url}` : '';

  if (style === 'APA') {
    return `${authors} (${year}). ${title}. ${venue}${ref.doi ? `https://doi.org/${ref.doi}` : urlPart}`.trim();
  }
  return `${prefix}${authors}, "${title}," ${venue}${year}.${urlPart}`.replace(/\s+/g, ' ').trim();
}

/**
 * Collect plain text from a Tiptap JSON node recursively.
 */
export function extractPlainTextFromTiptap(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(extractPlainTextFromTiptap).join(' ');
  let out = typeof node.text === 'string' ? node.text : '';
  if (Array.isArray(node.content)) {
    out += ' ' + node.content.map(extractPlainTextFromTiptap).join(' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

/**
 * Extract ordered citation keys referenced via [@key] across all project sections.
 */
export function extractCitedKeys(sections = []) {
  const seen = new Set();
  const ordered = [];
  const pattern = /\[@([a-zA-Z0-9_.:-]+)\]/g;

  for (const section of sections) {
    const text = extractPlainTextFromTiptap(section.content) + ' ' + (section.plainText || '');
    let m;
    while ((m = pattern.exec(text)) !== null) {
      if (!seen.has(m[1])) {
        seen.add(m[1]);
        ordered.push(m[1]);
      }
    }
  }
  return ordered;
}
