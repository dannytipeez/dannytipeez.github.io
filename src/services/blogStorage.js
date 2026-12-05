/**
 * Blog Storage & Image Upload Service
 * Supports:
 *  1. Supabase (Free PostgreSQL DB + Free 1GB Image Storage via native REST API)
 *  2. Cloudinary (Optional Free 25GB Image CDN via unsigned upload)
 *  3. Local Browser Storage fallback (works immediately with zero setup)
 */

const POSTS_KEY = 'dnk_portfolio_blog_posts_v1';
const CATS_KEY = 'dnk_portfolio_blog_categories_v1';
const CONFIG_KEY = 'dnk_portfolio_db_config_v1';
const AUTH_KEY = 'dnk_portfolio_admin_session_v1';

// Public client-side defaults (safe for browser & GitHub Pages — never put DB passwords or API secrets here)
const DEFAULT_PUBLIC_CONFIG = {
  supabaseUrl: 'https://tmhdnwjvcwxlqybbuomi.supabase.co',
  supabaseAnonKey: 'sb_publishable_8FI1MAzPkpRZ114imS_lXg__7jROhOK',
  cloudinaryCloud: 'sjwtwrax',
  cloudinaryPreset: '',
};

export const DEFAULT_CATEGORIES = [
  { id: 'my-philosophy', name: 'My Philosophy', color: '#a83c24' },
  { id: 'creativity-craft', name: 'Creativity & Craft', color: '#1e6b58' },
  { id: 'design-thought', name: 'Design & Thought', color: '#6b4ba3' },
  { id: 'ai-systems', name: 'AI & Systems', color: '#285796' },
];

export const SUPABASE_SETUP_SQL = `-- Run this ONCE in your Supabase SQL Editor (https://supabase.com/dashboard/project/tmhdnwjvcwxlqybbuomi/sql):
create table if not exists public.blog_posts (
  id text primary key,
  title text not null,
  excerpt text,
  category text not null,
  author text,
  date text,
  read_time text,
  color text,
  visual text,
  cover_image text,
  content text not null,
  code_preview text,
  code_language text,
  code_filename text,
  created_at timestamptz default now()
);

create table if not exists public.blog_categories (
  id text primary key,
  name text not null,
  color text not null
);

alter table public.blog_posts enable row level security;
alter table public.blog_categories enable row level security;

drop policy if exists "Public read posts" on public.blog_posts;
drop policy if exists "Public write posts" on public.blog_posts;
drop policy if exists "Admin write posts" on public.blog_posts;
create policy "Public read posts" on public.blog_posts for select using (true);
create policy "Admin write posts" on public.blog_posts
  for all to authenticated using (true) with check (true);

drop policy if exists "Public read cats" on public.blog_categories;
drop policy if exists "Public write cats" on public.blog_categories;
drop policy if exists "Admin write cats" on public.blog_categories;
create policy "Public read cats" on public.blog_categories for select using (true);
create policy "Admin write cats" on public.blog_categories
  for all to authenticated using (true) with check (true);

-- Create public Storage bucket for blog pictures + admin-only upload policy:
insert into storage.buckets (id, name, public)
values ('blog-images', 'blog-images', true)
on conflict (id) do nothing;

drop policy if exists "Public view blog images" on storage.objects;
drop policy if exists "Public upload blog images" on storage.objects;
drop policy if exists "Admin upload blog images" on storage.objects;
create policy "Public view blog images" on storage.objects
  for select using (bucket_id = 'blog-images');
create policy "Admin upload blog images" on storage.objects
  for insert to authenticated with check (bucket_id = 'blog-images');`;

export function getStorageConfig() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
  } catch {
    saved = {};
  }

  return {
    supabaseUrl: (saved.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || DEFAULT_PUBLIC_CONFIG.supabaseUrl)
      .trim()
      .replace(/\/$/, ''),
    supabaseAnonKey: (
      saved.supabaseAnonKey ||
      import.meta.env.VITE_SUPABASE_ANON_KEY ||
      DEFAULT_PUBLIC_CONFIG.supabaseAnonKey
    ).trim(),
    cloudinaryCloud: (
      saved.cloudinaryCloud ||
      import.meta.env.VITE_CLOUDINARY_CLOUD_NAME ||
      DEFAULT_PUBLIC_CONFIG.cloudinaryCloud
    ).trim(),
    cloudinaryPreset: (
      saved.cloudinaryPreset ||
      import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET ||
      DEFAULT_PUBLIC_CONFIG.cloudinaryPreset
    ).trim(),
  };
}

