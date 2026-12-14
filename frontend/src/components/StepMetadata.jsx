import { ArrowRight } from 'lucide-react';

export default function StepMetadata({ project, template, onChangeProject, onNext }) {
  const metadata = project.metadata || {};
  const header = project.headerFooter?.header || template.header;
  const footer = project.headerFooter?.footer || template.footer;

  const updateMeta = (key, value) => {
    onChangeProject({
      metadata: {
        ...metadata,
        [key]: value
      }
    });
  };

  const updateHeader = (patch) => {
    onChangeProject({
      headerFooter: {
        ...project.headerFooter,
        header: { ...header, ...patch },
        footer
      }
    });
  };

  const updateFooter = (patch) => {
    onChangeProject({
      headerFooter: {
        ...project.headerFooter,
        header,
        footer: { ...footer, ...patch }
      }
    });
  };

  return (
    <div className="dashboard-shell" style={{ paddingTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div>
          <h2 style={{ margin: 0 }}>Step 1: Cover Page Metadata &amp; Page Layout</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Fields are dynamically rendered from the <strong>{template.name}</strong> template schema.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNext}>
          Next: References <ArrowRight size={16} />
        </button>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 style={{ margin: 0, fontSize: '1rem' }}>Cover Page Fields</h3>

          <div>
            <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 4 }}>
              Project Workspace Title
            </label>
            <input
              className="input"
              value={project.title}
              onChange={(e) => onChangeProject({ title: e.target.value })}
            />
          </div>

          {(template.coverPage?.fields || []).map((field) => (
            <div key={field.key}>
              <label style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 4 }}>
                {field.label} {field.required && <span style={{ color: 'var(--danger)' }}>*</span>}
              </label>
              {field.type === 'textarea' ? (
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder={field.placeholder}
                  value={metadata[field.key] ?? ''}
                  onChange={(e) => updateMeta(field.key, e.target.value)}
                />
              ) : (
                <input
                  className="input"
                  type={field.type === 'date' ? 'date' : 'text'}
                  placeholder={field.placeholder}
                  value={metadata[field.key] ?? ''}
                  onChange={(e) => updateMeta(field.key, e.target.value)}
                />
              )}
            </div>
          ))}

          <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '4px 0' }} />
          <h3 style={{ margin: 0, fontSize: '1rem' }}>Running Header, Footer &amp; Page Numbers</h3>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={Boolean(header?.enabled)}
              onChange={(e) => updateHeader({ enabled: e.target.checked })}
            />
            Enable running header on report pages
          </label>

          {header?.enabled && (
            <>
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Header Institution Title</label>
                <input
                  className="input"
                  value={header.title || ''}
                  onChange={(e) => updateHeader({ title: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Department Line</label>
                <input
                  className="input"
                  value={header.department || ''}
                  onChange={(e) => updateHeader({ department: e.target.value })}
                />
              </div>
            </>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={Boolean(footer?.enabled)}
              onChange={(e) => updateFooter({ enabled: e.target.checked })}
            />
            Enable running footer with page numbers
          </label>

          {footer?.enabled && (
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Footer Left Label</label>
              <input
                className="input"
                value={footer.leftText || ''}
                onChange={(e) => updateFooter({ leftText: e.target.value })}
              />
            </div>
          )}
        </div>

        {/* Live Cover Page Miniature Preview */}
        <div className="card" style={{ padding: 28, fontFamily: 'var(--font-serif)', background: '#ffffff' }}>
          {header?.enabled && (
            <div className="paper-running-header">
              <h4>{header.title}</h4>
              {(header.subtitles || []).map((s, i) => (
                <p key={i}>{s}</p>
              ))}
              <p style={{ fontWeight: 700 }}>{header.department}</p>
            </div>
          )}

          <h2 style={{ textAlign: 'center', margin: '26px 0 24px', fontSize: '1.35rem' }}>
            {template.coverPage?.documentTitle || project.title}
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.95rem' }}>
            {(template.coverPage?.fields || []).map((field) => {
              const val = metadata[field.key] ?? '';
              return (
                <div key={field.key}>
                  <strong>{field.label}:</strong>{' '}
                  <span style={{ whiteSpace: 'pre-line' }}>
                    {val || <em style={{ color: '#94a3b8' }}>Not set</em>}
                  </span>
                </div>
              );
            })}
          </div>

          {template.coverPage?.badgeText && (
            <div style={{ marginTop: 22 }}>
              <span className="badge badge-warning">{template.coverPage.badgeText}</span>
            </div>
          )}

          {footer?.enabled && (
            <div className="paper-running-footer">
              <span>{footer.leftText}</span>
              {footer.showPageNumbers !== false && <span>Page 1 of N</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
