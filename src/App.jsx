import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Volume2,
  VolumeX,
  X,
  ExternalLink,
  Github,
  Send,
} from 'lucide-react';
import { portfolioData } from './data/portfolioData';
import { PortfolioScene } from './engine/PortfolioScene';
import { soundEffects } from './engine/soundEffects';
import WatchOverlay from './components/WatchOverlay';

const SPREAD_LABELS = [
  'Cover',
  'Contents (p. 01)',
  'Intro & About (p. 02–03)',
  'What I Do & Toolkit (p. 04–05)',
  'Selected Projects (p. 06–07)',
  'Beyond Tech & Philosophy (p. 08–09)',
  'Exploring & Connect (p. 10–11)',
  'Colophon (p. 12)',
];

const SINGLE_PAGE_TITLES = [
  '',
  '01 • Contents',
  '02 • Introduction',
  '03 • About Me',
  '04 • What I Do',
  '05 • Toolkit',
  '06 • Projects I',
  '07 • Projects II',
  '08 • Beyond Tech',
  '09 • Philosophy',
  '10 • Exploring',
  '11 • Connect',
  '12 • Colophon',
];

function getActiveLabel(spread, viewMeta) {
  if (!viewMeta.singlePage || spread === 0) {
    return SPREAD_LABELS[spread] || `Spread ${spread}`;
  }
  const pageNum = viewMeta.side === 'left' ? (spread - 1) * 2 : spread * 2 - 1;
  return SINGLE_PAGE_TITLES[pageNum] || `Page ${pageNum}`;
}

