const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers
    },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  listTemplates: () => request('/templates'),
  saveTemplate: (template) =>
    request('/templates', { method: 'POST', body: JSON.stringify(template) }),

  listProjects: () => request('/projects'),
  getProject: (id) => request(`/projects/${id}`),
  createProject: (payload) =>
    request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id, patch) =>
    request(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteProject: (id) =>
    request(`/projects/${id}`, { method: 'DELETE' }),

  listVersions: (id) => request(`/projects/${id}/versions`),
  createVersion: (id, message) =>
    request(`/projects/${id}/versions`, { method: 'POST', body: JSON.stringify({ message }) }),
  restoreVersion: (id, versionId) =>
    request(`/projects/${id}/versions/${versionId}/restore`, { method: 'POST' }),

  listUploads: (id) => request(`/projects/${id}/uploads`),
  uploadImage: (id, file, caption, runOcr = true) => {
    const fd = new FormData();
    fd.append('image', file);
    fd.append('caption', caption || '');
    fd.append('runOcr', String(runOcr));
    return request(`/projects/${id}/uploads`, { method: 'POST', body: fd });
  },
  deleteUpload: (id, uploadId) =>
    request(`/projects/${id}/uploads/${uploadId}`, { method: 'DELETE' }),

  parseBibtex: (bibtex) =>
    request('/bibtex/parse', { method: 'POST', body: JSON.stringify({ bibtex }) }),
  draftWithRag: (id, payload) =>
    request(`/projects/${id}/ai/draft`, { method: 'POST', body: JSON.stringify(payload) }),

  listThemes: () => request('/export/themes'),
  getDocxUrl: (id) => `${API_BASE}/projects/${id}/export/docx`,
  getPptxUrl: (id, theme) =>
    `${API_BASE}/projects/${id}/export/pptx${theme ? `?theme=${encodeURIComponent(theme)}` : ''}`
};
