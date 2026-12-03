import React, { useRef, useState } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  Code,
  FileCode2,
  Quote,
  List,
  ListOrdered,
  Link2,
  Minus,
  Eye,
  Columns2,
  PenLine,
  Check,
  Copy,
  Save,
} from 'lucide-react';
import BlogMarkdown from './BlogMarkdown';

const ACCENT_COLORS = [
  { name: 'Coral', hex: '#e06c50' },
  { name: 'Emerald', hex: '#34d399' },
  { name: 'Cobalt', hex: '#60a5fa' },
  { name: 'Violet', hex: '#a78bfa' },
  { name: 'Amber', hex: '#f59e0b' },
];

const CODE_LANGS = ['javascript', 'typescript', 'python', 'kotlin', 'bash', 'sql', 'json', 'css', 'html'];

const VISUAL_TYPES = [
  { id: 'code', label: 'Code Window' },
  { id: 'isometric', label: 'Isometric Grid' },
  { id: 'curve', label: 'Curve Graph' },
  { id: 'bezier', label: 'Vector Bezier' },
];

function extractFirstCodeBlock(md) {
  const m = md.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
  if (!m) return null;
  const lang = m[1] || 'javascript';
  const ext = lang === 'python' ? 'py' : lang === 'typescript' ? 'ts' : lang === 'kotlin' ? 'kt' : lang === 'javascript' ? 'js' : lang;
  return {
    codeLanguage: lang,
    codeFilename: `snippet.${ext}`,
    codePreview: m[2].trim().split('\n').slice(0, 9).join('\n'),
  };
}

