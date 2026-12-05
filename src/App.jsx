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
import BlogReader from './components/BlogReader';

const SPREAD_LABELS = [
  'Cover',
  'Contents (p. 01)',
  'Intro & About (p. 02–03)',
  'What I Do & Toolkit (p. 04–05)',
  'Selected Projects (p. 06–07)',
  'Beyond Tech & Blog (p. 08–09)',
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
  '09 • Thoughts about Life',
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
  const [blogZooming, setBlogZooming] = useState(false);
  const [blogState, setBlogState] = useState({ open: false, postId: null });
  const [toast, setToast] = useState(null);
  const [formState, setFormState] = useState({ name: '', email: '', message: '' });
  const [sendingMsg, setSendingMsg] = useState(false);
  const [contactError, setContactError] = useState('');

  const modalOpenRef = useRef(false);
  modalOpenRef.current = Boolean(activeProject || contactOpen || watchOpen || blogState.open || blogZooming);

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
        onBlogZoomStart: () => {
          setBlogZooming(true);
        },
        onBlogEnter: (postId) => {
          setBlogState({ open: true, postId: postId || null });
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

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    if (sendingMsg) return;
    setSendingMsg(true);
    setContactError('');

    const recipient = portfolioData.owner.email;
    const subject = `Portfolio Message from ${formState.name}`;

    try {
      const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(recipient)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: formState.name,
          email: formState.email,
          message: formState.message,
          _subject: subject,
          _replyto: formState.email,
          _template: 'table',
          _captcha: 'false',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === 'false' || data.success === false) {
        const msg = data.message || '';
        if (/activat/i.test(msg)) {
          setContactError(
            `One-time activation needed: FormSubmit sent an "Activate Form" link to ${recipient}. Open your inbox and click it once, then resend.`
          );
          return;
        }
        throw new Error(msg || 'Delivery service unavailable');
      }

      setContactOpen(false);
      setFormState({ name: '', email: '', message: '' });
      showToast(`Message sent to ${portfolioData.owner.name}! Thank you for reaching out.`);
    } catch (err) {
      setContactError(
        err?.message && err.message !== 'Failed to fetch'
          ? `${err.message} — or click "Open Email App" below.`
          : `Could not send automatically right now. Click "Open Email App" below to send directly to ${recipient}.`
      );
    } finally {
      setSendingMsg(false);
    }
  };

  const mailtoHref = `mailto:${portfolioData.owner.email}?subject=${encodeURIComponent(
    `Portfolio Message from ${formState.name || 'a visitor'}`
  )}&body=${encodeURIComponent(
    `Name: ${formState.name}\nEmail: ${formState.email}\n\n${formState.message}`
  )}`;

  const handleCloseBlog = () => {
    // Zoom camera smoothly back out to Page 09 on the book while the fullscreen blog closes
    sceneRef.current?.zoomOutOfBlog();
    setTimeout(() => {
      setBlogState({ open: false, postId: null });
      setBlogZooming(false);
    }, 240);
  };

  const hideBookChrome = blogState.open || blogZooming;

  return (
    <div className="app-shell">
      <div className={`canvas-mount ${watchOpen ? 'is-blurred' : ''}`} ref={mountRef} />

      {/* Top Navigation Bar (hidden while fullscreen Blog has its own header with Daniel's name + Close) */}
      {!hideBookChrome && (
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
      )}

      {/* Hover Tooltip */}
      {hoverLabel && spread > 0 && !hideBookChrome && <div className="hover-tooltip">{hoverLabel}</div>}

      {/* Closed Book Floating Prompt */}
      {ready && spread === 0 && !hideBookChrome && (
        <div className="hero-prompt">
          <button className="hero-open-btn" onClick={() => sceneRef.current?.openBook()}>
            <span>Open Book</span>
          </button>
          <div className="hero-subhint">Drag to rotate · Scroll or click to open</div>
        </div>
      )}

      {/* Open Book FlipHTML Reader Toolbar */}
      {ready && spread > 0 && !hideBookChrome && (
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
        <div className="modal-backdrop" onClick={() => !sendingMsg && setContactOpen(false)}>
          <div className="parchment-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => !sendingMsg && setContactOpen(false)}
              aria-label="Close"
            >
              <X size={17} />
            </button>
            <div className="modal-eyebrow">Direct Dispatch · {portfolioData.owner.email}</div>
            <h2 className="modal-title">Send a Message</h2>
            <form className="contact-form" onSubmit={handleContactSubmit}>
              <input
                type="text"
                placeholder="Your Name"
                required
                disabled={sendingMsg}
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              />
              <input
                type="email"
                placeholder="Your Email"
                required
                disabled={sendingMsg}
                value={formState.email}
                onChange={(e) => setFormState({ ...formState, email: e.target.value })}
              />
              <textarea
                rows={4}
                placeholder="Tell me about your project or idea..."
                required
                disabled={sendingMsg}
                value={formState.message}
                onChange={(e) => setFormState({ ...formState, message: e.target.value })}
              />
              {contactError && (
                <p style={{ fontSize: '13px', color: '#922b18', lineHeight: 1.45 }}>{contactError}</p>
              )}
              <div className="modal-actions">
                <button type="submit" className="btn-primary" disabled={sendingMsg}>
                  <Send size={14} />
                  <span>{sendingMsg ? 'Sending...' : 'Send Message'}</span>
                </button>
                <a className="btn-secondary" href={mailtoHref}>
                  <span>Open Email App</span>
                </a>
              </div>
            </form>
          </div>
        </div>
      )}

      {watchOpen && <WatchOverlay onClose={() => setWatchOpen(false)} />}

      {blogState.open && (
        <BlogReader
          owner={portfolioData.owner}
          blog={portfolioData.blog}
          initialPostId={blogState.postId}
          onClose={handleCloseBlog}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
