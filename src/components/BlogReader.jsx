import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, X, Clock } from 'lucide-react';

export default function BlogReader({ owner, blog, initialPostId, onClose }) {
  const [activePostId, setActivePostId] = useState(initialPostId || null);
  const [closing, setClosing] = useState(false);
  const scrollRef = useRef(null);

  const posts = blog.posts;
  const activePost = posts.find((p) => p.id === activePostId) || null;

  const triggerClose = () => {
    if (closing) return;
    setClosing(true);
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (activePostId) {
          setActivePostId(null);
        } else {
          triggerClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePostId, closing]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activePostId]);

  const activeIdx = activePost ? posts.findIndex((p) => p.id === activePost.id) : -1;
  const nextPost = activeIdx >= 0 ? posts[(activeIdx + 1) % posts.length] : null;

  return (
    <div
      className={`blog-fullscreen ${closing ? 'is-closing' : ''}`}
      ref={scrollRef}
      role="dialog"
      aria-modal="true"
      aria-label={blog.sectionTitle}
    >
      {/* 4-color editorial top ribbon matching Page 09 inside the book */}
      <div className="blog-color-ribbon" aria-hidden="true">
        <span style={{ background: '#b8442a' }} />
        <span style={{ background: '#d49434' }} />
        <span style={{ background: '#1e5c4f' }} />
        <span style={{ background: '#254275' }} />
      </div>

      {/* Standalone Blog Header: Keeps Daniel's Name + Close Button (book menu is hidden) */}
      <header className="blog-nav">
        <div className="blog-nav-left">
          <button
            className="blog-site-name"
            onClick={() => setActivePostId(null)}
            title="Back to My Thoughts about Life"
          >
            {owner.name}
          </button>
          <span className="blog-nav-sep">/</span>
          <button className="blog-nav-section" onClick={() => setActivePostId(null)}>
            {blog.sectionTitle}
          </button>
        </div>

        <div className="blog-nav-right">
          {activePost && (
            <button className="blog-back-btn" onClick={() => setActivePostId(null)}>
              <ArrowLeft size={15} />
              <span>All Essays</span>
            </button>
          )}
          <button className="blog-close-btn" onClick={triggerClose} aria-label="Close blog and return to book">
            <X size={16} />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Main Content: Either Full Article View or Colored Editorial Blog Index */}
      <main className="blog-container">
        {activePost ? (
          <article className="blog-article">
            <div
              className="blog-article-banner"
              style={{
                background: `linear-gradient(135deg, ${activePost.color}, ${activePost.accentDark})`,
              }}
            >
              <div className="blog-article-meta">
                <span className="blog-meta-pill">{activePost.category}</span>
                <span className="blog-meta-time">
                  <Clock size={13} />
                  {activePost.readTime} · {activePost.date}
                </span>
              </div>
              <h1 className="blog-article-title">{activePost.title}</h1>
              <p className="blog-article-lead">{activePost.excerpt}</p>
            </div>

            <div className="blog-article-body">
              {activePost.body.map((para, idx) => (
                <p key={idx} className={idx === 0 ? 'blog-dropcap-para' : undefined}>
                  {para}
                </p>
              ))}

              <blockquote
                className="blog-pullquote"
                style={{
                  borderLeftColor: activePost.color,
                  background: activePost.tint,
                  color: activePost.accentDark,
                }}
              >
                “{activePost.pullQuote}”
              </blockquote>
            </div>

            <footer className="blog-article-footer">
              <button className="blog-footer-btn" onClick={() => setActivePostId(null)}>
                <ArrowLeft size={15} />
                <span>All Essays</span>
              </button>

              {nextPost && (
                <button
                  className="blog-next-card"
                  style={{ borderColor: `${nextPost.color}55`, background: nextPost.tint }}
                  onClick={() => setActivePostId(nextPost.id)}
                >
                  <div>
                    <div className="blog-next-eyebrow" style={{ color: nextPost.color }}>
                      NEXT ESSAY · {nextPost.category.toUpperCase()}
                    </div>
                    <div className="blog-next-title">{nextPost.title}</div>
                  </div>
                  <ArrowRight size={18} style={{ color: nextPost.color, flexShrink: 0 }} />
                </button>
              )}
            </footer>
          </article>
        ) : (
          <section className="blog-index">
            <div className="blog-masthead">
              <div className="blog-kicker">JOURNAL & REFLECTIONS</div>
              <h1 className="blog-main-title">{blog.sectionTitle}</h1>
              <p className="blog-main-subtitle">{blog.tagline}</p>
            </div>

            {/* Featured Hero Essay (My Philosophy) */}
            {posts[0] && (
              <div
                className="blog-featured-card"
                style={{
                  background: posts[0].tint,
                  borderColor: `${posts[0].color}45`,
                }}
                onClick={() => setActivePostId(posts[0].id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setActivePostId(posts[0].id)}
              >
                <div
                  className="blog-featured-header"
                  style={{
                    background: `linear-gradient(135deg, ${posts[0].color}, ${posts[0].accentDark})`,
                  }}
                >
                  <span className="blog-meta-pill">FEATURED · {posts[0].category}</span>
                  <span className="blog-meta-time">
                    <Clock size={13} />
                    {posts[0].readTime} · {posts[0].date}
                  </span>
                </div>
                <div className="blog-featured-body">
                  <h2>{posts[0].title}</h2>
                  <p>{posts[0].excerpt}</p>
                  <div className="blog-featured-quote" style={{ borderLeftColor: posts[0].color }}>
                    “{posts[0].pullQuote}”
                  </div>
                  <span className="blog-read-cta" style={{ background: posts[0].color }}>
                    Read Full Essay <ArrowRight size={15} />
                  </span>
                </div>
              </div>
            )}

            {/* Secondary Colored Essay Grid */}
            <div className="blog-grid">
              {posts.slice(1).map((post) => (
                <article
                  key={post.id}
                  className="blog-card"
                  style={{
                    background: post.tint,
                    borderColor: `${post.color}40`,
                  }}
                  onClick={() => setActivePostId(post.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setActivePostId(post.id)}
                >
                  <div className="blog-card-accent" style={{ background: post.color }} />
                  <div className="blog-card-inner">
                    <div className="blog-card-top">
                      <span className="blog-cat-badge" style={{ background: post.color }}>
                        {post.category}
                      </span>
                      <span className="blog-card-time">{post.readTime}</span>
                    </div>
                    <h3>{post.title}</h3>
                    <p>{post.excerpt}</p>
                    <div className="blog-card-link" style={{ color: post.color }}>
                      <span>Read Article</span>
                      <ArrowRight size={15} />
                    </div>
                  </div>
                </article>
              ))}
            </div>

            <div className="blog-index-footer">
              <span>{owner.footerTagline}</span>
              <span>{owner.copyright}</span>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