export default function App() {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);

  const [ready, setReady] = useState(false);
  const [spread, setSpread] = useState(0);
  const [totalSpreads, setTotalSpreads] = useState(7);
  const [viewMeta, setViewMeta] = useState({ singlePage: false, side: 'right' });
  const [soundOn, setSoundOn] = useState(true);
  const [hoverLabel, setHoverLabel] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const [contactOpen, setContactOpen] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [formState, setFormState] = useState({ name: '', email: '', message: '' });

  const modalOpenRef = useRef(false);
  modalOpenRef.current = Boolean(activeProject || contactOpen || watchOpen);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      // Wait for Google Fonts (UnifrakturMaguntia, Cinzel, Cormorant Garamond) so book textures render crisply
      try {
        await document.fonts.ready;
      } catch {
        // fallback gracefully
      }
      if (cancelled || !mountRef.current) return;

      const engine = new PortfolioScene(mountRef.current, portfolioData, {
        onSpreadChange: (nextSpread, total, meta) => {
          setSpread(nextSpread);
          setTotalSpreads(total);
          if (meta) setViewMeta(meta);
        },
        onHoverLabel: (label) => {
          setHoverLabel(label);
        },
        isModalOpen: () => modalOpenRef.current,
        onEasterEggClick: () => {
          setWatchOpen(true);
        },
        onHotspotClick: (hs) => {
          if (hs.type === 'openProject') {
            setActiveProject(hs.payload);
          } else if (hs.type === 'openContact') {
            setContactOpen(true);
          } else if (hs.type === 'copyEmail') {
            navigator.clipboard?.writeText(portfolioData.owner.email).catch(() => {});
            showToast(`Copied ${portfolioData.owner.email} to clipboard`);
          } else if (hs.type === 'openLink' && hs.payload?.url) {
            window.open(hs.payload.url, '_blank', 'noopener,noreferrer');
          }
        },
      });

      sceneRef.current = engine;
      setReady(true);
    };

    init();

    return () => {
      cancelled = true;
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
    };
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundEffects.enabled = next;
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    setContactOpen(false);
    setFormState({ name: '', email: '', message: '' });
    showToast('Message sent! Thank you for reaching out.');
  };

  return (
    <div className="app-shell">
      <div className={`canvas-mount ${watchOpen ? 'is-blurred' : ''}`} ref={mountRef} />

      {/* Top Navigation Bar */}
      <header className="top-bar">
        <button
          className="brand-wordmark"
          onClick={() => (spread === 0 ? sceneRef.current?.openBook() : sceneRef.current?.closeBook())}
          title={spread === 0 ? 'Open Portfolio Book' : 'Close Book'}
        >
          {portfolioData.owner.name}
        </button>

        <div className="top-actions">
          {spread > 0 && (
            <button
              className="icon-btn"
              onClick={() => sceneRef.current?.goToSpread(1)}
              title="Jump to Table of Contents"
            >
              <List size={15} />
              <span>Contents</span>
            </button>
          )}
          <button className="icon-btn" onClick={toggleSound} title="Toggle Page Flip Audio">
            {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{soundOn ? 'Sound' : 'Muted'}</span>
          </button>
        </div>
      </header>

      {/* Hover Tooltip */}
      {hoverLabel && spread > 0 && <div className="hover-tooltip">{hoverLabel}</div>}

      {/* Closed Book Floating Prompt */}
      {ready && spread === 0 && (
        <div className="hero-prompt">
          <button className="hero-open-btn" onClick={() => sceneRef.current?.openBook()}>
            <span>Open Book</span>
          </button>
          <div className="hero-subhint">Drag to rotate · Scroll or click to open</div>
        </div>
      )}

      {/* Open Book FlipHTML Reader Toolbar */}
      {ready && spread > 0 && (
        <nav className="reader-toolbar" aria-label="Book page navigation">
          <button
            className="icon-btn"
            onClick={() => sceneRef.current?.prevSpread()}
            title="Previous Page (Left Arrow / Scroll Up)"
          >
            <ChevronLeft size={16} />
            <span>{spread === 1 && (!viewMeta.singlePage || viewMeta.side === 'right') ? 'Close' : 'Prev'}</span>
          </button>

          <div className="toolbar-divider" />

          <div className="page-pill">{getActiveLabel(spread, viewMeta)}</div>

          <div className="toolbar-divider" />

          <button
            className="icon-btn"
            onClick={() => sceneRef.current?.nextSpread()}
            title={spread >= totalSpreads ? 'Close Book (Right Arrow / Scroll Down)' : 'Next Page (Right Arrow / Scroll Down)'}
          >
            <span>{spread >= totalSpreads ? 'Close' : 'Next'}</span>
            <ChevronRight size={16} />
          </button>

          <button
            className="icon-btn"
            onClick={() => sceneRef.current?.closeBook()}
            title="Close Book & Return to Space"
          >
            <BookOpen size={15} />
            <span>Close</span>
          </button>
        </nav>
      )}

      {/* Project Detail Modal */}
      {activeProject && (
        <div className="modal-backdrop" onClick={() => setActiveProject(null)}>
          <div className="parchment-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setActiveProject(null)} aria-label="Close">
              <X size={17} />
            </button>
            <div className="modal-eyebrow">
              Project {activeProject.number} • {activeProject.category} • {activeProject.status}
            </div>
            <h2 className="modal-title">{activeProject.title}</h2>
            <p className="modal-desc">{activeProject.details}</p>
            {activeProject.experimentsList && (
              <ul
                style={{
                  margin: '0 0 18px 20px',
                  fontFamily: '"Cormorant Garamond", Georgia, serif',
                  fontSize: '18px',
                  lineHeight: 1.5,
                  color: '#3d2719',
                }}
              >
                {activeProject.experimentsList.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            <div className="modal-tags">
              {activeProject.tech.map((t) => (
                <span className="modal-tag" key={t}>
                  {t}
                </span>
              ))}
              <span className="modal-tag">{activeProject.status}</span>
            </div>
            <div className="modal-actions">
              <a className="btn-primary" href={activeProject.liveUrl} target="_blank" rel="noreferrer">
                <ExternalLink size={14} />
                <span>Live Preview</span>
              </a>
              <a className="btn-secondary" href={activeProject.repoUrl} target="_blank" rel="noreferrer">
                <Github size={14} />
                <span>Source Code</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Contact Modal */}
      {contactOpen && (
        <div className="modal-backdrop" onClick={() => setContactOpen(false)}>
          <div className="parchment-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setContactOpen(false)} aria-label="Close">
              <X size={17} />
            </button>
            <div className="modal-eyebrow">Direct Dispatch</div>
            <h2 className="modal-title">Send a Message</h2>
            <form className="contact-form" onSubmit={handleContactSubmit}>
              <input
                type="text"
                placeholder="Your Name"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              />
              <input
                type="email"
                placeholder="Your Email"
                required
                value={formState.email}
                onChange={(e) => setFormState({ ...formState, email: e.target.value })}
              />
              <textarea
                rows={4}
                placeholder="Tell me about your project or idea..."
                required
                value={formState.message}
                onChange={(e) => setFormState({ ...formState, message: e.target.value })}
              />
              <div className="modal-actions">
                <button type="submit" className="btn-primary">
                  <Send size={14} />
                  <span>Send Dispatch</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {watchOpen && <WatchOverlay onClose={() => setWatchOpen(false)} />}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
