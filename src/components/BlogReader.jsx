import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, PenSquare, Trash2, Edit3, X, Rss } from 'lucide-react';
import BlogMarkdown from './BlogMarkdown';
import { PostVisual } from './BlogVisuals';
import BlogEditor from './BlogEditor';

const STORAGE_KEY = 'dnk_portfolio_blog_posts_v1';

function loadSavedPosts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function BlogReader({ owner, blog, initialPostId, onClose }) {
  const [savedPosts, setSavedPosts] = useState(() => loadSavedPosts());
  const [view, setView] = useState(initialPostId ? 'article' : 'index'); // 'index' | 'article' | 'editor'
  const [activePostId, setActivePostId] = useState(initialPostId || null);
  const [editingPost, setEditingPost] = useState(null);
  const [closing, setClosing] = useState(false);
  const scrollRef = useRef(null);

  // Merge user-authored saved posts with built-in posts (saved edits override matching IDs)
  const allPosts = useMemo(() => {
    const map = new Map();
    blog.posts.forEach((p) => map.set(p.id, p));
    savedPosts.forEach((p) => map.set(p.id, p));
    // Preserve built-in order for the primary 4 bento slots, append any brand-new user posts after
    const builtInIds = new Set(blog.posts.map((p) => p.id));
    const primary = blog.posts.map((p) => map.get(p.id));
    const extras = savedPosts.filter((p) => !builtInIds.has(p.id));
    return [...primary, ...extras];
  }, [blog.posts, savedPosts]);

  const activePost = allPosts.find((p) => p.id === activePostId) || null;

  const persistSaved = (nextSaved) => {
    setSavedPosts(nextSaved);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSaved));
    } catch {
      // ignore quota errors
    }
  };

  const handleSavePost = (post) => {
    const exists = savedPosts.some((p) => p.id === post.id);
    const next = exists ? savedPosts.map((p) => (p.id === post.id ? post : p)) : [post, ...savedPosts];
    persistSaved(next);
    setEditingPost(null);
    setActivePostId(post.id);
    setView('article');
  };

  const handleDeletePost = (postId) => {
    const next = savedPosts.filter((p) => p.id !== postId);
    persistSaved(next);
    setActivePostId(null);
    setView('index');
  };

  const openPost = (postId) => {
    setActivePostId(postId);
    setView('article');
  };

  const openEditor = (postToEdit = null) => {
    setEditingPost(postToEdit);
    setView('editor');
  };

  const triggerClose = () => {
    if (closing) return;
    setClosing(true);
    onClose();
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (view === 'editor' || view === 'article') {
          setView('index');
          setActivePostId(null);
          setEditingPost(null);
        } else {
          triggerClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, closing]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [view, activePostId]);

  const primaryFour = allPosts.slice(0, 4);
  const extraPosts = allPosts.slice(4);
  const activeIdx = activePost ? allPosts.findIndex((p) => p.id === activePost.id) : -1;
  const nextPost = activeIdx >= 0 ? allPosts[(activeIdx + 1) % allPosts.length] : null;
  const isCustomPost = activePost ? savedPosts.some((p) => p.id === activePost.id) : false;

  const renderAuthorRow = (post) => (
    <div className="bento-meta-row">
      <div className="bento-author">
        <span className="bento-avatar" style={{ borderColor: `${post.color}66`, color: post.color }}>
          {owner.monogram}
        </span>
        <span>{post.author || owner.shortName}</span>
      </div>
      <span className="bento-date">{post.date}</span>
    </div>
  );

  return (
    <div
      className={`blog-fullscreen ${closing ? 'is-closing' : ''}`}
      ref={scrollRef}
      role="dialog"
      aria-modal="true"
      aria-label={blog.sectionTitle}
    >
      {/* Top Navigation: Keeps Daniel's Name + Write Post + Close Button (book menu stays hidden) */}
      <header className="bento-nav">
        <div className="bento-nav-left">
          <button
            className="bento-site-name"
            onClick={() => {
              setView('index');
              setActivePostId(null);
              setEditingPost(null);
            }}
          >
            {owner.name}
          </button>
          <span className="bento-nav-sep">/</span>
          <button
            className="bento-nav-crumb"
            onClick={() => {
              setView('index');
              setActivePostId(null);
              setEditingPost(null);
            }}
          >
            {blog.sectionTitle}
          </button>
        </div>

        <div className="bento-nav-right">
          {view !== 'index' && (
            <button
              className="bento-ghost-btn"
              onClick={() => {
                setView('index');
                setActivePostId(null);
                setEditingPost(null);
              }}
            >
              <ArrowLeft size={14} />
              <span>All Posts</span>
            </button>
          )}
          {view !== 'editor' && (
            <button className="bento-write-btn" onClick={() => openEditor(null)}>
              <PenSquare size={14} />
              <span>Write Post</span>
            </button>
          )}
          <button className="bento-close-btn" onClick={triggerClose} aria-label="Close blog and return to book">
            <X size={15} />
            <span>Close</span>
          </button>
        </div>
      </header>

      <main className="bento-container">
        {view === 'editor' && (
          <BlogEditor
            initialPost={editingPost}
            authorName={owner.shortName}
            onSave={handleSavePost}
            onCancel={() => {
              setEditingPost(null);
              setView(activePostId ? 'article' : 'index');
            }}
          />
        )}

        {view === 'article' && activePost && (
          <article className="bento-article">
            <div className="bento-article-top">
              <div className="bento-article-kicker">
                <span className="bento-cat-dot" style={{ background: activePost.color }} />
                <span>{activePost.category}</span>
                <span>·</span>
                <span>{activePost.readTime}</span>
                <span>·</span>
                <span>{activePost.date}</span>
              </div>

              <div className="bento-article-tools">
                <button className="bento-ghost-btn" onClick={() => openEditor(activePost)}>
                  <Edit3 size={13} />
                  <span>Edit</span>
                </button>
                {isCustomPost && !blog.posts.some((p) => p.id === activePost.id) && (
                  <button
                    className="bento-ghost-btn is-danger"
                    onClick={() => handleDeletePost(activePost.id)}
                  >
                    <Trash2 size={13} />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </div>

            <h1 className="bento-article-title">{activePost.title}</h1>
            <p className="bento-article-excerpt">{activePost.excerpt}</p>

            <div className="bento-article-byline">{renderAuthorRow(activePost)}</div>

            <div className="bento-article-visual">
              <PostVisual post={activePost} />
            </div>

            <BlogMarkdown content={activePost.content} accentColor={activePost.color} />

            <footer className="bento-article-footer">
              <button
                className="bento-ghost-btn"
                onClick={() => {
                  setView('index');
                  setActivePostId(null);
                }}
              >
                <ArrowLeft size={14} />
                <span>Back to Blog</span>
              </button>

              {nextPost && (
                <button className="bento-next-post" onClick={() => openPost(nextPost.id)}>
                  <div>
                    <div className="bento-next-label" style={{ color: nextPost.color }}>
                      Next · {nextPost.category}
                    </div>
                    <div className="bento-next-title">{nextPost.title}</div>
                  </div>
                  <ArrowRight size={16} />
                </button>
              )}
            </footer>
          </article>
        )}

        {view === 'index' && (
          <section>
            {/* Header Row matching reference ("Blog" left, subtle feed/write right) */}
            <div className="bento-page-header">
              <div>
                <h1 className="bento-page-title">{blog.sectionTitle}</h1>
                <p className="bento-page-sub">{blog.tagline}</p>
              </div>
              <div className="bento-rss-icon" title="My Thoughts about Life Feed">
                <Rss size={16} />
              </div>
            </div>

            {/* Asymmetric 4-Card Bento Grid matching reference layout */}
            <div className="bento-grid">
              {/* Slot 1: Tall Left Card (Spans 2 rows) */}
              {primaryFour[0] && (
                <article
                  className="bento-card bento-slot-tall"
                  onClick={() => openPost(primaryFour[0].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(primaryFour[0].id)}
                >
                  <PostVisual post={primaryFour[0]} />
                  <div className="bento-card-content">
                    {renderAuthorRow(primaryFour[0])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: primaryFour[0].color }} />
                      <span>{primaryFour[0].category}</span>
                      <span>·</span>
                      <span>{primaryFour[0].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{primaryFour[0].title}</h2>
                    <p className="bento-card-excerpt">{primaryFour[0].excerpt}</p>
                  </div>
                </article>
              )}

              {/* Slot 2: Top Middle Card */}
              {primaryFour[1] && (
                <article
                  className="bento-card bento-slot-mid"
                  onClick={() => openPost(primaryFour[1].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(primaryFour[1].id)}
                >
                  <PostVisual post={primaryFour[1]} />
                  <div className="bento-card-content">
                    {renderAuthorRow(primaryFour[1])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: primaryFour[1].color }} />
                      <span>{primaryFour[1].category}</span>
                      <span>·</span>
                      <span>{primaryFour[1].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{primaryFour[1].title}</h2>
                  </div>
                </article>
              )}

              {/* Slot 3: Top Right Compact Square Card */}
              {primaryFour[2] && (
                <article
                  className="bento-card bento-slot-square"
                  onClick={() => openPost(primaryFour[2].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(primaryFour[2].id)}
                >
                  <PostVisual post={primaryFour[2]} />
                  <div className="bento-card-content">
                    {renderAuthorRow(primaryFour[2])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: primaryFour[2].color }} />
                      <span>{primaryFour[2].category}</span>
                      <span>·</span>
                      <span>{primaryFour[2].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{primaryFour[2].title}</h2>
                  </div>
                </article>
              )}

              {/* Slot 4: Bottom Right Wide Horizontal Card (Text left, Code Window right!) */}
              {primaryFour[3] && (
                <article
                  className="bento-card bento-slot-wide"
                  onClick={() => openPost(primaryFour[3].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(primaryFour[3].id)}
                >
                  <div className="bento-wide-text">
                    {renderAuthorRow(primaryFour[3])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: primaryFour[3].color }} />
                      <span>{primaryFour[3].category}</span>
                      <span>·</span>
                      <span>{primaryFour[3].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{primaryFour[3].title}</h2>
                    <p className="bento-card-excerpt">{primaryFour[3].excerpt}</p>
                  </div>
                  <div className="bento-wide-visual">
                    <PostVisual post={primaryFour[3]} />
                  </div>
                </article>
              )}
            </div>

            {/* Additional User-Authored Posts written in the Editor */}
            {extraPosts.length > 0 && (
              <div className="bento-extra-section">
                <div className="bento-extra-heading">More Posts</div>
                <div className="bento-extra-grid">
                  {extraPosts.map((post) => (
                    <article
                      key={post.id}
                      className="bento-card"
                      onClick={() => openPost(post.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === 'Enter' && openPost(post.id)}
                    >
                      <PostVisual post={post} />
                      <div className="bento-card-content">
                        {renderAuthorRow(post)}
                        <div className="bento-cat-line">
                          <span className="bento-cat-dot" style={{ background: post.color }} />
                          <span>{post.category}</span>
                          <span>·</span>
                          <span>{post.readTime}</span>
                        </div>
                        <h2 className="bento-card-title">{post.title}</h2>
                        <p className="bento-card-excerpt">{post.excerpt}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}

            <footer className="bento-footer">
              <span>{owner.footerTagline}</span>
              <span>{owner.copyright}</span>
            </footer>
          </section>
        )}
      </main>
    </div>
  );
}