export function saveStorageConfig(cfg) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function isSupabaseConfigured(cfg = getStorageConfig()) {
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
}

export function getAdminSession() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session || !session.access_token) return null;
    return session;
  } catch {
    return null;
  }
}

function saveAdminSession(session) {
  try {
    if (session) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(AUTH_KEY);
    }
  } catch {
    // ignore
  }
}

export async function adminSignIn(email, password) {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) {
    throw new Error('Supabase URL and publishable key are not configured.');
  }

  const res = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: cfg.supabaseAnonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || 'Invalid email or password.');
  }

  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (data.expires_in || 3600) * 1000 - 30000,
    email: data.user?.email || email.trim(),
  };
  saveAdminSession(session);
  return session;
}

export async function getValidAdminToken() {
  const session = getAdminSession();
  if (!session) return null;
  if (session.expires_at && Date.now() < session.expires_at) {
    return session.access_token;
  }
  if (!session.refresh_token) return session.access_token;

  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;

  try {
    const res = await fetch(`${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      saveAdminSession(null);
      return null;
    }
    const refreshed = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || session.refresh_token,
      expires_at: Date.now() + (data.expires_in || 3600) * 1000 - 30000,
      email: data.user?.email || session.email,
    };
    saveAdminSession(refreshed);
    return refreshed.access_token;
  } catch {
    return session.access_token;
  }
}

export async function adminSignOut() {
  const session = getAdminSession();
  const cfg = getStorageConfig();
  saveAdminSession(null);
  if (session?.access_token && isSupabaseConfigured(cfg)) {
    fetch(`${cfg.supabaseUrl}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
    }).catch(() => {});
  }
}

function supabaseHeaders(cfg, extra = {}, authToken = null) {
  const headers = {
    apikey: cfg.supabaseAnonKey,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
    ...extra,
  };
  // Use authenticated admin JWT when writing, or legacy JWT anon key if present
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  } else if (cfg.supabaseAnonKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cfg.supabaseAnonKey}`;
  }
  return headers;
}

function toDbPost(p) {
  return {
    id: p.id,
    title: p.title,
    excerpt: p.excerpt || '',
    category: p.category || 'My Philosophy',
    author: p.author || 'Daniel Kariuki',
    date: p.date || '',
    read_time: p.readTime || '3 min read',
    color: p.color || '#a83c24',
    visual: p.visual || 'code',
    cover_image: p.coverImage || '',
    content: p.content || '',
    code_preview: p.codePreview || '',
    code_language: p.codeLanguage || '',
    code_filename: p.codeFilename || '',
  };
}

function fromDbPost(row) {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt || '',
    category: row.category || 'My Philosophy',
    author: row.author || 'Daniel Kariuki',
    date: row.date || '',
    readTime: row.read_time || '3 min read',
    color: row.color || '#a83c24',
    visual: row.visual || 'code',
    coverImage: row.cover_image || '',
    content: row.content || '',
    codePreview: row.code_preview || '',
    codeLanguage: row.code_language || '',
    codeFilename: row.code_filename || '',
    isCustom: true,
  };
}

export function loadLocalPosts() {
  try {
    const parsed = JSON.parse(localStorage.getItem(POSTS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalPosts(posts) {
  try {
    localStorage.setItem(POSTS_KEY, JSON.stringify(posts));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalCategories() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CATS_KEY) || 'null');
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback
  }
  return DEFAULT_CATEGORIES;
}

export function saveLocalCategories(cats) {
  try {
    localStorage.setItem(CATS_KEY, JSON.stringify(cats));
  } catch {
    // ignore
  }
}

export async function fetchCloudPosts() {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/blog_posts?select=*&order=created_at.desc`, {
    headers: supabaseHeaders(cfg),
  });
  if (!res.ok) throw new Error(`Supabase fetch posts failed (${res.status})`);
  const rows = await res.json();
  return rows.map(fromDbPost);
}

