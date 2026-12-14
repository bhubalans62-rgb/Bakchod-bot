import assert from 'node:assert/strict';
import test from 'node:test';
import { extractCitedKeys, formatCitation, parseBibTeX } from '../src/services/bibtexService.js';

test('parseBibTeX parses multiple entries with nested braces and abstracts', () => {
  const bib = `
@book{boylestad2016,
  author = {Robert L. Boylestad},
  title = {{Introductory} Circuit Analysis},
  publisher = {Pearson},
  year = {2016},
  abstract = {Current is directly proportional to voltage across a linear resistor.}
}

@article{smith2024,
  author = "Jane Smith",
  title = "Virtual Lab Automation",
  journal = "IEEE Trans. Education",
  year = "2024"
}
`;
  const entries = parseBibTeX(bib);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].key, 'boylestad2016');
  assert.equal(entries[0].title, '{Introductory} Circuit Analysis');
  assert.equal(entries[0].venue, 'Pearson');
  assert.match(entries[0].excerpt, /linear resistor/);

  assert.equal(entries[1].key, 'smith2024');
  assert.equal(entries[1].authors, 'Jane Smith');
  assert.equal(entries[1].venue, 'IEEE Trans. Education');
});

test('formatCitation produces IEEE and APA formats', () => {
  const ref = {
    key: 'sedra2020',
    authors: 'Adel S. Sedra',
    title: 'Microelectronic Circuits',
    venue: 'Oxford University Press',
    year: '2020'
  };
  assert.equal(
    formatCitation(ref, 'IEEE', 1),
    '[1] Adel S. Sedra, "Microelectronic Circuits," Oxford University Press, 2020.'
  );
  assert.match(formatCitation(ref, 'APA'), /Adel S\. Sedra \(2020\)\. Microelectronic Circuits\./);
});

test('extractCitedKeys finds unique ordered [@key] markers in Tiptap sections', () => {
  const sections = [
    {
      content: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'First claim [@alpha2021] and repeat [@alpha2021].' }]
          }
        ]
      }
    },
    {
      content: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Second [@beta2023].' }] }]
      }
    }
  ];
  assert.deepEqual(extractCitedKeys(sections), ['alpha2021', 'beta2023']);
});
