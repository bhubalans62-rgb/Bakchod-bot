import assert from 'node:assert/strict';
import test from 'node:test';
import { generateGroundedDraft, retrieveRelevantReferences } from '../src/services/ragService.js';

const REFS = [
  {
    id: 'ohm1',
    key: 'boylestad2016',
    title: 'Introductory Circuit Analysis',
    authors: 'Boylestad',
    year: '2016',
    venue: 'Pearson',
    excerpt:
      "Ohm's law defines linear proportionality between voltage V and current I in ohmic resistors."
  },
  {
    id: 'diode1',
    key: 'sedra2020',
    title: 'Microelectronic Circuits',
    authors: 'Sedra and Smith',
    year: '2020',
    venue: 'Oxford',
    excerpt:
      'Silicon PN junction diodes exhibit a forward cut-in voltage near 0.7 V while Germanium diodes conduct near 0.3 V.'
  }
];

test('retrieveRelevantReferences ranks matching reference highest', () => {
  const ranked = retrieveRelevantReferences('Silicon diode cut-in voltage forward bias', REFS, 2);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].ref.key, 'sedra2020');
  assert.ok(ranked[0].score > ranked[1].score);
});

test('generateGroundedDraft attaches traceable claimEvidence for every claim', async () => {
  const res = await generateGroundedDraft({
    prompt: "Explain Ohm's Law linearity",
    sectionTitle: "Ohm's Law",
    references: REFS,
    draftMode: 'explanation'
  });

  assert.equal(res.mode, 'grounded-bm25');
  assert.ok(res.claimEvidence.length >= 1);
  assert.match(res.draftText, /\[@boylestad2016\]/);
  for (const ev of res.claimEvidence) {
    assert.ok(ev.citationKey);
    assert.ok(ev.excerpt.length > 0);
  }
});

test('generateGroundedDraft handles empty reference list cleanly', async () => {
  const res = await generateGroundedDraft({
    prompt: 'Draft anything',
    references: []
  });
  assert.equal(res.mode, 'no-sources');
  assert.equal(res.claimEvidence.length, 0);
});