export async function upsertCloudPost(post) {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  const token = await getValidAdminToken();
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/blog_posts?on_conflict=id`, {
    method: 'POST',
    headers: supabaseHeaders(cfg, { Prefer: 'resolution=merge-duplicates,return=representation' }, token),
    body: JSON.stringify(toDbPost(post)),
  });
  if (!res.ok) throw new Error(`Supabase save post failed (${res.status})`);
  return res.json();
}

export async function deleteCloudPost(postId) {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  const token = await getValidAdminToken();
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/blog_posts?id=eq.${encodeURIComponent(postId)}`, {
    method: 'DELETE',
    headers: supabaseHeaders(cfg, {}, token),
  });
  if (!res.ok) throw new Error(`Supabase delete post failed (${res.status})`);
  return true;
}

export async function fetchCloudCategories() {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/blog_categories?select=*`, {
    headers: supabaseHeaders(cfg),
  });
  if (!res.ok) throw new Error(`Supabase fetch categories failed (${res.status})`);
  return res.json();
}

export async function upsertCloudCategory(cat) {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  const token = await getValidAdminToken();
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/blog_categories?on_conflict=id`, {
    method: 'POST',
    headers: supabaseHeaders(cfg, { Prefer: 'resolution=merge-duplicates,return=representation' }, token),
    body: JSON.stringify({ id: cat.id, name: cat.name, color: cat.color }),
  });
  if (!res.ok) throw new Error(`Supabase save category failed (${res.status})`);
  return res.json();
}

export async function deleteCloudCategory(catId) {
  const cfg = getStorageConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  const token = await getValidAdminToken();
  const res = await fetch(`${cfg.supabaseUrl}/rest/v1/blog_categories?id=eq.${encodeURIComponent(catId)}`, {
    method: 'DELETE',
    headers: supabaseHeaders(cfg, {}, token),
  });
  if (!res.ok) throw new Error(`Supabase delete category failed (${res.status})`);
  return true;
}

/**
 * Compress an uploaded image client-side so local storage stays fast
 * and cloud uploads stay crisp & lightweight (< 250KB).
 */
export function compressImageFile(file, maxWidth = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => resolve({ dataUrl, blob }),
          'image/jpeg',
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Upload a blog image using the best configured destination:
 *  1. Cloudinary (free 25GB CDN) if configured
 *  2. Supabase Storage (`blog-images` bucket, free 1GB) if configured
 *  3. Compressed inline Data URL (saved locally in browser) as fallback
 */
export async function uploadBlogImage(file) {
  const cfg = getStorageConfig();
  const { dataUrl, blob } = await compressImageFile(file);

  // 1. Cloudinary Free Unsigned Upload
  if (cfg.cloudinaryCloud && cfg.cloudinaryPreset) {
    const fd = new FormData();
    fd.append('file', blob, file.name || 'blog-image.jpg');
    fd.append('upload_preset', cfg.cloudinaryPreset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudinaryCloud}/image/upload`, {
      method: 'POST',
      body: fd,
    });
    if (res.ok) {
      const json = await res.json();
      if (json.secure_url) return { url: json.secure_url, provider: 'Cloudinary' };
    }
  }

  // 2. Supabase Storage (`blog-images` public bucket — uses authenticated admin token)
  if (isSupabaseConfigured(cfg)) {
    const token = await getValidAdminToken();
    const safeName = `${Date.now()}-${(file.name || 'img.jpg').replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const uploadUrl = `${cfg.supabaseUrl}/storage/v1/object/blog-images/${safeName}`;
    const storageHeaders = {
      apikey: cfg.supabaseAnonKey,
      'Content-Type': 'image/jpeg',
    };
    if (token) {
      storageHeaders.Authorization = `Bearer ${token}`;
    } else if (cfg.supabaseAnonKey.startsWith('eyJ')) {
      storageHeaders.Authorization = `Bearer ${cfg.supabaseAnonKey}`;
    }
    const res = await fetch(uploadUrl, {
      method: 'POST',
      headers: storageHeaders,
      body: blob,
    });
    if (res.ok) {
      return {
        url: `${cfg.supabaseUrl}/storage/v1/object/public/blog-images/${safeName}`,
        provider: 'Supabase Storage',
      };
    }
  }

  // 3. Fallback: compressed client-side Data URL stored locally
  return { url: dataUrl, provider: 'Local Browser' };
}
