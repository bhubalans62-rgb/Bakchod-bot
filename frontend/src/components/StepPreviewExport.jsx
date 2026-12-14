import { useEffect, useState } from 'react';
import { ArrowLeft, Download, FileText, Presentation } from 'lucide-react';
import { api } from '../api/client.js';

function extractText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(extractText).join(' ');
  let out = typeof node.text === 'string' ? node.text : '';
  if (Array.isArray(node.content)) {
    out += ' ' + node.content.map(extractText).join(' ');
  }
  return out.replace(/\s+/g, ' ').trim();
}

function renderInlineText(text, citationMap) {
  return String(text || '').replace(/\[@([a-zA-Z0-9_.:-]+)\]/g, (full, key) => {
    const idx = citationMap.get(key);
    return idx ? `[${idx}]` : full;
  });
}

function PreviewTiptapNodes({ nodes = [], citationMap }) {
  return nodes.map((node, idx) => {
    if (node.type === 'heading') {
      const Tag = `h${Math.min(4, Math.max(2, (node.attrs?.level || 2) + 1))}`;
      return (
        <Tag key={idx} style={{ margin: '14px 0 6px' }}>
          {renderInlineText(extractText(node), citationMap)}
        </Tag>
      );
    }
    if (node.type === 'paragraph') {
      return (
        <p key={idx} style={{ margin: '6px 0', textAlign: node.attrs?.textAlign || 'left' }}>
          {renderInlineText(extractText(node), citationMap)}
        </p>
      );
    }
    if (node.type === 'bulletList' || node.type === 'orderedList') {
      const ListTag = node.type === 'orderedList' ? 'ol' : 'ul';
      return (
        <ListTag key={idx} style={{ margin: '6px 0', paddingLeft: 22 }}>
          {(node.content || []).map((li, i) => (
            <li key={i}>{renderInlineText(extractText(li), citationMap)}</li>
          ))}
        </ListTag>
      );
    }
    if (node.type === 'table') {
      return (
        <table
          key={idx}
          style={{ width: '100%', borderCollapse: 'collapse', margin: '12px 0', fontSize: '0.88rem' }}
        >
          <tbody>
            {(node.content || []).map((row, rIdx) => (
              <tr key={rIdx}>
                {(row.content || []).map((cell, cIdx) => {
                  const CellTag = cell.type === 'tableHeader' ? 'th' : 'td';
                  return (
                    <CellTag
                      key={cIdx}
                      style={{
                        border: '1px solid #94a3b8',
                        padding: '6px 8px',
                        background: cell.type === 'tableHeader' ? '#dbeafe' : 'transparent',
                        textAlign: 'left'
                      }}
                    >
                      {extractText(cell)}
                    </CellTag>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      );
    }
    if (node.type === 'image' && node.attrs?.src) {
      return (
        <figure key={idx} style={{ textAlign: 'center', margin: '14px 0' }}>
          <img
            src={node.attrs.src}
            alt={node.attrs.alt || 'Figure'}
            style={{ maxWidth: '85%', maxHeight: 260, border: '1px solid #cbd5e1', borderRadius: 4 }}
          />
          {node.attrs.title && (
            <figcaption style={{ fontSize: '0.82rem', fontStyle: 'italic', marginTop: 4 }}>
              {node.attrs.title}
            </figcaption>
          )}
        </figure>
      );
    }
    if (node.type === 'codeBlock') {
      return (
        <pre
          key={idx}
          style={{
            background: '#f1f5f9',
            padding: 10,
            borderRadius: 6,
            fontFamily: 'var(--font-mono)',
            fontSize: '0.82rem'
          }}
        >
          {extractText(node)}
        </pre>
      );
    }
    return null;
  });
}

export default function StepPreviewExport({ project, template, onChangeProject, onPrev }) {
  const [viewMode, setViewMode] = useState('report'); // 'report' | 'slides'
  const [themes, setThemes] = useState([
    { id: 'gat-classic', name: 'GAT Classic Maroon & Gold', primary: '991B1B', coverBg: '1E293B' },
    { id: 'academic-navy', name: 'Academic Navy & Cyan', primary: '1D4ED8', coverBg: '0F172A' },
    { id: 'minimal-slate', name: 'Minimal Slate Monochrome', primary: '27272A', coverBg: '18181B' }
  ]);

  const activeThemeId = project.slidesConfig?.theme || template.pptThemeDefault || 'gat-classic';
  const activeTheme = themes.find((t) => t.id === activeThemeId) || themes[0];

  useEffect(() => {
    api
      .listThemes()
      .then((res) => {
        if (res.themes?.length) setThemes(res.themes);
      })
      .catch(() => {});
  }, []);

  const citations = project.citations || [];
  const citationMap = new Map(citations.map((c, idx) => [c.key, idx + 1]));
  const sections = project.sections || [];
  const header = project.headerFooter?.header || template.header;
  const footer = project.headerFooter?.footer || template.footer;
  const prefix = template.sectionSchema?.itemPrefix || 'Section';

  return (
    <div className="dashboard-shell" style={{ paddingTop: 20 }}>
      <div
        className="card"
        style={{
          padding: 16,
          marginBottom: 20,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={onPrev}>
            <ArrowLeft size={14} /> Back to Editor
          </button>

          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'report' ? 'btn-primary' : ''}`}
            onClick={() => setViewMode('report')}
          >
            <FileText size={14} /> Report Preview
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'slides' ? 'btn-primary' : ''}`}
            onClick={() => setViewMode('slides')}
          >
            <Presentation size={14} /> PowerPoint Preview
          </button>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Slide Theme:</span>
            <select
              className="select"
              style={{ width: 'auto', padding: '4px 10px', fontSize: '0.82rem' }}
              value={activeThemeId}
              onChange={(e) => onChangeProject({ slidesConfig: { theme: e.target.value } })}
            >
              {themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <a
            className="btn btn-primary"
            href={api.getDocxUrl(project.id)}
            download
          >
            <Download size={16} /> Export DOCX
          </a>
          <a
            className="btn btn-accent"
            href={api.getPptxUrl(project.id, activeThemeId)}
            download
          >
            <Download size={16} /> Export PPTX
          </a>
        </div>
      </div>

      {viewMode === 'report' ? (
        <div>
          {/* COVER SHEET */}
          <div className="preview-sheet">
            {header?.enabled && (
              <div className="paper-running-header">
                <h4>{header.title}</h4>
                {(header.subtitles || []).map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
                <p style={{ fontWeight: 700 }}>{header.department}</p>
              </div>
            )}

            <h1 style={{ textAlign: 'center', margin: '36px 0 32px', fontSize: '1.6rem' }}>
              {template.coverPage?.documentTitle || project.title}
            </h1>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '1rem' }}>
              {(template.coverPage?.fields || []).map((f) => {
                const val = project.metadata?.[f.key] ?? f.defaultValue ?? '';
                if (!val && !f.required) return null;
                return (
                  <div key={f.key}>
                    <strong>{f.label}:</strong>{' '}
                    <span style={{ whiteSpace: 'pre-line' }}>{val}</span>
                  </div>
                );
              })}
            </div>

            {footer?.enabled && (
              <div className="paper-running-footer">
                <span>{footer.leftText}</span>
                <span>Page 1 of {sections.length + 3}</span>
              </div>
            )}
          </div>

          {/* INDEX SHEET */}
          {template.toc?.enabled !== false && (
            <div className="preview-sheet">
              <h2 style={{ textAlign: 'center', marginTop: 0 }}>{template.toc?.title || 'INDEX'}</h2>
              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 16 }}>
                <thead>
                  <tr>
                    <th style={{ border: '1px solid #334155', padding: 8, width: '18%' }}>
                      {template.toc?.columns?.[0] || 'SL.NO'}
                    </th>
                    <th style={{ border: '1px solid #334155', padding: 8 }}>
                      {template.toc?.columns?.[1] || 'SECTIONS'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sections.map((s, idx) => (
                    <tr key={s.id}>
                      <td style={{ border: '1px solid #334155', padding: 8, textAlign: 'center', fontWeight: 600 }}>
                        {idx + 1}
                      </td>
                      <td style={{ border: '1px solid #334155', padding: 8, fontWeight: 600 }}>
                        {s.title}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* SECTION SHEETS */}
          {sections.map((s, idx) => (
            <div key={s.id} className="preview-sheet">
              <h2 style={{ marginTop: 0, textDecoration: 'underline' }}>
                {prefix} {idx + 1}: {s.title}
              </h2>
              <PreviewTiptapNodes nodes={s.content?.content || []} citationMap={citationMap} />
              {footer?.enabled && (
                <div className="paper-running-footer">
                  <span>{footer.leftText}</span>
                  <span>
                    Page {idx + 3} of {sections.length + 3}
                  </span>
                </div>
              )}
            </div>
          ))}

          {/* REFERENCES SHEET */}
          {citations.length > 0 && (
            <div className="preview-sheet">
              <h2 style={{ marginTop: 0, textDecoration: 'underline' }}>REFERENCES</h2>
              <ol style={{ paddingLeft: 20, lineHeight: 1.7 }}>
                {citations.map((ref) => (
                  <li key={ref.key} style={{ marginBottom: 8 }}>
                    {ref.authors}, &ldquo;{ref.title},&rdquo; {ref.venue ? `${ref.venue}, ` : ''}
                    {ref.year}.
                  </li>
                ))}
              </ol>

              {template.signOff?.enabled && (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 56, paddingTop: 20 }}>
                  <div>
                    <strong>{template.signOff.leftLabel}</strong>
                    <div style={{ whiteSpace: 'pre-line', fontSize: '0.9rem' }}>
                      {project.metadata?.[template.signOff.leftDetailsKey] || ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <strong>{template.signOff.rightLabel}</strong>
                    <div style={{ fontSize: '0.9rem' }}>{template.signOff.rightDetails}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="grid-2">
          {/* Slide 1: Cover */}
          <div
            className="slide-card"
            style={{ background: `#${activeTheme.coverBg}`, color: '#ffffff', padding: 24, justifyContent: 'center' }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.85, marginBottom: 8 }}>
              {header?.title || template.institution}
            </div>
            <h2 style={{ margin: '0 0 12px', fontSize: '1.35rem' }}>{project.title}</h2>
            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>
              {(template.coverPage?.fields || []).slice(0, 4).map((f) => {
                const v = project.metadata?.[f.key];
                return v ? (
                  <div key={f.key}>
                    <strong>{f.label}:</strong> {String(v).replace(/\n/g, ', ')}
                  </div>
                ) : null;
              })}
            </div>
          </div>

          {/* Slide 2: Index */}
          <div className="slide-card">
            <div style={{ background: `#${activeTheme.primary}`, color: '#fff', padding: '8px 16px', fontSize: '0.78rem', fontWeight: 700 }}>
              {header?.title || template.institution}
            </div>
            <div style={{ padding: 18, flex: 1 }}>
              <h3 style={{ margin: '0 0 10px', color: `#${activeTheme.primary}` }}>
                {template.toc?.title || 'AGENDA / INDEX'}
              </h3>
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem' }}>
                {sections.slice(0, 8).map((s) => (
                  <li key={s.id}>{s.title}</li>
                ))}
              </ol>
            </div>
          </div>

          {/* Section Slides */}
          {sections.map((s, idx) => {
            const hasTable = (s.content?.content || []).some((n) => n.type === 'table');
            const summary = extractText(s.content).slice(0, 220);
            return (
              <div key={s.id} className="slide-card">
                <div style={{ background: `#${activeTheme.primary}`, color: '#fff', padding: '8px 16px', fontSize: '0.78rem', fontWeight: 700 }}>
                  {prefix} {idx + 1}
                </div>
                <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <h3 style={{ margin: '0 0 8px', color: `#${activeTheme.primary}` }}>{s.title}</h3>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#334155' }}>
                      {renderInlineText(summary, citationMap)}
                      {summary.length >= 220 ? '...' : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {hasTable && <span className="badge badge-info">+ Auto-Generated Data Chart Slide</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
