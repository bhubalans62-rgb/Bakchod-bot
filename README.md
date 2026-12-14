<<<<<<< HEAD
# ScholarCraft Studio (`AUTOMATE.BETA`)

A full-stack web application that automates the creation of structured **academic lab reports (`.docx`)** and **PowerPoint presentations (`.pptx`)** from configurable templates, rich-text editing, OCR screenshot extraction, BibTeX references, and grounded open-book RAG citations.

## Architecture & Project Structure

```text
AUTOMATE.BETA/
├── templates/
│   ├── schema.json                         # JSON Schema for configurable report templates
│   └── presets/
│       ├── gat-virtual-lab.json            # Inspired by 42-page Virtual Lab Assignment PDF
│       └── ieee-academic-report.json       # General academic/research report preset
├── backend/
│   └── src/
│       ├── app.js                          # Express app factory (Helmet, CORS, Rate Limit)
│       ├── server.js                       # Server entrypoint (PORT=4000)
│       ├── db/database.js                  # Node 24 built-in SQLite (node:sqlite) store
│       ├── routes/                         # templates, projects, uploads, ai, export
│       └── services/
│           ├── templateService.js          # Template validation (Zod) & preset seeding
│           ├── projectService.js           # Project CRUD & git-like version snapshots
│           ├── bibtexService.js            # BibTeX parser & IEEE/APA citation formatter
│           ├── ragService.js               # BM25 RAG retriever + optional OpenAI + claim traceability
│           ├── ocrService.js               # Tesseract.js image OCR extraction
│           ├── docxService.js              # Word (.docx) generator via `docx`
│           ├── pptxService.js              # PowerPoint (.pptx) generator via `pptxgenjs`
│           └── sanitizeService.js          # XSS/path-traversal & magic-byte image validation
├── frontend/
│   └── src/
│       ├── components/
│       │   ├── Dashboard.jsx               # Project & custom template studio
│       │   ├── StepMetadata.jsx            # Step 1: Dynamic cover fields + header/footer layout
│       │   ├── StepReferences.jsx          # Step 2: BibTeX import & reference knowledge base
│       │   ├── StepEditor.jsx              # Step 3: Multi-section studio + Media/OCR + AI RAG + History
│       │   ├── RichTextEditor.jsx          # Word-like Tiptap/ProseMirror page-layout editor
│       │   └── StepPreviewExport.jsx       # Step 4: Live Report/Slide preview + DOCX/PPTX download
│       └── api/client.js                   # Frontend API client
└── .github/workflows/ci.yml                # GitHub Actions CI pipeline
```

## Key Features Implemented

1. **Configurable Template System** (`templates/schema.json` + SQLite):
   - Supports any institution, course, cover metadata fields, running headers/footers, page numbers, TOC/Index format, section prefixes, and sign-off blocks without hard-coding.
   - Includes a **Virtual Lab Assignment** preset modeled after the 42-page GAT Virtual Lab PDF (`Subject`, `Subject Code`, `Name`, `USN`, `Section`, `Faculty Incharge`, `Tool Used`, `SDG Mapping`, `INDEX` table, numbered experiments, Faculty/HOD sign-off) plus an **Academic Technical Report** preset and UI template creator.
2. **Word-like Rich-Text Editor** (`RichTextEditor.jsx`):
   - Built with Tiptap/ProseMirror: headings (`H1–H3`), bold/italic/underline/strike/highlight/code, text alignment, bullet/numbered lists, resizable tables, uploaded images with captions, inline `[@key]` citation insertion, and a paginated page frame displaying live running headers, footers, and page numbers.
3. **DOCX & PPTX Export Pipelines**:
   - **DOCX (`docx`)**: Generates valid `.docx` files with running header/footer, `Page X of Y`, cover page, `INDEX` table + Word `TableOfContents`, Tiptap AST conversion (tables, lists, embedded images with numbered `Figure X.Y` captions), IEEE bibliography, and sign-off page.
   - **PPTX (`pptxgenjs`)**: Generates themed `.pptx` decks (`gat-classic`, `academic-navy`, `minimal-slate`) with slide master, cover slide, agenda table, section bullets + embedded figures, **auto-generated native charts** from numeric observation tables, and references slide.
4. **Image Upload & Tesseract OCR**:
   - Validates image magic bytes (PNG/JPEG/GIF/WEBP), guards against path traversal, extracts text via `tesseract.js`, and lets users insert either the captioned figure or extracted OCR text into any section.
5. **Open-Book RAG Drafting with Citation Traceability**:
   - Uses BM25 retrieval over the user's BibTeX/manual reference library (and optionally `OPENAI_API_KEY` when configured) so every generated sentence includes `[@key]` citations and expandable source-excerpt evidence cards.
6. **Autosave & Version Snapshots**:
   - Debounced autosave in the editor plus explicit named snapshots (`project_versions`) with one-click restore.
7. **Security & Privacy**:
   - `helmet` headers, CORS allowlist, rate limiting, Zod schema validation, Tiptap/HTML input sanitization, strict magic-byte upload checks, and safe path resolution.

## Prerequisites & Local Setup

- **Node.js 24+** (uses built-in `node:sqlite` and `node:test`)
- **npm 10+**

1. Install dependencies:
   ```bash
   npm install --prefix backend
   npm install --prefix frontend
   ```
2. (Optional) Configure environment variables:
   ```bash
   cp .env.example .env
   ```
3. Run both backend (port `4000`) and frontend (port `5173`) in development:
   ```bash
   npm run dev --prefix backend
   npm run dev --prefix frontend
   ```
   Then open `http://localhost:5173`.

## Running Tests & Production Build

```bash
npm test --prefix backend
npm test --prefix frontend
npm run build --prefix frontend
```

## Future Work / Scope Notes

- **PDF Export via LibreOffice/Headless Chromium**: Currently exports native `.docx` and `.pptx` directly in Node.js; direct `.pdf` rendering can be added via `soffice --headless --convert-to pdf` or Playwright print-to-PDF.
- **Multi-user Authentication**: Current MVP runs as a local single-workspace studio; JWT/OAuth user accounts and role-based project sharing can be layered onto the SQLite/PostgreSQL schema.
- **DOCX/PPTX Round-trip Import**: Importing existing `.docx` files via `mammoth` into Tiptap JSON is planned for future iterations.
=======
# Bakchod-bot
Our project investigates privacy-preserving AI approaches that minimize sensitive data exposure while enabling secure AI processing and insights. 
>>>>>>> 3e720dfbfcc2346e22bd324fe4f58c61eb7507d5
