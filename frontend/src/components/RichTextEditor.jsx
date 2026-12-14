import { useEffect, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableHeader from '@tiptap/extension-table-header';
import TableCell from '@tiptap/extension-table-cell';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Code,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2
} from 'lucide-react';

/**
 * Word-like Rich Text Editor built on Tiptap / ProseMirror.
 * Renders a paginated paper canvas with live running header, footer, and page numbers.
 */
export default function RichTextEditor({
  sectionKey,
  content,
  onChange,
  onEditorReady,
  headerConfig,
  footerConfig,
  citations = [],
  recommendedSubheadings = [],
  pageNumber = 1,
  totalPages = 1
}) {
  const [selectedCitation, setSelectedCitation] = useState('');

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Highlight,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Image.configure({ inline: false }),
      Placeholder.configure({
        placeholder: 'Write Aim, Components, Explanation, Observations, and Results here...'
      })
    ],
    content: content || { type: 'doc', content: [{ type: 'paragraph' }] },
    onUpdate: ({ editor: ed }) => {
      onChange({
        json: ed.getJSON(),
        text: ed.getText()
      });
    }
  });

  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!editor) return;
    const nextDoc = content || { type: 'doc', content: [{ type: 'paragraph' }] };
    const currentStr = JSON.stringify(editor.getJSON());
    const nextStr = JSON.stringify(nextDoc);
    if (currentStr !== nextStr) {
      editor.commands.setContent(nextDoc, false);
    }
  }, [sectionKey, content, editor]);

  if (!editor) return null;

  const insertCitation = (key) => {
    if (!key) return;
    editor.chain().focus().insertContent(` [@${key}]`).run();
    setSelectedCitation('');
  };

  const insertTemplateBlock = (heading) => {
    if (!heading) return;
    editor
      .chain()
      .focus()
      .insertContent([
        { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: heading }] },
        { type: 'paragraph', content: [{ type: 'text', text: '' }] }
      ])
      .run();
  };

  return (
    <div className="word-shell" data-testid="word-rich-editor">
      <div className="editor-toolbar" role="toolbar" aria-label="Formatting toolbar">
        <button
          type="button"
          className="toolbar-btn"
          title="Undo"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          className="toolbar-btn"
          title="Redo"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
        >
          <Redo2 size={15} />
        </button>

        <div className="toolbar-divider" />

        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('heading', { level: 1 }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        >
          H1
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('heading', { level: 2 }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          H2
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('heading', { level: 3 }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          H3
        </button>

        <div className="toolbar-divider" />

        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('bold') ? 'is-active' : ''}`}
          title="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('italic') ? 'is-active' : ''}`}
          title="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('underline') ? 'is-active' : ''}`}
          title="Underline"
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('strike') ? 'is-active' : ''}`}
          title="Strikethrough"
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('highlight') ? 'is-active' : ''}`}
          title="Highlight"
          onClick={() => editor.chain().focus().toggleHighlight().run()}
        >
          <Highlighter size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('codeBlock') ? 'is-active' : ''}`}
          title="Code / Formula Block"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <Code size={15} />
        </button>

        <div className="toolbar-divider" />

        <button
          type="button"
          className={`toolbar-btn ${editor.isActive({ textAlign: 'left' }) ? 'is-active' : ''}`}
          title="Align Left"
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
        >
          <AlignLeft size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive({ textAlign: 'center' }) ? 'is-active' : ''}`}
          title="Align Center"
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
        >
          <AlignCenter size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive({ textAlign: 'right' }) ? 'is-active' : ''}`}
          title="Align Right"
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
        >
          <AlignRight size={15} />
        </button>

        <div className="toolbar-divider" />

        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('bulletList') ? 'is-active' : ''}`}
          title="Bullet List"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List size={15} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${editor.isActive('orderedList') ? 'is-active' : ''}`}
          title="Numbered List"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={15} />
        </button>
        <button
          type="button"
          className="toolbar-btn"
          title="Insert 3x3 Table"
          onClick={() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          }
        >
          <TableIcon size={15} /> Table
        </button>
        {editor.isActive('table') && (
          <>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => editor.chain().focus().addRowAfter().run()}
            >
              +Row
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => editor.chain().focus().addColumnAfter().run()}
            >
              +Col
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => editor.chain().focus().deleteTable().run()}
            >
              Del Table
            </button>
          </>
        )}

        <div className="toolbar-divider" />

        {recommendedSubheadings.length > 0 && (
          <select
            className="select"
            style={{ width: 'auto', padding: '4px 8px', fontSize: '0.78rem' }}
            value=""
            onChange={(e) => insertTemplateBlock(e.target.value)}
            aria-label="Insert Template Block"
          >
            <option value="">+ Section Block...</option>
            {recommendedSubheadings.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        )}

        {citations.length > 0 && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <BookOpen size={14} color="#1e3a8a" />
            <select
              className="select"
              style={{ width: 'auto', maxWidth: 165, padding: '4px 8px', fontSize: '0.78rem' }}
              value={selectedCitation}
              onChange={(e) => insertCitation(e.target.value)}
              aria-label="Cite Reference"
            >
              <option value="">Cite [@key]...</option>
              {citations.map((c) => (
                <option key={c.key} value={c.key}>
                  [@{c.key}] — {c.title.slice(0, 28)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="word-page-viewport">
        <div className="word-paper">
          <div>
            {headerConfig?.enabled && (
              <div className="paper-running-header">
                {headerConfig.title && <h4>{headerConfig.title}</h4>}
                {(headerConfig.subtitles || []).map((s, idx) => (
                  <p key={idx}>{s}</p>
                ))}
                {headerConfig.department && (
                  <p style={{ fontWeight: 700, marginTop: 2 }}>{headerConfig.department}</p>
                )}
              </div>
            )}

            <EditorContent editor={editor} />
          </div>

          {footerConfig?.enabled && (
            <div className="paper-running-footer">
              <span>{footerConfig.leftText || ''}</span>
              {footerConfig.showPageNumbers !== false && (
                <span>
                  Page {pageNumber} of {totalPages}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
