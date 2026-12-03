import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

const KEYWORDS = new Set([
  'function', 'const', 'let', 'var', 'return', 'if', 'else', 'for', 'while', 'import', 'export',
  'default', 'from', 'class', 'extends', 'new', 'async', 'await', 'try', 'catch', 'throw',
  'def', 'elif', 'pass', 'with', 'as', 'in', 'not', 'and', 'or', 'True', 'False', 'None',
  'true', 'false', 'null', 'undefined', 'interface', 'type', 'enum', 'public', 'private',
  'val', 'fun', 'object', 'when', 'SELECT', 'FROM', 'WHERE', 'JOIN', 'ORDER', 'BY', 'LIMIT',
]);

export function highlightCodeLine(line) {
  // Single-line comments (# or //)
  const commentMatch = line.match(/(\/\/.*$|#.*$)/);
  const codePart = commentMatch ? line.slice(0, commentMatch.index) : line;
  const commentPart = commentMatch ? commentMatch[0] : '';

  const tokens = [];
  const regex = /("[^"]*"|'[^']*'|`[^`]*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b(?=\s*\()|\b[A-Za-z_]\w*\b)/g;
  let lastIndex = 0;
  let m;

  while ((m = regex.exec(codePart)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ type: 'plain', text: codePart.slice(lastIndex, m.index) });
    }
    const word = m[0];
    if (word.startsWith('"') || word.startsWith("'") || word.startsWith('`')) {
      tokens.push({ type: 'string', text: word });
    } else if (/^\d/.test(word)) {
      tokens.push({ type: 'number', text: word });
    } else if (KEYWORDS.has(word)) {
      tokens.push({ type: 'keyword', text: word });
    } else if (codePart[m.index + word.length] === '(') {
      tokens.push({ type: 'fn', text: word });
    } else {
      tokens.push({ type: 'plain', text: word });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < codePart.length) {
    tokens.push({ type: 'plain', text: codePart.slice(lastIndex) });
  }
  if (commentPart) {
    tokens.push({ type: 'comment', text: commentPart });
  }

  return tokens;
}

export function CodeWindow({ code, language = 'javascript', filename = '', compact = false }) {
  const [copied, setCopied] = useState(false);
  const lines = (code || '').replace(/\n$/, '').split('\n');
  const title = filename || (language ? `snippet.${language === 'python' ? 'py' : language === 'typescript' ? 'ts' : language === 'kotlin' ? 'kt' : language === 'javascript' ? 'js' : language}` : 'code');

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className={`bento-code-win ${compact ? 'is-compact' : ''}`}>
      <div className="bento-code-bar">
        <div className="bento-code-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="bento-code-file">{title}</span>
        {!compact && (
          <button type="button" className="bento-code-copy" onClick={handleCopy} title="Copy code">
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? 'Copied' : language || 'Copy'}</span>
          </button>
        )}
      </div>
      <pre className="bento-code-pre">
        <code>
          {lines.map((line, idx) => {
            const toks = highlightCodeLine(line);
            return (
              <div className="bento-code-line" key={idx}>
                <span className="bento-code-ln">{idx + 1}</span>
                <span className="bento-code-src">
                  {toks.length === 0
                    ? ' '
                    : toks.map((t, ti) => (
                        <span key={ti} className={t.type === 'plain' ? undefined : `tok-${t.type}`}>
                          {t.text}
                        </span>
                      ))}
                </span>
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}

function renderInline(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m;
  let k = 0;

  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(text.slice(last, m.index));
    }
    const token = m[0];
    if (token.startsWith('**')) {
      parts.push(<strong key={k++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*')) {
      parts.push(<em key={k++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`')) {
      parts.push(
        <code className="md-inline-code" key={k++}>
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('[')) {
      const lm = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm) {
        parts.push(
          <a key={k++} href={lm[2]} target="_blank" rel="noreferrer" className="md-link">
            {lm[1]}
          </a>
        );
      }
    }
    last = regex.lastIndex;
  }

  if (last < text.length) {
    parts.push(text.slice(last));
  }
  return parts;
}

export default function BlogMarkdown({ content = '', accentColor = '#e06c50' }) {
  const blocks = [];
  const lines = content.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block ```lang
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim() || 'javascript';
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', text: line.slice(4) });
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push({ type: 'h2', text: line.slice(3) });
      i++;
      continue;
    }

    if (line.trim() === '---') {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Standalone Markdown image: ![caption](url)
    const imgMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      blocks.push({ type: 'img', alt: imgMatch[1], src: imgMatch[2] });
      i++;
      continue;
    }

    if (line.startsWith('> ')) {
      const qLines = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        qLines.push(lines[i].slice(2));
        i++;
      }
      blocks.push({ type: 'quote', text: qLines.join(' ') });
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''));
        i++;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // Regular paragraph
    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].startsWith('## ') &&
      !lines[i].startsWith('### ') &&
      !lines[i].startsWith('> ') &&
      !/^[-*]\s+/.test(lines[i]) &&
      !/^\d+\.\s+/.test(lines[i]) &&
      !/^!\[[^\]]*\]\([^)]+\)$/.test(lines[i].trim()) &&
      lines[i].trim() !== '---'
    ) {
      pLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'p', text: pLines.join(' ') });
  }

  return (
    <div className="md-body">
      {blocks.map((b, idx) => {
        if (b.type === 'h2') return <h2 key={idx}>{renderInline(b.text)}</h2>;
        if (b.type === 'h3') return <h3 key={idx}>{renderInline(b.text)}</h3>;
        if (b.type === 'hr') return <hr key={idx} className="md-hr" />;
        if (b.type === 'quote') {
          return (
            <blockquote key={idx} className="md-quote" style={{ borderLeftColor: accentColor }}>
              {renderInline(b.text)}
            </blockquote>
          );
        }
        if (b.type === 'ul') {
          return (
            <ul key={idx} className="md-list">
              {b.items.map((it, ii) => (
                <li key={ii}>{renderInline(it)}</li>
              ))}
            </ul>
          );
        }
        if (b.type === 'ol') {
          return (
            <ol key={idx} className="md-list">
              {b.items.map((it, ii) => (
                <li key={ii}>{renderInline(it)}</li>
              ))}
            </ol>
          );
        }
        if (b.type === 'code') {
          return <CodeWindow key={idx} code={b.code} language={b.lang} />;
        }
        if (b.type === 'img') {
          return (
            <figure key={idx} className="md-figure">
              <img src={b.src} alt={b.alt || 'Blog illustration'} className="md-image" loading="lazy" />
              {b.alt && <figcaption className="md-figcaption">{b.alt}</figcaption>}
            </figure>
          );
        }
        return <p key={idx}>{renderInline(b.text)}</p>;
      })}
    </div>
  );
}
