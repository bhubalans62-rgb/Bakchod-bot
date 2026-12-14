import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  History,
  ImagePlus,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload
} from 'lucide-react';
import { api } from '../api/client.js';
import RichTextEditor from './RichTextEditor.jsx';

export default function StepEditor({
  project,
  template,
  saveStatus,
  onChangeProject,
  onSaveSnapshot,
  onRestoreSnapshot,
  onPrev,
  onNext
}) {
  const sections = project.sections || [];
  const [activeSectionId, setActiveSectionId] = useState(sections[0]?.id || '');
  const [drawerTab, setDrawerTab] = useState('media'); // 'media' | 'rag' | 'versions'
  const editorRef = useRef(null);

  // Media / OCR state
  const [uploads, setUploads] = useState([]);
  const [uploadCaption, setUploadCaption] = useState('');
  const [runOcr, setRunOcr] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [mediaMsg, setMediaMsg] = useState('');

  // RAG Copilot state
  const [ragPrompt, setRagPrompt] = useState('');
  const [draftMode, setDraftMode] = useState('explanation');
  const [ragLoading, setRagLoading] = useState(false);
  const [ragResult, setRagResult] = useState(null);

  // Versions state
  const [versions, setVersions] = useState([]);
  const [snapshotMsg, setSnapshotMsg] = useState('');

  const activeIndex = Math.max(
    0,
    sections.findIndex((s) => s.id === activeSectionId)
  );
  const activeSection = sections[activeIndex] || sections[0];

  const loadUploadsAndVersions = useCallback(async () => {
    try {
      const [uRes, vRes] = await Promise.all([
        api.listUploads(project.id),
        api.listVersions(project.id)
      ]);
      setUploads(uRes.uploads || []);
      setVersions(vRes.versions || []);
    } catch {
      // ignore initial transient errors
    }
  }, [project.id]);

  useEffect(() => {
    loadUploadsAndVersions();
  }, [loadUploadsAndVersions]);

  useEffect(() => {
    if (!sections.some((s) => s.id === activeSectionId) && sections[0]) {
      setActiveSectionId(sections[0].id);
    }
  }, [sections, activeSectionId]);

  const handleAddSection = () => {
    const num = sections.length + 1;
    const prefix = template.sectionSchema?.itemPrefix || 'Section';
    const newSec = {
      id: `sec_${Date.now()}`,
      title: `New ${prefix} ${num}`,
      plainText: '',
      content: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Aim' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'State experiment aim here.' }] },
          { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'Explanation' }] },
          { type: 'paragraph', content: [{ type: 'text', text: '' }] }
        ]
      }
    };
    onChangeProject({ sections: [...sections, newSec] });
    setActiveSectionId(newSec.id);
  };

  const handleRenameSection = (id, title) => {
    onChangeProject({
      sections: sections.map((s) => (s.id === id ? { ...s, title } : s))
    });
  };

  const handleMoveSection = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onChangeProject({ sections: copy });
  };

  const handleDeleteSection = (id) => {
    if (sections.length <= 1) return;
    const next = sections.filter((s) => s.id !== id);
    onChangeProject({ sections: next });
    if (activeSectionId === id && next[0]) {
      setActiveSectionId(next[0].id);
    }
  };

  const handleContentChange = ({ json, text }) => {
    if (!activeSection) return;
    onChangeProject({
      sections: sections.map((s) =>
        s.id === activeSection.id ? { ...s, content: json, plainText: text } : s
      )
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMediaMsg('');
    try {
      const res = await api.uploadImage(project.id, file, uploadCaption || file.name, runOcr);
      setUploads((prev) => [res.upload, ...prev]);
      setUploadCaption('');
      setMediaMsg(
        res.upload.ocrWarning
          ? res.upload.ocrWarning
          : res.upload.ocrText
            ? 'Image uploaded and OCR text extracted.'
            : 'Image uploaded.'
      );
    } catch (err) {
      setMediaMsg(err.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDeleteUpload = async (uploadId) => {
    await api.deleteUpload(project.id, uploadId);
    setUploads((prev) => prev.filter((u) => u.id !== uploadId));
  };

  const insertImageIntoEditor = (upload) => {
    if (!editorRef.current) return;
    const caption = upload.caption || upload.originalName;
    editorRef.current
      .chain()
      .focus()
      .setImage({ src: upload.url, alt: caption, title: caption })
      .insertContent([
        {
          type: 'paragraph',
          attrs: { textAlign: 'center' },
          content: [{ type: 'text', marks: [{ type: 'italic' }], text: `Figure: ${caption}` }]
        }
      ])
      .run();
  };

  const insertTextIntoEditor = (text) => {
    if (!editorRef.current || !text) return;
    const blocks = text
      .split(/\n{2,}/)
      .map((para) => para.trim())
      .filter(Boolean)
      .map((para) => ({
        type: 'paragraph',
        content: [{ type: 'text', text: para }]
      }));
    editorRef.current.chain().focus().insertContent(blocks).run();
  };

  const handleRunRag = async (e) => {
    e.preventDefault();
    if (!activeSection) return;
    setRagLoading(true);
    try {
      const res = await api.draftWithRag(project.id, {
        prompt: ragPrompt.trim() || activeSection.title,
        sectionTitle: activeSection.title,
        draftMode
      });
      setRagResult(res);
    } catch (err) {
      setRagResult({
        mode: 'error',
        draftText: err.message,
        citationsUsed: [],
        claimEvidence: []
      });
    } finally {
      setRagLoading(false);
    }
  };

  const handleCreateSnapshot = async (e) => {
    e.preventDefault();
    await onSaveSnapshot(snapshotMsg.trim() || `Snapshot (${activeSection?.title || 'Edit'})`);
    setSnapshotMsg('');
    const vRes = await api.listVersions(project.id);
    setVersions(vRes.versions || []);
  };

  const handleRestore = async (versionId) => {
    await onRestoreSnapshot(versionId);
    const vRes = await api.listVersions(project.id);
    setVersions(vRes.versions || []);
  };

  const prefix = template.sectionSchema?.itemPrefix || 'Section';

  return (
    <div>
      <div
        style={{
          padding: '10px 18px',
          background: '#ffffff',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <strong style={{ fontSize: '0.95rem' }}>
            Step 3: Word-like Editor &amp; AI RAG Studio
          </strong>
          <span className={`badge ${saveStatus === 'Saving...' ? 'badge-warning' : 'badge-success'}`}>
            {saveStatus}
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={onPrev}>
            <ArrowLeft size={14} /> References
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={onNext}>
            Next: Preview &amp; Export <ArrowRight size={14} />
          </button>
        </div>
      </div>

      <div className="studio-grid">
        {/* LEFT RAIL: SECTIONS / EXPERIMENTS */}
        <aside className="sidebar-panel">
          <div className="panel-header">
            <span>
              {prefix}s ({sections.length})
            </span>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleAddSection}>
              <Plus size={14} /> Add
            </button>
          </div>
          <div className="panel-body">
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className={`section-item ${sec.id === activeSection?.id ? 'active' : ''}`}
                onClick={() => setActiveSectionId(sec.id)}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {prefix} {idx + 1}
                  </div>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {sec.title}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 2 }} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title="Move Up"
                    onClick={() => handleMoveSection(idx, -1)}
                    disabled={idx === 0}
                  >
                    <ChevronUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon"
                    title="Move Down"
                    onClick={() => handleMoveSection(idx, 1)}
                    disabled={idx === sections.length - 1}
                  >
                    <ChevronDown size={13} />
                  </button>
                  {sections.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-icon"
                      title="Delete Section"
                      onClick={() => handleDeleteSection(sec.id)}
                    >
                      <Trash2 size={13} color="#dc2626" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* CENTER: WORD-LIKE EDITOR */}
        <main style={{ minWidth: 0 }}>
          {activeSection && (
            <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="badge badge-info">
                {prefix} {activeIndex + 1}
              </span>
              <input
                className="input"
                style={{ fontWeight: 600 }}
                value={activeSection.title}
                onChange={(e) => handleRenameSection(activeSection.id, e.target.value)}
                aria-label="Section Title"
              />
            </div>
          )}

          {activeSection && (
            <RichTextEditor
              sectionKey={activeSection.id}
              content={activeSection.content}
              onChange={handleContentChange}
              onEditorReady={(ed) => {
                editorRef.current = ed;
              }}
              headerConfig={project.headerFooter?.header || template.header}
              footerConfig={project.headerFooter?.footer || template.footer}
              citations={project.citations || []}
              recommendedSubheadings={template.sectionSchema?.recommendedSubheadings || []}
              pageNumber={activeIndex + 3}
              totalPages={sections.length + 3}
            />
          )}
        </main>

        {/* RIGHT DRAWER: MEDIA/OCR | AI RAG | VERSIONS */}
        <aside className="drawer-panel">
          <div className="tabs-bar">
            <button
              type="button"
              className={`tab-btn ${drawerTab === 'media' ? 'active' : ''}`}
              onClick={() => setDrawerTab('media')}
            >
              <ImagePlus size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Media &amp; OCR
            </button>
            <button
              type="button"
              className={`tab-btn ${drawerTab === 'rag' ? 'active' : ''}`}
              onClick={() => setDrawerTab('rag')}
            >
              <Sparkles size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              AI RAG
            </button>
            <button
              type="button"
              className={`tab-btn ${drawerTab === 'versions' ? 'active' : ''}`}
              onClick={() => setDrawerTab('versions')}
            >
              <History size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              History
            </button>
          </div>

          <div className="panel-body">
            {drawerTab === 'media' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Upload circuit diagrams or Virtual Lab screenshots. Tesseract OCR extracts text
                  automatically.
                </div>

                <input
                  className="input"
                  placeholder="Figure caption (e.g. Circuit Diagram)"
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                />

                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem' }}>
                  <input
                    type="checkbox"
                    checked={runOcr}
                    onChange={(e) => setRunOcr(e.target.checked)}
                  />
                  Run Tesseract OCR on upload
                </label>

                <label className="btn btn-primary btn-sm" style={{ justifyContent: 'center' }}>
                  <Upload size={14} /> {uploading ? 'Uploading & Scanning...' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                    disabled={uploading}
                  />
                </label>

                {mediaMsg && (
                  <div style={{ fontSize: '0.78rem', padding: 8, background: '#f8fafc', borderRadius: 6, border: '1px solid var(--border)' }}>
                    {mediaMsg}
                  </div>
                )}

                {uploads.map((u) => (
                  <div
                    key={u.id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: 10,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8
                    }}
                  >
                    <img
                      src={u.url}
                      alt={u.caption}
                      style={{ width: '100%', maxHeight: 130, objectFit: 'contain', background: '#f8fafc', borderRadius: 4 }}
                    />
                    <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{u.caption}</div>
                    {u.ocrText && (
                      <div style={{ fontSize: '0.75rem', background: '#f1f5f9', padding: 6, borderRadius: 4, maxHeight: 80, overflowY: 'auto' }}>
                        <strong>OCR:</strong> {u.ocrText}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => insertImageIntoEditor(u)}
                      >
                        Insert Figure
                      </button>
                      {u.ocrText && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => insertTextIntoEditor(u.ocrText)}
                        >
                          Insert OCR Text
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm btn-icon"
                        onClick={() => handleDeleteUpload(u.id)}
                      >
                        <Trash2 size={13} color="#dc2626" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {drawerTab === 'rag' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Open-book drafting grounded in your {project.citations?.length || 0} project
                  reference(s). Every claim includes a traceable citation.
                </div>

                <form onSubmit={handleRunRag} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <select
                    className="select"
                    value={draftMode}
                    onChange={(e) => setDraftMode(e.target.value)}
                  >
                    <option value="aim">Draft Aim / Objectives</option>
                    <option value="explanation">Draft Theory / Explanation</option>
                    <option value="results">Draft Results &amp; Conclusion</option>
                  </select>
                  <textarea
                    className="textarea"
                    rows={3}
                    placeholder={`Topic prompt (defaults to "${activeSection?.title || ''}")`}
                    value={ragPrompt}
                    onChange={(e) => setRagPrompt(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={ragLoading}>
                    <Sparkles size={14} /> {ragLoading ? 'Retrieving & Drafting...' : 'Generate Grounded Draft'}
                  </button>
                </form>

                {ragResult && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ border: '1px solid #bfdbfe', background: '#eff6ff', borderRadius: 8, padding: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span className="badge badge-info">{ragResult.mode}</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => insertTextIntoEditor(ragResult.draftText)}
                        >
                          Insert into Editor
                        </button>
                      </div>
                      <div style={{ fontSize: '0.82rem', whiteSpace: 'pre-wrap' }}>
                        {ragResult.draftText}
                      </div>
                    </div>

                    {ragResult.claimEvidence?.length > 0 && (
                      <div>
                        <strong style={{ fontSize: '0.8rem' }}>Citation Traceability</strong>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
                          {ragResult.claimEvidence.map((ev, i) => (
                            <div
                              key={i}
                              style={{
                                fontSize: '0.75rem',
                                border: '1px solid var(--border)',
                                borderRadius: 6,
                                padding: 8,
                                background: '#f8fafc'
                              }}
                            >
                              <div>
                                <span className="badge badge-success">@{ev.citationKey}</span>{' '}
                                <strong>{ev.sourceTitle}</strong>
                              </div>
                              <div style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                                Source excerpt: &ldquo;{ev.excerpt}&rdquo;
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {drawerTab === 'versions' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <form onSubmit={handleCreateSnapshot} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input
                    className="input"
                    placeholder="Snapshot commit message..."
                    value={snapshotMsg}
                    onChange={(e) => setSnapshotMsg(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Save size={14} /> Save Snapshot
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 8,
                        padding: 10,
                        background: '#f8fafc'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span className="badge">v{v.versionNumber}</span>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleRestore(v.id)}
                        >
                          <RotateCcw size={12} /> Restore
                        </button>
                      </div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 600, marginTop: 6 }}>
                        {v.message}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {new Date(v.createdAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
