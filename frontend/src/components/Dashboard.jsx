import { useState } from 'react';
import { BookTemplate, FileText, FolderOpen, Plus, Trash2, X } from 'lucide-react';

export default function Dashboard({
  projects,
  templates,
  onOpenProject,
  onCreateProject,
  onDeleteProject,
  onCreateTemplate
}) {
  const [showNewModal, setShowNewModal] = useState(false);
  const [showTplModal, setShowTplModal] = useState(false);
  const [title, setTitle] = useState('ECE Virtual Lab Assignment');
  const [templateId, setTemplateId] = useState(templates[0]?.id || 'gat-virtual-lab');
  const [seedSampleData, setSeedSampleData] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  // Custom template builder state
  const [tplId, setTplId] = useState('custom-course-lab');
  const [tplName, setTplName] = useState('Custom Course Lab Template');
  const [tplInst, setTplInst] = useState('Global Academy of Technology');
  const [tplDept, setTplDept] = useState('Computer Science and Engineering');
  const [tplDocTitle, setTplDocTitle] = useState('Laboratory Practical Record');
  const [tplPrefix, setTplPrefix] = useState('Lab Module');
  const [tplFieldsRaw, setTplFieldsRaw] = useState(
    'Subject, Subject Code, Student Name, USN, Faculty Incharge'
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError('');
    try {
      await onCreateProject({ title: title.trim(), templateId, seedSampleData });
      setShowNewModal(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const fields = tplFieldsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((label) => ({
          key: label.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
          label,
          type: 'text',
          required: false,
          placeholder: `Enter ${label}`,
          defaultValue: ''
        }));

      const newTpl = {
        id: tplId.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
        name: tplName,
        description: `Custom template for ${tplDept}`,
        institution: tplInst,
        pageSetup: {
          pageSize: 'A4',
          marginsInches: { top: 0.9, bottom: 0.75, left: 0.85, right: 0.85 },
          fontFamily: 'Times New Roman',
          fontSizePt: 11
        },
        header: {
          enabled: true,
          title: tplInst.toUpperCase(),
          subtitles: ['Academic Coursework Submission'],
          department: tplDept,
          showDivider: true
        },
        footer: {
          enabled: true,
          leftText: tplDocTitle,
          showPageNumbers: true,
          pageNumberFormat: 'Page {current} of {total}'
        },
        coverPage: {
          documentTitle: tplDocTitle,
          badgeText: '',
          fields:
            fields.length > 0
              ? fields
              : [{ key: 'student_name', label: 'Student Name', type: 'text', required: true }]
        },
        toc: {
          enabled: true,
          title: 'INDEX',
          style: 'both',
          columns: ['SL.NO', 'TOPICS']
        },
        sectionSchema: {
          itemPrefix: tplPrefix,
          numberingStyle: 'numeric',
          recommendedSubheadings: ['Aim', 'Theory', 'Procedure', 'Observations', 'Results'],
          defaultContentBlocks: []
        },
        signOff: {
          enabled: true,
          leftLabel: 'Faculty Incharge',
          leftDetailsKey: 'faculty_incharge',
          rightLabel: 'HOD',
          rightDetails: tplDept
        },
        pptThemeDefault: 'academic-navy'
      };

      await onCreateTemplate(newTpl);
      setTemplateId(newTpl.id);
      setShowTplModal(false);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="dashboard-shell">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: 16,
          marginBottom: 24
        }}
      >
        <div>
          <span className="badge badge-info" style={{ marginBottom: 8 }}>
            Configurable Academic Report &amp; Slide Automation
          </span>
          <h1 style={{ margin: '4px 0', fontSize: '1.75rem' }}>Project Dashboard</h1>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem' }}>
            Create structured academic reports &amp; PowerPoint decks from configurable templates,
            OCR screenshots, and grounded RAG citations.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn" onClick={() => setShowTplModal(true)}>
            <BookTemplate size={16} /> New Template
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setShowNewModal(true)}>
            <Plus size={16} /> New Project
          </button>
        </div>
      </div>

      {error && (
        <div
          className="card"
          style={{ padding: 12, marginBottom: 16, borderColor: '#fca5a5', background: '#fef2f2', color: '#991b1b' }}
        >
          {error}
        </div>
      )}

      <h2 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Your Projects ({projects.length})</h2>
      {projects.length === 0 ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <FileText size={36} color="#64748b" style={{ marginBottom: 8 }} />
          <h3 style={{ margin: '6px 0' }}>No projects yet</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: 16 }}>
            Launch a new project using the Virtual Lab Assignment template or Academic Report
            template.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setShowNewModal(true)}>
            <Plus size={16} /> Create First Project
          </button>
        </div>
      ) : (
        <div className="grid-3">
          {projects.map((p) => (
            <div key={p.id} className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{p.title}</h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Template: {templates.find((t) => t.id === p.templateId)?.name || p.templateId}
                  </span>
                </div>
                <span className="badge">Step {p.currentStep}/4</span>
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <div>{p.sections?.length || 0} section(s) · {p.citations?.length || 0} reference(s)</div>
                <div>Updated: {new Date(p.updatedAt).toLocaleString()}</div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onOpenProject(p.id)}
                >
                  <FolderOpen size={14} /> Open Studio
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  title="Delete project"
                  onClick={() => onDeleteProject(p.id)}
                >
                  <Trash2 size={14} color="#dc2626" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 style={{ fontSize: '1.05rem', marginTop: 32, marginBottom: 12 }}>
        Available Templates ({templates.length})
      </h2>
      <div className="grid-2">
        {templates.map((t) => (
          <div key={t.id} className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{t.name}</strong>
              <span className={`badge ${t.isBuiltin ? 'badge-info' : 'badge-success'}`}>
                {t.isBuiltin ? 'Built-in Preset' : 'Custom'}
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: '8px 0' }}>
              {t.description}
            </p>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Cover fields: {t.coverPage?.fields?.map((f) => f.label).join(', ')}
            </div>
          </div>
        ))}
      </div>

      {showNewModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Create New Report &amp; Slide Project</h3>
              <button type="button" className="btn btn-icon" onClick={() => setShowNewModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>
                  Project Title
                </label>
                <input
                  className="input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, marginBottom: 4 }}>
                  Document Template
                </label>
                <select
                  className="select"
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={seedSampleData}
                  onChange={(e) => setSeedSampleData(e.target.checked)}
                />
                Pre-populate with sample ECE Virtual Lab experiments &amp; BibTeX references
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setShowNewModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTplModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>Create Custom Course Template</h3>
              <button type="button" className="btn btn-icon" onClick={() => setShowTplModal(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Template ID (slug)</label>
                  <input className="input" value={tplId} onChange={(e) => setTplId(e.target.value)} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Template Name</label>
                  <input className="input" value={tplName} onChange={(e) => setTplName(e.target.value)} required />
                </div>
              </div>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Institution Header</label>
                  <input className="input" value={tplInst} onChange={(e) => setTplInst(e.target.value)} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Department</label>
                  <input className="input" value={tplDept} onChange={(e) => setTplDept(e.target.value)} required />
                </div>
              </div>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Cover Document Title</label>
                  <input className="input" value={tplDocTitle} onChange={(e) => setTplDocTitle(e.target.value)} required />
                </div>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Section Prefix</label>
                  <input className="input" value={tplPrefix} onChange={(e) => setTplPrefix(e.target.value)} required />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  Cover Metadata Fields (comma-separated)
                </label>
                <input
                  className="input"
                  value={tplFieldsRaw}
                  onChange={(e) => setTplFieldsRaw(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn" onClick={() => setShowTplModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
