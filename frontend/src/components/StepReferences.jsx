import { useState } from 'react';
import { ArrowLeft, ArrowRight, BookPlus, FileCode2, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';

const SAMPLE_BIBTEX = `@book{horstmann2022,
  author = {Paul Horowitz and Winfield Hill},
  title = {The Art of Electronics},
  publisher = {Cambridge University Press},
  year = {2015},
  abstract = {Half-wave and full-wave bridge rectifiers convert AC sinusoids into pulsating DC using PN junction diodes, with ripple factor governed by load resistance and filter capacitance.}
}`;

export default function StepReferences({ project, onChangeProject, onPrev, onNext }) {
  const citations = project.citations || [];
  const [bibInput, setBibInput] = useState('');
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState('');

  // Manual entry state
  const [key, setKey] = useState('');
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState('2025');
  const [venue, setVenue] = useState('');
  const [excerpt, setExcerpt] = useState('');

  const handleImportBibtex = async () => {
    if (!bibInput.trim()) return;
    setParsing(true);
    setError('');
    try {
      const { entries } = await api.parseBibtex(bibInput);
      if (entries.length === 0) {
        setError('No valid BibTeX entries found. Ensure syntax starts with @article{key, ...}.');
      } else {
        const existingKeys = new Set(citations.map((c) => c.key));
        const merged = [...citations];
        for (const entry of entries) {
          if (!existingKeys.has(entry.key)) {
            merged.push(entry);
            existingKeys.add(entry.key);
          }
        }
        onChangeProject({ citations: merged });
        setBibInput('');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setParsing(false);
    }
  };

  const handleManualAdd = (e) => {
    e.preventDefault();
    if (!key.trim() || !title.trim()) return;
    const cleanKey = key.trim().replace(/[^a-zA-Z0-9_.:-]/g, '');
    if (citations.some((c) => c.key === cleanKey)) {
      setError(`Citation key "${cleanKey}" already exists.`);
      return;
    }
    const newRef = {
      id: cleanKey,
      key: cleanKey,
      entryType: 'misc',
      title: title.trim(),
      authors: authors.trim() || 'Unknown Author',
      year: year.trim() || 'n.d.',
      venue: venue.trim(),
      url: '',
      doi: '',
      excerpt: excerpt.trim()
    };
    onChangeProject({ citations: [...citations, newRef] });
    setKey('');
    setTitle('');
    setAuthors('');
    setVenue('');
    setExcerpt('');
    setError('');
  };

  const handleDelete = (refKey) => {
    onChangeProject({ citations: citations.filter((c) => c.key !== refKey) });
  };

  return (
    <div className="dashboard-shell" style={{ paddingTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0 }}>Step 2: Reference Library &amp; Open-Book Knowledge Base</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Import BibTeX or add sources with excerpts. Every AI-assisted claim in Step 3 retrieves
            directly from these references with traceable citations.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={onPrev}>
            <ArrowLeft size={16} /> Metadata
          </button>
          <button type="button" className="btn btn-primary" onClick={onNext}>
            Next: Editor Studio <ArrowRight size={16} />
          </button>
        </div>
      </div>

      {error && (
        <div
          className="card"
          style={{ padding: 12, marginBottom: 14, borderColor: '#fca5a5', background: '#fef2f2', color: '#991b1b' }}
        >
          {error}
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileCode2 size={16} /> Import BibTeX
              </h3>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setBibInput(SAMPLE_BIBTEX)}
              >
                Load Sample BibTeX
              </button>
            </div>
            <textarea
              className="textarea"
              rows={6}
              placeholder="@book{key2025, author={...}, title={...}, year={2025}, abstract={...}}"
              value={bibInput}
              onChange={(e) => setBibInput(e.target.value)}
              style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
            />
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleImportBibtex}
                disabled={parsing || !bibInput.trim()}
              >
                {parsing ? 'Parsing...' : 'Parse & Add BibTeX'}
              </button>
            </div>
          </div>

          <div className="card" style={{ padding: 18 }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookPlus size={16} /> Add Reference Manually
            </h3>
            <form onSubmit={handleManualAdd} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Citation Key *</label>
                  <input
                    className="input"
                    placeholder="e.g., sedra2020"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Year</label>
                  <input className="input" value={year} onChange={(e) => setYear(e.target.value)} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Title *</label>
                <input
                  className="input"
                  placeholder="Paper, Textbook, or Lab Manual Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Authors</label>
                  <input
                    className="input"
                    placeholder="Author(s)"
                    value={authors}
                    onChange={(e) => setAuthors(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Publisher / Journal</label>
                  <input
                    className="input"
                    placeholder="Journal / Publisher"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                  Reference Excerpt / Abstract (used by RAG Copilot)
                </label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Paste key facts or abstract from the source..."
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-end' }}>
                Add Reference
              </button>
            </form>
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem' }}>
            Project Bibliography ({citations.length})
          </h3>
          {citations.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No references added yet. Import a BibTeX block or add a reference manually.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {citations.map((ref, idx) => (
                <div
                  key={ref.key}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 12,
                    background: 'var(--bg-subtle)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ fontSize: '0.88rem' }}>
                      <span className="badge badge-info" style={{ marginRight: 6 }}>
                        [{idx + 1}] @{ref.key}
                      </span>
                      <strong>{ref.title}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      title="Remove reference"
                      onClick={() => handleDelete(ref.key)}
                    >
                      <Trash2 size={14} color="#dc2626" />
                    </button>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    {ref.authors} · {ref.venue ? `${ref.venue} · ` : ''}
                    {ref.year}
                  </div>
                  {ref.excerpt && (
                    <p
                      style={{
                        margin: '6px 0 0',
                        fontSize: '0.79rem',
                        color: '#334155',
                        borderLeft: '2px solid #94a3b8',
                        paddingLeft: 8
                      }}
                    >
                      {ref.excerpt}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
