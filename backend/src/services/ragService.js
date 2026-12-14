import { formatCitation } from './bibtexService.js';

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'a', 'an', 'and', 'or', 'of', 'to', 'in',
  'for', 'with', 'by', 'as', 'from', 'that', 'this', 'are', 'was', 'be', 'it',
  'into', 'using', 'used', 'study', 'experiment', 'explain', 'write', 'draft'
]);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function splitSentences(text) {
  return String(text || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);
}

/**
 * Retrieve top-K references using lightweight BM25-inspired term overlap scoring.
 */
export function retrieveRelevantReferences(query, references = [], topK = 4) {
  if (!Array.isArray(references) || references.length === 0) return [];
  const queryTokens = tokenize(query);
  const docs = references.map((ref) => {
    const corpus = `${ref.title || ''} ${ref.authors || ''} ${ref.venue || ''} ${ref.excerpt || ''}`;
    const tokens = tokenize(corpus);
    return { ref, tokens, corpus };
  });

  const avgLen =
    docs.reduce((acc, d) => acc + d.tokens.length, 0) / Math.max(1, docs.length);
  const df = new Map();
  for (const d of docs) {
    const uniq = new Set(d.tokens);
    for (const t of uniq) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const N = docs.length;
  const k1 = 1.5;
  const b = 0.75;

  const scored = docs.map((d) => {
    const tf = new Map();
    for (const t of d.tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }
    let score = 0;
    for (const qt of queryTokens) {
      const n = df.get(qt) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      const freq = tf.get(qt) || 0;
      if (freq > 0) {
        const denom = freq + k1 * (1 - b + (b * d.tokens.length) / Math.max(1, avgLen));
        score += idf * ((freq * (k1 + 1)) / denom);
      }
    }
    // Slight boost if excerpt exists
    if (d.ref.excerpt && d.ref.excerpt.trim().length > 20) {
      score += 0.15;
    }
    return {
      ref: d.ref,
      score: Number(score.toFixed(4)),
      matchedSentences: splitSentences(d.ref.excerpt || d.ref.title)
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}

async function callOptionalOpenAI(prompt, retrieved) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const contextText = retrieved
    .map(
      (item, idx) =>
        `[${idx + 1}] Key: ${item.ref.key}\nCitation: ${formatCitation(item.ref, 'IEEE', idx + 1)}\nExcerpt: ${item.ref.excerpt || item.ref.title}`
    )
    .join('\n\n');

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'You are an academic lab report drafting assistant operating in strict open-book RAG mode. Only use facts from the provided excerpts. Every factual sentence MUST end with an inline citation tag like [@key]. Do not invent any facts outside the excerpts.'
        },
        {
          role: 'user',
          content: `Draft an academic section for: "${prompt}".\n\nRetrieved Sources:\n${contextText}`
        }
      ]
    })
  });

  if (!response.ok) return null;
  const data = await response.json();
  return data?.choices?.[0]?.message?.content?.trim() || null;
}

/**
 * Generate a grounded academic draft with traceable claim-to-citation evidence.
 */
export async function generateGroundedDraft({
  prompt,
  sectionTitle = '',
  references = [],
  draftMode = 'explanation'
}) {
  const combinedQuery = `${sectionTitle} ${prompt}`.trim();
  const retrieved = retrieveRelevantReferences(combinedQuery, references, 4);

  if (retrieved.length === 0) {
    return {
      mode: 'no-sources',
      draftText:
        'No bibliographic references were found in this project. Add at least one reference with an abstract or excerpt in Step 2 so the AI assistant can draft grounded, cited content.',
      citationsUsed: [],
      claimEvidence: []
    };
  }

  let llmText = null;
  try {
    llmText = await callOptionalOpenAI(combinedQuery, retrieved);
  } catch {
    llmText = null;
  }

  const claimEvidence = [];
  const citationsUsed = [];
  const seenKeys = new Set();

  if (llmText) {
    const sentences = splitSentences(llmText);
    for (const s of sentences) {
      const keyMatch = s.match(/\[@([a-zA-Z0-9_.:-]+)\]/);
      const matchedKey = keyMatch ? keyMatch[1] : retrieved[0].ref.key;
      const sourceItem = retrieved.find((r) => r.ref.key === matchedKey) || retrieved[0];
      if (!seenKeys.has(sourceItem.ref.key)) {
        seenKeys.add(sourceItem.ref.key);
        citationsUsed.push(sourceItem.ref);
      }
      claimEvidence.push({
        claim: keyMatch ? s : `${s} [@${sourceItem.ref.key}]`,
        citationKey: sourceItem.ref.key,
        sourceTitle: sourceItem.ref.title,
        excerpt: sourceItem.ref.excerpt || sourceItem.ref.title,
        relevanceScore: sourceItem.score
      });
    }
    return {
      mode: 'llm-rag',
      draftText: claimEvidence.map((c) => c.claim).join(' '),
      citationsUsed,
      claimEvidence
    };
  }

  // Deterministic Open-Book Grounded Synthesizer (no external API key required)
  const activeSources = retrieved.filter((r) => r.score > 0).length > 0
    ? retrieved.filter((r) => r.score > 0).slice(0, 3)
    : retrieved.slice(0, 2);

  const paragraphs = [];

  if (draftMode === 'aim') {
    const lead = activeSources[0];
    const claim = `To study, simulate, and experimentally verify the principles of ${sectionTitle || prompt} based on established methodology [@${lead.ref.key}].`;
    seenKeys.add(lead.ref.key);
    citationsUsed.push(lead.ref);
    claimEvidence.push({
      claim,
      citationKey: lead.ref.key,
      sourceTitle: lead.ref.title,
      excerpt: lead.ref.excerpt || lead.ref.title,
      relevanceScore: lead.score
    });
    paragraphs.push(claim);
  } else {
    for (const item of activeSources) {
      const sourceSentences = item.matchedSentences.length > 0
        ? item.matchedSentences.slice(0, 2)
        : [`${item.ref.title} (${item.ref.year}) documents the foundational theory and experimental behavior relevant to ${sectionTitle || prompt}.`];

      const citedSentences = sourceSentences.map((sent) => {
        const cleanSent = sent.replace(/\[@[a-zA-Z0-9_.:-]+\]/g, '').replace(/\.$/, '');
        const claim = `${cleanSent} [@${item.ref.key}].`;
        claimEvidence.push({
          claim,
          citationKey: item.ref.key,
          sourceTitle: item.ref.title,
          excerpt: item.ref.excerpt || item.ref.title,
          relevanceScore: item.score
        });
        return claim;
      });

      if (!seenKeys.has(item.ref.key)) {
        seenKeys.add(item.ref.key);
        citationsUsed.push(item.ref);
      }
      paragraphs.push(citedSentences.join(' '));
    }

    if (draftMode === 'results' && activeSources[0]) {
      const lead = activeSources[0];
      const summaryClaim = `Thus, the observed simulation readings and theoretical behavior for ${sectionTitle || prompt} align with the documented reference specifications [@${lead.ref.key}].`;
      claimEvidence.push({
        claim: summaryClaim,
        citationKey: lead.ref.key,
        sourceTitle: lead.ref.title,
        excerpt: lead.ref.excerpt || lead.ref.title,
        relevanceScore: lead.score
      });
      paragraphs.push(summaryClaim);
    }
  }

  return {
    mode: 'grounded-bm25',
    draftText: paragraphs.join('\n\n'),
    citationsUsed,
    claimEvidence
  };
}