export default function BlogEditor({ initialPost, authorName, onSave, onCancel }) {
  const [title, setTitle] = useState(initialPost?.title || '');
  const [excerpt, setExcerpt] = useState(initialPost?.excerpt || '');
  const [category, setCategory] = useState(initialPost?.category || 'My Philosophy');
  const [color, setColor] = useState(initialPost?.color || '#34d399');
  const [visual, setVisual] = useState(initialPost?.visual || 'code');
  const [codeLang, setCodeLang] = useState('python');
  const [viewMode, setViewMode] = useState('split'); // 'write' | 'split' | 'preview'
  const [content, setContent] = useState(
    initialPost?.content ||
      `Start writing your thoughts here...\n\n## Key Idea\n\nWrite clearly, share experiments, or drop a code block below:\n\n\`\`\`python\ndef explore(idea: str) -> str:\n    return f"Building {idea} with curiosity"\n\`\`\`\n\n> Curiosity is where every meaningful system begins.`
  );
  const [copiedJson, setCopiedJson] = useState(false);

  const textareaRef = useRef(null);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const readTime = `${Math.max(1, Math.ceil(wordCount / 180))} min read`;

  const applyWrap = (before, after = '', placeholder = 'text') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const insertCodeBlock = (lang = codeLang) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || '// Write your code here';
    const prefix = start > 0 && content[start - 1] !== '\n' ? '\n\n' : '';
    const block = `${prefix}\`\`\`${lang}\n${selected}\n\`\`\`\n`;
    const next = content.slice(0, start) + block + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + prefix.length + 3 + lang.length + 1;
      el.setSelectionRange(cursorPos, cursorPos + selected.length);
    });
  };

  const handleKeyDown = (e) => {
    // Real code-editor Tab indentation (2 spaces)
    if (e.key === 'Tab') {
      e.preventDefault();
      applyWrap('  ', '', '');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      applyWrap('**', '**', 'bold text');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      applyWrap('*', '*', 'italic text');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      insertCodeBlock(codeLang);
    }
  };

  const buildPostPayload = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const extracted = extractFirstCodeBlock(content);
    const slug =
      initialPost?.id ||
      (title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || `post-${Date.now()}`);

    return {
      id: slug,
      category: category.trim() || 'Thoughts',
      author: authorName || 'Daniel Njeru',
      date: initialPost?.date || dateStr,
      readTime,
      color,
      visual,
      title: title.trim() || 'Untitled Post',
      excerpt: excerpt.trim() || content.replace(/[#`*>\n]+/g, ' ').trim().slice(0, 140),
      content,
      ...(extracted || {}),
      isCustom: true,
    };
  };

  const handlePublish = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(buildPostPayload());
  };

  const handleCopyJson = () => {
    const payload = buildPostPayload();
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).catch(() => {});
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  return (
    <form className="editor-shell" onSubmit={handlePublish}>
      <div className="editor-top-row">
        <div>
          <div className="editor-kicker">{initialPost ? 'EDIT BLOG POST' : 'NEW BLOG POST'}</div>
          <h2 className="editor-heading">Write &amp; Format</h2>
        </div>
        <div className="editor-top-actions">
          <button type="button" className="bento-ghost-btn" onClick={handleCopyJson} title="Copy JSON for portfolioData.js">
            {copiedJson ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedJson ? 'JSON Copied' : 'Export JSON'}</span>
          </button>
          <button type="button" className="bento-ghost-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="bento-primary-btn" style={{ background: color }} disabled={!title.trim()}>
            <Save size={14} />
            <span>{initialPost ? 'Save Changes' : 'Publish Post'}</span>
          </button>
        </div>
      </div>

      {/* Metadata Controls */}
      <div className="editor-meta-grid">
        <input
          className="editor-title-input"
          type="text"
          placeholder="Post title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <input
          className="editor-excerpt-input"
          type="text"
          placeholder="Short subtitle or summary shown on the bento card..."
          value={excerpt}
          onChange={(e) => setExcerpt(e.target.value)}
        />

        <div className="editor-options-bar">
          <label className="editor-field">
            <span>Category</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. My Philosophy, AI, Craft"
            />
          </label>

          <label className="editor-field">
            <span>Card Visual</span>
            <select value={visual} onChange={(e) => setVisual(e.target.value)}>
              {VISUAL_TYPES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <div className="editor-field">
            <span>Accent Color</span>
            <div className="editor-swatches">
              {ACCENT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  className={`editor-swatch ${color === c.hex ? 'is-selected' : ''}`}
                  style={{ background: c.hex }}
                  onClick={() => setColor(c.hex)}
                  title={c.name}
                  aria-label={c.name}
                />
              ))}
            </div>
          </div>

          <div className="editor-stats">
            <span>{wordCount} words</span>
            <span>·</span>
            <span>{readTime}</span>
          </div>
        </div>
      </div>

      {/* Rich Text & Code Formatting Toolbar */}
      <div className="editor-toolbar">
        <div className="editor-toolbar-group">
          <button type="button" className="ed-tool" onClick={() => applyWrap('\n## ', '\n', 'Heading')} title="Heading 2">
            <Heading2 size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('\n### ', '\n', 'Subheading')} title="Heading 3">
            <Heading3 size={15} />
          </button>
          <span className="ed-sep" />
          <button type="button" className="ed-tool" onClick={() => applyWrap('**', '**', 'bold')} title="Bold (Ctrl+B)">
            <Bold size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('*', '*', 'italic')} title="Italic (Ctrl+I)">
            <Italic size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('`', '`', 'code')} title="Inline Code">
            <Code size={15} />
          </button>
          <span className="ed-sep" />
          <button type="button" className="ed-tool" onClick={() => applyWrap('\n> ', '\n', 'Quote')} title="Blockquote">
            <Quote size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('\n- ', '', 'List item')} title="Bullet List">
            <List size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('\n1. ', '', 'Step one')} title="Numbered List">
            <ListOrdered size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('[', '](https://)', 'link text')} title="Insert Link">
            <Link2 size={15} />
          </button>
          <button type="button" className="ed-tool" onClick={() => applyWrap('\n\n---\n\n', '', '')} title="Divider">
            <Minus size={15} />
          </button>
          <span className="ed-sep" />

          {/* Code Block Language Picker + Insert */}
          <div className="ed-code-picker">
            <select
              value={codeLang}
              onChange={(e) => setCodeLang(e.target.value)}
              aria-label="Code block language"
            >
              {CODE_LANGS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="ed-code-btn"
              onClick={() => insertCodeBlock(codeLang)}
              title="Insert Syntax-Highlighted Code Block (Ctrl+K)"
            >
              <FileCode2 size={14} />
              <span>Code Block</span>
            </button>
          </div>
        </div>

        {/* Write / Split / Preview Switcher */}
        <div className="editor-view-tabs">
          <button
            type="button"
            className={`ed-tab ${viewMode === 'write' ? 'is-active' : ''}`}
            onClick={() => setViewMode('write')}
          >
            <PenLine size={13} />
            <span>Write</span>
          </button>
          <button
            type="button"
            className={`ed-tab ${viewMode === 'split' ? 'is-active' : ''}`}
            onClick={() => setViewMode('split')}
          >
            <Columns2 size={13} />
            <span>Split</span>
          </button>
          <button
            type="button"
            className={`ed-tab ${viewMode === 'preview' ? 'is-active' : ''}`}
            onClick={() => setViewMode('preview')}
          >
            <Eye size={13} />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Editor & Live Preview Panes */}
      <div className={`editor-panes mode-${viewMode}`}>
        {viewMode !== 'preview' && (
          <textarea
            ref={textareaRef}
            className="editor-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write in Markdown... Use ```python or the Code Block button for syntax-highlighted code."
            spellCheck="true"
          />
        )}

        {viewMode !== 'write' && (
          <div className="editor-preview-pane">
            <div className="editor-preview-header">
              <span className="bento-cat-dot" style={{ background: color }} />
              <span>{category || 'Thoughts'}</span>
              <span>·</span>
              <span>{readTime}</span>
            </div>
            <h1 className="editor-preview-title">{title || 'Untitled Post'}</h1>
            {excerpt && <p className="editor-preview-excerpt">{excerpt}</p>}
            <BlogMarkdown content={content} accentColor={color} />
          </div>
        )}
      </div>
    </form>
  );
}
