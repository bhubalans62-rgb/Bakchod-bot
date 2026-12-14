import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Home } from 'lucide-react';
import { api } from './api/client.js';
import Dashboard from './components/Dashboard.jsx';
import StepEditor from './components/StepEditor.jsx';
import StepMetadata from './components/StepMetadata.jsx';
import StepPreviewExport from './components/StepPreviewExport.jsx';
import StepReferences from './components/StepReferences.jsx';

const WORKFLOW_STEPS = [
  { num: 1, label: 'Metadata & Cover' },
  { num: 2, label: 'References' },
  { num: 3, label: 'Editor & AI RAG' },
  { num: 4, label: 'Preview & Export' }
];

export default function App() {
  const [templates, setTemplates] = useState([]);
  const [projects, setProjects] = useState([]);
  const [activeProject, setActiveProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [error, setError] = useState('');
  const autosaveTimer = useRef(null);

  const refreshLists = useCallback(async () => {
    try {
      const [tRes, pRes] = await Promise.all([api.listTemplates(), api.listProjects()]);
      setTemplates(tRes.templates || []);
      setProjects(pRes.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshLists();
  }, [refreshLists]);

  const handleOpenProject = async (id) => {
    const res = await api.getProject(id);
    setActiveProject(res.project);
    setSaveStatus('Saved');
  };

  const handleCreateProject = async (payload) => {
    const res = await api.createProject(payload);
    setProjects((prev) => [res.project, ...prev]);
    setActiveProject(res.project);
    setSaveStatus('Saved');
  };

  const handleDeleteProject = async (id) => {
    await api.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeProject?.id === id) setActiveProject(null);
  };

  const handleCreateTemplate = async (tpl) => {
    const res = await api.saveTemplate(tpl);
    setTemplates((prev) => [...prev, res.template]);
  };

  const scheduleAutosave = (projectId, patch) => {
    setSaveStatus('Saving...');
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(async () => {
      try {
        const res = await api.updateProject(projectId, patch);
        setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
        setSaveStatus('Saved');
      } catch {
        setSaveStatus('Save failed');
      }
    }, 550);
  };

  const handleChangeProject = (patch) => {
    if (!activeProject) return;
    const updated = { ...activeProject, ...patch };
    setActiveProject(updated);
    scheduleAutosave(activeProject.id, patch);
  };

  const handleStepChange = (stepNum) => {
    handleChangeProject({ currentStep: stepNum });
  };

  const handleSaveSnapshot = async (message) => {
    if (!activeProject) return;
    await api.updateProject(activeProject.id, {
      title: activeProject.title,
      metadata: activeProject.metadata,
      headerFooter: activeProject.headerFooter,
      sections: activeProject.sections,
      citations: activeProject.citations,
      slidesConfig: activeProject.slidesConfig,
      currentStep: activeProject.currentStep
    });
    await api.createVersion(activeProject.id, message);
    setSaveStatus('Saved');
  };

  const handleRestoreSnapshot = async (versionId) => {
    if (!activeProject) return;
    const res = await api.restoreVersion(activeProject.id, versionId);
    setActiveProject(res.project);
    setSaveStatus('Restored');
  };

  const activeTemplate =
    templates.find((t) => t.id === activeProject?.templateId) || templates[0];

  return (
    <div>
      <header className="topbar">
        <div className="brand">
          <BookOpen size={20} />
          <span>ScholarCraft Studio</span>
        </div>

        {activeProject && (
          <nav className="stepper" aria-label="Project workflow steps">
            {WORKFLOW_STEPS.map((s) => (
              <button
                key={s.num}
                type="button"
                className={`step-pill ${activeProject.currentStep === s.num ? 'active' : ''}`}
                onClick={() => handleStepChange(s.num)}
              >
                <span className="step-num">{s.num}</span>
                {s.label}
              </button>
            ))}
          </nav>
        )}

        <div>
          {activeProject ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setActiveProject(null);
                refreshLists();
              }}
            >
              <Home size={14} /> Dashboard
            </button>
          ) : (
            <span className="badge badge-info">MVP Vertical Slice</span>
          )}
        </div>
      </header>

      {loading ? (
        <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading ScholarCraft workspace...
        </div>
      ) : error ? (
        <div className="dashboard-shell">
          <div className="card" style={{ padding: 20, color: '#991b1b' }}>
            Failed to connect to backend API: {error}. Ensure the backend server is running on port
            4000.
          </div>
        </div>
      ) : !activeProject ? (
        <Dashboard
          projects={projects}
          templates={templates}
          onOpenProject={handleOpenProject}
          onCreateProject={handleCreateProject}
          onDeleteProject={handleDeleteProject}
          onCreateTemplate={handleCreateTemplate}
        />
      ) : (
        <>
          {activeProject.currentStep === 1 && activeTemplate && (
            <StepMetadata
              project={activeProject}
              template={activeTemplate}
              onChangeProject={handleChangeProject}
              onNext={() => handleStepChange(2)}
            />
          )}
          {activeProject.currentStep === 2 && (
            <StepReferences
              project={activeProject}
              onChangeProject={handleChangeProject}
              onPrev={() => handleStepChange(1)}
              onNext={() => handleStepChange(3)}
            />
          )}
          {activeProject.currentStep === 3 && activeTemplate && (
            <StepEditor
              project={activeProject}
              template={activeTemplate}
              saveStatus={saveStatus}
              onChangeProject={handleChangeProject}
              onSaveSnapshot={handleSaveSnapshot}
              onRestoreSnapshot={handleRestoreSnapshot}
              onPrev={() => handleStepChange(2)}
              onNext={() => handleStepChange(4)}
            />
          )}
          {activeProject.currentStep === 4 && activeTemplate && (
            <StepPreviewExport
              project={activeProject}
              template={activeTemplate}
              onChangeProject={handleChangeProject}
              onPrev={() => handleStepChange(3)}
            />
          )}
        </>
      )}
    </div>
  );
}
