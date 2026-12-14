import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import RichTextEditor from '../components/RichTextEditor.jsx';

describe('ScholarCraft Studio Frontend', () => {
  it('renders the Project Dashboard and loaded templates from API', async () => {
    const mockFetch = vi.fn((url) => {
      if (url.includes('/api/templates')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              templates: [
                {
                  id: 'gat-virtual-lab',
                  name: 'Virtual Lab / Tool-Based Assignment',
                  description: 'Lab report template',
                  isBuiltin: true,
                  coverPage: { documentTitle: 'Tool Based Assignment', fields: [] }
                }
              ]
            })
        });
      }
      if (url.includes('/api/projects')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              projects: [
                {
                  id: 'proj_1',
                  title: 'ECE Virtual Lab Report',
                  templateId: 'gat-virtual-lab',
                  currentStep: 1,
                  sections: [{ id: 'sec-1', title: 'Ohm Law' }],
                  citations: [],
                  updatedAt: new Date().toISOString()
                }
              ]
            })
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });

    vi.stubGlobal('fetch', mockFetch);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Project Dashboard')).toBeInTheDocument();
      expect(screen.getByText('ECE Virtual Lab Report')).toBeInTheDocument();
      expect(screen.getByText('Virtual Lab / Tool-Based Assignment')).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });

  it('renders Word-like RichTextEditor with running header, footer, and toolbar', () => {
    render(
      <RichTextEditor
        sectionKey="sec-1"
        content={{ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello Lab' }] }] }}
        onChange={() => {}}
        headerConfig={{
          enabled: true,
          title: 'GLOBAL ACADEMY OF TECHNOLOGY',
          subtitles: ['Approved by AICTE'],
          department: 'ECE'
        }}
        footerConfig={{
          enabled: true,
          leftText: 'Virtual Lab Report',
          showPageNumbers: true
        }}
        citations={[{ key: 'boylestad2016', title: 'Circuit Analysis' }]}
        recommendedSubheadings={['Aim', 'Results']}
        pageNumber={3}
        totalPages={12}
      />
    );

    expect(screen.getByRole('toolbar')).toBeInTheDocument();
    expect(screen.getByText('GLOBAL ACADEMY OF TECHNOLOGY')).toBeInTheDocument();
    expect(screen.getByText('Page 3 of 12')).toBeInTheDocument();
  });
});
