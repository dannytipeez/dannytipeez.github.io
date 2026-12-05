import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Database,
  Edit3,
  LayoutGrid,
  List,
  Lock,
  LogOut,
  Moon,
  PenSquare,
  Plus,
  Sun,
  Tag,
  Trash2,
  X,
  Check,
  Copy,
  RefreshCw,
} from 'lucide-react';
import BlogMarkdown from './BlogMarkdown';
import { PostVisual } from './BlogVisuals';
import BlogEditor from './BlogEditor';
import {
  SUPABASE_SETUP_SQL,
  adminSignIn,
  adminSignOut,
  deleteCloudCategory,
  deleteCloudPost,
  fetchCloudCategories,
  fetchCloudPosts,
  getAdminSession,
  getStorageConfig,
  isSupabaseConfigured,
  loadLocalCategories,
  loadLocalPosts,
  saveLocalCategories,
  saveLocalPosts,
  saveStorageConfig,
  upsertCloudCategory,
  upsertCloudPost,
} from '../services/blogStorage';

const THEME_KEY = 'dnk_portfolio_blog_theme_v1';
const CAT_COLORS = ['#a83c24', '#1e6b58', '#6b4ba3', '#285796', '#b57618', '#b03a5b'];

export default function BlogReader({ owner, blog, initialPostId, onClose }) {
  // Default to warm parchment Light Theme matching the antique book, with toggle to Dark Theme
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || 'light';
    } catch {
      return 'light';
    }
  });
  const [layout, setLayout] = useState('bento'); // 'bento' | 'list'
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);

  const [savedPosts, setSavedPosts] = useState(() => loadLocalPosts());
  const [categories, setCategories] = useState(() => loadLocalCategories());

  const [view, setView] = useState(initialPostId ? 'article' : 'index'); // 'index' | 'article' | 'editor'
  const [activePostId, setActivePostId] = useState(initialPostId || null);
  const [editingPost, setEditingPost] = useState(null);
  const [closing, setClosing] = useState(false);

  // Admin Authentication state (backed by Supabase Auth)
  const [adminSession, setAdminSession] = useState(() => getAdminSession());
  const isAdmin = Boolean(adminSession?.access_token);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginEmail, setLoginEmail] = useState(owner.email || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Category Manager modal state (Admin only)
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CAT_COLORS[0]);

  // Cloud DB & Media Settings modal state (Admin only)
  const [dbModalOpen, setDbModalOpen] = useState(false);
  const [dbConfig, setDbConfig] = useState(() => getStorageConfig());
  const [dbStatus, setDbStatus] = useState('');
  const [copiedSql, setCopiedSql] = useState(false);

  const scrollRef = useRef(null);
  const cloudConnected = isSupabaseConfigured(dbConfig);

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    if (loginLoading) return;
    setLoginLoading(true);
    setLoginError('');
    try {
      const session = await adminSignIn(loginEmail, loginPassword);
      setAdminSession(session);
      setLoginPassword('');
      setLoginModalOpen(false);
      syncFromCloud(false);
    } catch (err) {
      setLoginError(err.message || 'Login failed. Check your email and password.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    await adminSignOut();
    setAdminSession(null);
    setCatModalOpen(false);
    setDbModalOpen(false);
    if (view === 'editor') {
      setEditingPost(null);
      setView('index');
    }
  };

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
  };

  // Sync from Supabase automatically on mount if configured
  const syncFromCloud = async (showFeedback = false) => {
    if (!isSupabaseConfigured()) return;
    if (showFeedback) setDbStatus('Syncing with Supabase...');
    try {
      const [cloudPosts, cloudCats] = await Promise.all([fetchCloudPosts(), fetchCloudCategories()]);
      if (Array.isArray(cloudPosts)) {
        setSavedPosts(cloudPosts);
        saveLocalPosts(cloudPosts);
      }
      if (Array.isArray(cloudCats) && cloudCats.length > 0) {
        setCategories(cloudCats);
        saveLocalCategories(cloudCats);
      }
      if (showFeedback) {
        setDbStatus(`Synced ${cloudPosts?.length || 0} cloud posts`);
        setTimeout(() => setDbStatus(''), 3000);
      }
    } catch (err) {
      if (showFeedback) {
        const msg = err.message || '';
        setDbStatus(
          msg.includes('404')
            ? 'Connected to Supabase! Run "Copy Supabase SQL Setup" once in your Supabase SQL Editor to create the tables.'
            : msg || 'Could not reach Supabase'
        );
      }
    }
  };

  useEffect(() => {
    syncFromCloud(false);
  }, []);

  // Merge user-authored / cloud posts with built-in posts
  const allPosts = useMemo(() => {
    const map = new Map();
    blog.posts.forEach((p) => map.set(p.id, p));
    savedPosts.forEach((p) => map.set(p.id, p));
    const builtInIds = new Set(blog.posts.map((p) => p.id));
    const primary = blog.posts.map((p) => map.get(p.id));
    const extras = savedPosts.filter((p) => !builtInIds.has(p.id));
    return [...primary, ...extras];
  }, [blog.posts, savedPosts]);

  // Filtered & paginated posts
  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'All') return allPosts;
    return allPosts.filter((p) => p.category === selectedCategory);
  }, [allPosts, selectedCategory]);

  const pageSize = layout === 'bento' ? 4 : 5;
  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const paginatedPosts = filteredPosts.slice(pageStart, pageStart + pageSize);

  const activePost = allPosts.find((p) => p.id === activePostId) || null;
  const activeIdx = activePost ? allPosts.findIndex((p) => p.id === activePost.id) : -1;
  const nextPost = activeIdx >= 0 ? allPosts[(activeIdx + 1) % allPosts.length] : null;
  const isCustomPost = activePost ? savedPosts.some((p) => p.id === activePost.id) : false;

  const handleSavePost = async (post) => {
    if (!isAdmin) return;
    const exists = savedPosts.some((p) => p.id === post.id);
    const next = exists ? savedPosts.map((p) => (p.id === post.id ? post : p)) : [post, ...savedPosts];
    setSavedPosts(next);
    saveLocalPosts(next);

    // Ensure post's category exists in managed categories
    if (post.category && !categories.some((c) => c.name === post.category)) {
      const newCat = {
        id: post.category.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name: post.category,
        color: post.color || '#a83c24',
      };
      const nextCats = [...categories, newCat];
      setCategories(nextCats);
      saveLocalCategories(nextCats);
      upsertCloudCategory(newCat).catch(() => {});
    }

    upsertCloudPost(post).catch(() => {});
    setEditingPost(null);
    setActivePostId(post.id);
    setView('article');
  };

  const handleDeletePost = (postId) => {
    if (!isAdmin) return;
    const next = savedPosts.filter((p) => p.id !== postId);
    setSavedPosts(next);
    saveLocalPosts(next);
    deleteCloudPost(postId).catch(() => {});
    setActivePostId(null);
    setView('index');
  };

  const handleAddCategory = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) return;
    const cat = {
      id: trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `cat-${Date.now()}`,
      name: trimmed,
      color: newCatColor,
    };
    const next = [...categories, cat];
    setCategories(next);
    saveLocalCategories(next);
    upsertCloudCategory(cat).catch(() => {});
    setNewCatName('');
  };

  const handleDeleteCategory = (cat) => {
    if (!isAdmin) return;
    const next = categories.filter((c) => c.id !== cat.id);
    setCategories(next);
    saveLocalCategories(next);
    deleteCloudCategory(cat.id).catch(() => {});
    if (selectedCategory === cat.name) {
      setSelectedCategory('All');
      setCurrentPage(1);
    }
  };

  const handleSaveDbConfig = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    saveStorageConfig(dbConfig);
    if (isSupabaseConfigured(dbConfig)) {
      await syncFromCloud(true);
    } else {
      setDbStatus('Saved settings (using Local Browser Storage)');
      setTimeout(() => setDbStatus(''), 2500);
    }
  };

  const handleCopySql = () => {
    navigator.clipboard?.writeText(SUPABASE_SETUP_SQL).catch(() => {});
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  const openPost = (postId) => {
    setActivePostId(postId);
    setView('article');
  };

  const openEditor = (postToEdit = null) => {
    if (!isAdmin) return;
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
        if (loginModalOpen) {
          setLoginModalOpen(false);
        } else if (catModalOpen) {
          setCatModalOpen(false);
        } else if (dbModalOpen) {
          setDbModalOpen(false);
        } else if (view === 'editor' || view === 'article') {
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
  }, [view, closing, loginModalOpen, catModalOpen, dbModalOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [view, activePostId, safePage]);

  const renderAuthorRow = (post) => (
    <div className="bento-meta-row">
      <div className="bento-author">
        <span className="bento-avatar" style={{ borderColor: `${post.color}77`, color: post.color }}>
          {owner.monogram}
        </span>
        <span>{post.author || owner.shortName}</span>
      </div>
      <span className="bento-date">{post.date}</span>
    </div>
  );

  // Use the iconic 4-slot asymmetric bento layout whenever we have 4 posts in Bento mode
  const useAsymmetricBento = layout === 'bento' && paginatedPosts.length === 4;

  return (
    <div
      className={`blog-fullscreen theme-${theme} ${closing ? 'is-closing' : ''}`}
      ref={scrollRef}
      role="dialog"
      aria-modal="true"
      aria-label={blog.sectionTitle}
    >
      {/* Top Navigation: Daniel's Name + Theme Toggle + Categories + DB + Write Post + Close */}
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

          <button
            className="bento-icon-only-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Warm Book Light Theme'}
            aria-label="Toggle blog theme"
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          {isAdmin ? (
            <>
              <button
                className="bento-ghost-btn"
                onClick={() => setCatModalOpen(true)}
                title="Manage Blog Categories"
              >
                <Tag size={14} />
                <span className="hide-xs">Categories</span>
              </button>

              <button
                className={`bento-ghost-btn ${cloudConnected ? 'is-connected' : ''}`}
                onClick={() => setDbModalOpen(true)}
                title="Configure Free Cloud Database & Image Storage"
              >
                <Database size={14} />
                <span className="hide-xs">{cloudConnected ? 'Cloud DB' : 'Storage'}</span>
              </button>

              {view !== 'editor' && (
                <button className="bento-write-btn" onClick={() => openEditor(null)}>
                  <PenSquare size={14} />
                  <span>Write Post</span>
                </button>
              )}

              <button
                className="bento-icon-only-btn"
                onClick={handleAdminLogout}
                title={`Sign out (${adminSession?.email || 'Admin'})`}
                aria-label="Sign out of Admin"
              >
                <LogOut size={14} />
              </button>
            </>
          ) : (
            <button
              className="bento-icon-only-btn"
              onClick={() => {
                setLoginError('');
                setLoginModalOpen(true);
              }}
              title="Admin Login"
              aria-label="Admin Login"
            >
              <Lock size={14} />
            </button>
          )}

          <button className="bento-close-btn" onClick={triggerClose} aria-label="Close blog and return to book">
            <X size={15} />
            <span>Close</span>
          </button>
        </div>
      </header>

      <main className="bento-container">
        {view === 'editor' && isAdmin && (
          <BlogEditor
            initialPost={editingPost}
            categories={categories}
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

              {isAdmin && (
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
              )}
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
            {/* Header Row + Arrangement Switcher (Bento vs List) */}
            <div className="bento-page-header">
              <div>
                <h1 className="bento-page-title">{blog.sectionTitle}</h1>
                <p className="bento-page-sub">{blog.tagline}</p>
              </div>

              <div className="bento-controls-right">
                <div className="bento-layout-switch" role="group" aria-label="Blog layout arrangement">
                  <button
                    type="button"
                    className={`bento-switch-btn ${layout === 'bento' ? 'is-active' : ''}`}
                    onClick={() => {
                      setLayout('bento');
                      setCurrentPage(1);
                    }}
                    title="Bento Grid Arrangement"
                  >
                    <LayoutGrid size={14} />
                    <span>Grid</span>
                  </button>
                  <button
                    type="button"
                    className={`bento-switch-btn ${layout === 'list' ? 'is-active' : ''}`}
                    onClick={() => {
                      setLayout('list');
                      setCurrentPage(1);
                    }}
                    title="List Arrangement"
                  >
                    <List size={14} />
                    <span>List</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Category Filter Strip */}
            <div className="bento-cat-bar">
              <button
                type="button"
                className={`bento-cat-pill ${selectedCategory === 'All' ? 'is-active' : ''}`}
                onClick={() => {
                  setSelectedCategory('All');
                  setCurrentPage(1);
                }}
              >
                <span>All</span>
                <span className="bento-cat-count">{allPosts.length}</span>
              </button>

              {categories.map((cat) => {
                const count = allPosts.filter((p) => p.category === cat.name).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`bento-cat-pill ${selectedCategory === cat.name ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedCategory(cat.name);
                      setCurrentPage(1);
                    }}
                  >
                    <span className="bento-cat-dot" style={{ background: cat.color }} />
                    <span>{cat.name}</span>
                    <span className="bento-cat-count">{count}</span>
                  </button>
                );
              })}

              {isAdmin && (
                <button
                  type="button"
                  className="bento-cat-pill bento-cat-add"
                  onClick={() => setCatModalOpen(true)}
                  title="Add or Manage Categories"
                >
                  <Plus size={13} />
                  <span>Manage</span>
                </button>
              )}
            </div>

            {/* Empty Filter State */}
            {paginatedPosts.length === 0 ? (
              <div className="bento-empty">
                <p>No blog posts in “{selectedCategory}” yet.</p>
                {isAdmin && (
                  <button className="bento-write-btn" onClick={() => openEditor(null)}>
                    <PenSquare size={14} />
                    <span>Write the first post</span>
                  </button>
                )}
              </div>
            ) : layout === 'list' ? (
              /* Editorial List View */
              <div className="bento-list-view">
                {paginatedPosts.map((post) => (
                  <article
                    key={post.id}
                    className="bento-list-row"
                    onClick={() => openPost(post.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && openPost(post.id)}
                  >
                    <div className="bento-list-thumb">
                      <PostVisual post={post} />
                    </div>
                    <div className="bento-list-body">
                      {renderAuthorRow(post)}
                      <div className="bento-cat-line">
                        <span className="bento-cat-dot" style={{ background: post.color }} />
                        <span>{post.category}</span>
                        <span>·</span>
                        <span>{post.readTime}</span>
                      </div>
                      <h2 className="bento-list-title">{post.title}</h2>
                      <p className="bento-list-excerpt">{post.excerpt}</p>
                      <div className="bento-list-readmore" style={{ color: post.color }}>
                        <span>Read post</span>
                        <ArrowRight size={14} />
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : useAsymmetricBento ? (
              /* Iconic 4-Slot Asymmetric Bento Grid */
              <div className="bento-grid">
                <article
                  className="bento-card bento-slot-tall"
                  onClick={() => openPost(paginatedPosts[0].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(paginatedPosts[0].id)}
                >
                  <PostVisual post={paginatedPosts[0]} variant="tall" />
                  <div className="bento-card-content">
                    {renderAuthorRow(paginatedPosts[0])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: paginatedPosts[0].color }} />
                      <span>{paginatedPosts[0].category}</span>
                      <span>·</span>
                      <span>{paginatedPosts[0].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{paginatedPosts[0].title}</h2>
                    <p className="bento-card-excerpt">{paginatedPosts[0].excerpt}</p>
                  </div>
                </article>

                <article
                  className="bento-card bento-slot-mid"
                  onClick={() => openPost(paginatedPosts[1].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(paginatedPosts[1].id)}
                >
                  <PostVisual post={paginatedPosts[1]} />
                  <div className="bento-card-content">
                    {renderAuthorRow(paginatedPosts[1])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: paginatedPosts[1].color }} />
                      <span>{paginatedPosts[1].category}</span>
                      <span>·</span>
                      <span>{paginatedPosts[1].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{paginatedPosts[1].title}</h2>
                  </div>
                </article>

                <article
                  className="bento-card bento-slot-square"
                  onClick={() => openPost(paginatedPosts[2].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(paginatedPosts[2].id)}
                >
                  <PostVisual post={paginatedPosts[2]} />
                  <div className="bento-card-content">
                    {renderAuthorRow(paginatedPosts[2])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: paginatedPosts[2].color }} />
                      <span>{paginatedPosts[2].category}</span>
                      <span>·</span>
                      <span>{paginatedPosts[2].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{paginatedPosts[2].title}</h2>
                  </div>
                </article>

                <article
                  className="bento-card bento-slot-wide"
                  onClick={() => openPost(paginatedPosts[3].id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && openPost(paginatedPosts[3].id)}
                >
                  <div className="bento-wide-text">
                    {renderAuthorRow(paginatedPosts[3])}
                    <div className="bento-cat-line">
                      <span className="bento-cat-dot" style={{ background: paginatedPosts[3].color }} />
                      <span>{paginatedPosts[3].category}</span>
                      <span>·</span>
                      <span>{paginatedPosts[3].readTime}</span>
                    </div>
                    <h2 className="bento-card-title">{paginatedPosts[3].title}</h2>
                    <p className="bento-card-excerpt">{paginatedPosts[3].excerpt}</p>
                  </div>
                  <div className="bento-wide-visual">
                    <PostVisual post={paginatedPosts[3]} />
                  </div>
                </article>
              </div>
            ) : (
              /* Balanced Grid for filtered or overflow pages (1–3 posts) */
              <div className="bento-extra-grid">
                {paginatedPosts.map((post) => (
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
            )}

            {/* Pagination Controls */}
            {filteredPosts.length > 0 && (
              <nav className="bento-pagination" aria-label="Blog pagination">
                <div className="bento-page-summary">
                  Showing {pageStart + 1}–{Math.min(pageStart + pageSize, filteredPosts.length)} of {filteredPosts.length}{' '}
                  {filteredPosts.length === 1 ? 'post' : 'posts'}
                </div>

                <div className="bento-page-buttons">
                  <button
                    type="button"
                    className="bento-ghost-btn"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={14} />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      className={`bento-page-num ${safePage === pageNum ? 'is-active' : ''}`}
                      onClick={() => setCurrentPage(pageNum)}
                    >
                      {pageNum}
                    </button>
                  ))}

                  <button
                    type="button"
                    className="bento-ghost-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </nav>
            )}

            <footer className="bento-footer">
              <span>{owner.footerTagline}</span>
              <span>{owner.copyright}</span>
            </footer>
          </section>
        )}
      </main>

      {/* Admin Login Modal */}
      {loginModalOpen && (
        <div className="bento-modal-backdrop" onClick={() => !loginLoading && setLoginModalOpen(false)}>
          <div className="bento-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bento-modal-head">
              <div>
                <div className="editor-kicker">ADMIN ACCESS</div>
                <h3>Sign In to Manage Blog</h3>
              </div>
              <button
                className="bento-icon-only-btn"
                onClick={() => !loginLoading && setLoginModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <p className="db-intro">
              Sign in with your Supabase Auth admin account to write, edit, delete posts, manage categories, and configure storage.
            </p>

            <form className="db-form" onSubmit={handleAdminLogin}>
              <input
                type="email"
                placeholder="Admin Email"
                required
                disabled={loginLoading}
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
              />
              <input
                type="password"
                placeholder="Password"
                required
                disabled={loginLoading}
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
              />
              {loginError && <div className="db-error-text">{loginError}</div>}
              <div className="db-actions">
                <button type="submit" className="bento-write-btn" disabled={loginLoading}>
                  <Lock size={13} />
                  <span>{loginLoading ? 'Signing in...' : 'Sign In'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Manager Modal (Admin Only) */}
      {isAdmin && catModalOpen && (
        <div className="bento-modal-backdrop" onClick={() => setCatModalOpen(false)}>
          <div className="bento-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bento-modal-head">
              <div>
                <div className="editor-kicker">BLOG TAXONOMY</div>
                <h3>Manage Categories</h3>
              </div>
              <button className="bento-icon-only-btn" onClick={() => setCatModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form className="cat-add-form" onSubmit={handleAddCategory}>
              <input
                type="text"
                placeholder="New category name (e.g. Poetry, Engineering)..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                required
              />
              <div className="editor-swatches">
                {CAT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className={`editor-swatch ${newCatColor === hex ? 'is-selected' : ''}`}
                    style={{ background: hex }}
                    onClick={() => setNewCatColor(hex)}
                  />
                ))}
              </div>
              <button type="submit" className="bento-write-btn">
                <Plus size={14} />
                <span>Add</span>
              </button>
            </form>

            <div className="cat-list">
              {categories.map((cat) => {
                const count = allPosts.filter((p) => p.category === cat.name).length;
                return (
                  <div className="cat-list-row" key={cat.id}>
                    <div className="cat-list-info">
                      <span className="bento-cat-dot" style={{ background: cat.color }} />
                      <span className="cat-list-name">{cat.name}</span>
                      <span className="bento-cat-count">{count} posts</span>
                    </div>
                    <button
                      type="button"
                      className="bento-ghost-btn is-danger"
                      onClick={() => handleDeleteCategory(cat)}
                      disabled={categories.length <= 1}
                      title="Delete category"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Free Cloud Database & Image Storage Settings Modal (Admin Only) */}
      {isAdmin && dbModalOpen && (
        <div className="bento-modal-backdrop" onClick={() => setDbModalOpen(false)}>
          <div className="bento-modal bento-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="bento-modal-head">
              <div>
                <div className="editor-kicker">FREE CLOUD BACKEND &amp; IMAGE STORAGE</div>
                <h3>Connect Database &amp; Media</h3>
              </div>
              <button className="bento-icon-only-btn" onClick={() => setDbModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <p className="db-intro">
              Currently saving to:{' '}
              <strong>{cloudConnected ? 'Supabase Cloud (PostgreSQL + Storage)' : 'Local Browser Storage'}</strong>.
              Connect a free <strong>Supabase</strong> project (500 MB DB + 1 GB image storage) or{' '}
              <strong>Cloudinary</strong> (25 GB free image CDN) so posts &amp; pictures sync across all visitors.
            </p>

            <form className="db-form" onSubmit={handleSaveDbConfig}>
              <div className="db-section-label">Supabase (Free Database + Image Storage)</div>
              <input
                type="url"
                placeholder="Supabase Project URL (https://xxxxx.supabase.co)"
                value={dbConfig.supabaseUrl}
                onChange={(e) => setDbConfig({ ...dbConfig, supabaseUrl: e.target.value })}
              />
              <input
                type="password"
                placeholder="Supabase Publishable / Anon Key (sb_publishable_... or eyJ...)"
                value={dbConfig.supabaseAnonKey}
                onChange={(e) => setDbConfig({ ...dbConfig, supabaseAnonKey: e.target.value })}
              />

              <div className="db-section-label">Cloudinary (Optional Free 25GB Image CDN)</div>
              <div className="db-two-col">
                <input
                  type="text"
                  placeholder="Cloud Name"
                  value={dbConfig.cloudinaryCloud}
                  onChange={(e) => setDbConfig({ ...dbConfig, cloudinaryCloud: e.target.value })}
                />
                <input
                  type="text"
                  placeholder="Unsigned Upload Preset"
                  value={dbConfig.cloudinaryPreset}
                  onChange={(e) => setDbConfig({ ...dbConfig, cloudinaryPreset: e.target.value })}
                />
              </div>

              <div className="db-actions">
                <button type="submit" className="bento-write-btn">
                  <RefreshCw size={13} />
                  <span>Save &amp; Sync</span>
                </button>
                <button type="button" className="bento-ghost-btn" onClick={handleCopySql}>
                  {copiedSql ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedSql ? 'SQL Copied' : 'Copy Supabase SQL Setup'}</span>
                </button>
                {dbStatus && <span className="db-status-text">{dbStatus}</span>}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
