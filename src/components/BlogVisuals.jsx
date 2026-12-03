import React from 'react';
import { CodeWindow } from './BlogMarkdown';

export function IsometricVisual({ accent = '#e06c50' }) {
  const drawIsoCube = (cx, cy, s = 14, stroke = '#d8dce2', fill = '#131317') => {
    const dx = s * 0.866;
    const dy = s * 0.5;
    return (
      <g key={`${cx}-${cy}`}>
        <polygon points={`${cx},${cy - s} ${cx + dx},${cy - dy} ${cx},${cy} ${cx - dx},${cy - dy}`} fill="#1a1a20" stroke={stroke} strokeWidth="0.9" />
        <polygon points={`${cx - dx},${cy - dy} ${cx},${cy} ${cx},${cy + s} ${cx - dx},${cy + dy}`} fill={fill} stroke={stroke} strokeWidth="0.9" />
        <polygon points={`${cx + dx},${cy - dy} ${cx + dx},${cy + dy} ${cx},${cy + s} ${cx},${cy}`} fill="#0f0f13" stroke={stroke} strokeWidth="0.9" />
      </g>
    );
  };

  const drawLayer = (yBase, cubes, label, sub, dotColor) => (
    <g>
      <polygon
        points={`140,${yBase - 44} 226,${yBase} 140,${yBase + 44} 54,${yBase}`}
        fill="none"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
      />
      <polygon
        points={`140,${yBase - 36} 214,${yBase} 140,${yBase + 36} 66,${yBase}`}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeDasharray="3 3"
      />
      {cubes.map(([ox, oy, st], i) => drawIsoCube(140 + ox, yBase + oy, 13, st || '#cfd5de'))}
      <circle cx="242" cy={yBase - 6} r="3" fill={dotColor} />
      <text x="252" y={yBase - 3} fill="#e2e6ec" fontSize="9.5" fontFamily="Inter, sans-serif" fontWeight="500">
        {label}
      </text>
      <text x="252" y={yBase + 10} fill={dotColor} fontSize="8.5" fontFamily="Inter, sans-serif" opacity="0.9">
        {sub}
      </text>
    </g>
  );

  return (
    <div className="bento-visual bento-visual-tall">
      <svg viewBox="0 0 330 390" className="bento-svg" aria-hidden="true">
        {/* Subtle vertical connection rails */}
        <line x1="140" y1="76" x2="140" y2="310" stroke="rgba(255,255,255,0.08)" strokeDasharray="3 4" />
        <line x1="66" y1="84" x2="66" y2="306" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
        <line x1="214" y1="84" x2="214" y2="306" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />

        {drawLayer(
          84,
          [
            [-24, -4, accent],
            [18, 6, '#9da5b0'],
            [-4, -18, '#9da5b0'],
          ],
          'curiosity',
          'always active',
          accent
        )}

        {drawLayer(
          196,
          [
            [0, -14, '#e5e7eb'],
            [-28, 2, '#b0b7c2'],
            [24, 0, '#b0b7c2'],
            [0, 14, '#34d399'],
          ],
          'systems',
          '42 ms craft',
          '#34d399'
        )}

        {drawLayer(
          308,
          [
            [-14, -12, '#cfd5de'],
            [14, -12, '#cfd5de'],
            [-32, 2, '#9aa2ad'],
            [0, 2, '#60a5fa'],
            [30, 4, '#9aa2ad'],
            [0, 18, '#e5e7eb'],
          ],
          'exploration',
          'endless loop',
          '#60a5fa'
        )}
      </svg>
    </div>
  );
}

export function CurveVisual({ accent = '#34d399' }) {
  return (
    <div className="bento-visual bento-visual-wide">
      <svg viewBox="0 0 340 150" className="bento-svg" aria-hidden="true">
        {/* Axes */}
        <line x1="24" y1="122" x2="316" y2="122" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        <line x1="24" y1="22" x2="24" y2="122" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />
        {/* Dashed upward creative growth line */}
        <path
          d="M 24 110 Q 170 108, 298 28"
          fill="none"
          stroke={accent}
          strokeWidth="1.4"
          strokeDasharray="4 4"
          opacity="0.85"
        />
        {/* Main curve with curiosity spike */}
        <path
          d="M 24 102 C 70 102, 102 104, 118 68 C 130 42, 142 100, 166 102 C 204 104, 240 106, 266 110"
          fill="none"
          stroke="#e5e7eb"
          strokeWidth="1.6"
        />
        <circle cx="266" cy="110" r="3.5" fill="#121215" stroke="#e5e7eb" strokeWidth="1.6" />
        <line x1="266" y1="30" x2="266" y2="122" stroke="rgba(255,255,255,0.16)" strokeDasharray="3 3" />

        <text x="122" y="52" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontFamily="Inter, sans-serif">
          First Spark
        </text>
        <text x="215" y="96" textAnchor="middle" fill="#9ca3af" fontSize="9.5" fontFamily="Inter, sans-serif">
          Craft
        </text>
        <text x="284" y="24" textAnchor="middle" fill={accent} fontSize="9.5" fontFamily="Inter, sans-serif">
          Possibility
        </text>
      </svg>
    </div>
  );
}

export function BezierVisual({ accent = '#a78bfa' }) {
  return (
    <div className="bento-visual bento-visual-square">
      <svg viewBox="0 0 190 150" className="bento-svg" aria-hidden="true">
        <rect x="42" y="26" width="106" height="82" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />
        {/* Corner resize handles */}
        {[
          [42, 26],
          [148, 26],
          [42, 108],
          [148, 108],
          [95, 26],
          [95, 108],
        ].map(([x, y], i) => (
          <rect key={i} x={x - 2.5} y={y - 2.5} width="5" height="5" fill="#121215" stroke="#e5e7eb" strokeWidth="1" />
        ))}
        {/* Smooth Bezier curve inside */}
        <path d="M 56 92 C 66 36, 114 102, 134 40" fill="none" stroke={accent} strokeWidth="2" />
        <circle cx="56" cy="92" r="3" fill={accent} />
        <circle cx="134" cy="40" r="3" fill={accent} />
        {/* Pointer cursor at bottom-right handle */}
        <polygon points="146,106 151,128 156,120 165,121" fill="#121215" stroke="#f3f4f6" strokeWidth="1.2" />
        <text x="95" y="130" textAnchor="middle" fill="#9ca3af" fontSize="9.5" fontFamily="Inter, sans-serif">
          Logic × Art
        </text>
      </svg>
    </div>
  );
}

export function PostVisual({ post }) {
  if (post.visual === 'code' || post.codePreview) {
    return (
      <div className="bento-visual bento-visual-code">
        <CodeWindow
          code={
            post.codePreview ||
            `// ${post.title}\nconst curiosity = true;\nwhile (curiosity) {\n  build();\n  explore();\n}`
          }
          language={post.codeLanguage || 'python'}
          filename={post.codeFilename || 'snippet.py'}
          compact
        />
      </div>
    );
  }
  if (post.visual === 'isometric') return <IsometricVisual accent={post.color} />;
  if (post.visual === 'curve') return <CurveVisual accent={post.color} />;
  return <BezierVisual accent={post.color} />;
}
