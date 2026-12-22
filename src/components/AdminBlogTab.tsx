import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  ImagePlus,
  Images,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  BLOG_CATEGORIES,
  BLOG_EDITORIAL_IMAGES,
  estimateReadingTime,
  selectRelevantBlogImages,
  slugifyBlog,
} from '../data/seedBlogs';
import { BlogFaq, BlogPost } from '../types/store';
import { auth } from '../lib/firebase';
import { apiUrl } from '../lib/api';
import { uploadProductImageFile } from '../lib/imageUpload';
import { SmartImage } from './SmartImage';
import { BlogArticleBody } from '../utils/blogMarkdown';
import { formatINR } from '../utils/recommendations';

interface AdminBlogTabProps {
  onNavigate: (path: string) => void;
  initialEditId?: string;
}

interface BlogDraftState {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  featuredImageAlt: string;
  galleryImages: string[];
  galleryImageAlts: string[];
  category: string;
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  faqs: BlogFaq[];
  relatedProductIds: string[];
  author: string;
  readingTimeMinutes: number;
  isFeatured: boolean;
  status: 'draft' | 'published';
  publishedAt?: string;
}

const EMPTY_DRAFT: BlogDraftState = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  featuredImage: '/assets/blog/blog_embroidery_craft.jpg',
  featuredImageAlt: "Hand-embroidered StylesIndia unstitched silk suits",
  galleryImages: [],
  galleryImageAlts: [],
  category: 'Unstitched Suits',
  tags: [],
  seoTitle: '',
  seoDescription: '',
  focusKeyword: '',
  secondaryKeywords: [],
  faqs: [],
  relatedProductIds: [],
  author: 'StylesIndia',
  readingTimeMinutes: 4,
  isFeatured: false,
  status: 'draft',
};

const TONE_OPTIONS = [
  {
    value: 'Refined, authoritative, warm Indian luxury fashion magazine editorial',
    label: 'Luxury Editorial (Default)',
  },
  {
    value: 'Friendly, practical styling guide with crisp actionable tips',
    label: 'Practical Styling Guide',
  },
  {
    value: 'Festive, storytelling heritage craft tone highlighting artisans',
    label: 'Heritage & Craft Storytelling',
  },
];

const GENERATION_STEPS = [
  'Analyzing your keyword and ethnic wear search intent...',
  'Drafting original long-form H2/H3 article sections...',
  'Generating SEO meta tags, URL slug, and FAQs...',
  'Matching curated editorial visuals and StylesIndia products...',
];

function postToDraft(post: BlogPost): BlogDraftState {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    content: post.content,
    featuredImage: post.featuredImage,
    featuredImageAlt: post.featuredImageAlt || post.title,
    galleryImages: [...(post.galleryImages || [])],
    galleryImageAlts: [...(post.galleryImageAlts || [])],
    category: post.category || 'Ethnic Wear',
    tags: [...(post.tags || [])],
    seoTitle: post.seoTitle || post.title,
    seoDescription: post.seoDescription || post.excerpt,
    focusKeyword: post.focusKeyword || post.title,
    secondaryKeywords: [...(post.secondaryKeywords || [])],
    faqs: (post.faqs || []).map((f) => ({ ...f })),
    relatedProductIds: [...(post.relatedProductIds || [])],
    author: post.author || 'StylesIndia',
    readingTimeMinutes: post.readingTimeMinutes || estimateReadingTime(post.content),
    isFeatured: Boolean(post.isFeatured),
    status: post.status,
    publishedAt: post.publishedAt,
  };
}

export const AdminBlogTab: React.FC<AdminBlogTabProps> = ({ onNavigate, initialEditId }) => {
  const {
    allBlogs,
    blogsSyncedToDb,
    products,
    adminSaveBlog,
    adminDeleteBlog,
    adminSeedBlogs,
    notify,
  } = useStore();

  // AI Generator controls
  const [keyword, setKeyword] = useState('');
  const [genCategory, setGenCategory] = useState('');
  const [genTone, setGenTone] = useState(TONE_OPTIONS[0].value);
  const [generating, setGenerating] = useState(false);
  const [genStepIdx, setGenStepIdx] = useState(0);
  const [genError, setGenError] = useState<string | null>(null);
  const [regenTitleLoading, setRegenTitleLoading] = useState(false);
  const [imageRotateOffset, setImageRotateOffset] = useState(1);

  // Editor state
  const [draft, setDraft] = useState<BlogDraftState | null>(null);
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [secondaryKwInput, setSecondaryKwInput] = useState('');
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [mediaModalTarget, setMediaModalTarget] = useState<'featured' | 'gallery' | 'inline' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTarget, setUploadTarget] = useState<'featured' | 'gallery'>('featured');

  // List controls
  const [listFilter, setListFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [listSearch, setListSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Open editor automatically if navigated with ?tab=blog&edit=<id>
  useEffect(() => {
    if (!initialEditId || allBlogs.length === 0) return;
    const found = allBlogs.find((b) => b.id === initialEditId);
    if (found) {
      setDraft(postToDraft(found));
    }
  }, [initialEditId, allBlogs]);

  // Animate generation progress indicator
  useEffect(() => {
    if (!generating) {
      setGenStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setGenStepIdx((prev) => Math.min(GENERATION_STEPS.length - 1, prev + 1));
    }, 3500);
    return () => window.clearInterval(timer);
  }, [generating]);

  const mediaLibraryItems = useMemo(() => {
    const items: { url: string; label: string; alt: string; source: string }[] =
      BLOG_EDITORIAL_IMAGES.map((img) => ({
        url: img.url,
        label: img.label,
        alt: img.alt,
        source: 'Editorial Library',
      }));

    for (const p of products) {
      for (const imgUrl of p.images || []) {
        if (imgUrl && !items.some((x) => x.url === imgUrl)) {
          items.push({
            url: imgUrl,
            label: p.title,
            alt: `${p.title} — ${p.categoryName}`,
            source: 'Product Catalog',
          });
        }
      }
    }
    return items;
  }, [products]);

  const filteredBlogs = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return [...allBlogs]
      .sort((a, b) => {
        const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return tb - ta;
      })
      .filter((b) => {
        if (listFilter !== 'all' && b.status !== listFilter) return false;
        if (!q) return true;
        return (
          b.title.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.slug.toLowerCase().includes(q)
        );
      });
  }, [allBlogs, listFilter, listSearch]);

  const wordCount = useMemo(() => {
    if (!draft?.content) return 0;
    return draft.content.trim().split(/\s+/).filter(Boolean).length;
  }, [draft?.content]);

  const handleGenerateBlog = async (overrideKeyword?: string) => {
    const topic = (overrideKeyword ?? keyword).trim();
    if (topic.length < 3) {
      setGenError('Please enter a keyword or topic (at least 3 characters).');
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) {
      setGenError('Please sign in with your administrator account first.');
      return;
    }

    setGenerating(true);
    setGenError(null);

    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch(apiUrl('/api/blog/generate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          keyword: topic,
          category: genCategory || undefined,
          tone: genTone,
          catalogItems: products.slice(0, 20).map((p) => ({
            id: p.id,
            title: p.title,
            categoryName: p.categoryName,
            price: p.sellingPrice,
            image: p.images?.[0] || '',
          })),
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as Partial<BlogDraftState> & {
        error?: string;
      };
      if (!resp.ok) {
        if (resp.status === 404) {
          throw new Error(
            data.error ||
              'Blog API endpoint not found on the live server. Please rebuild (npm run build) and restart the Node.js app (server.js) on your hosting server.'
          );
        }
        throw new Error(data.error || 'Could not generate blog article. Please try again.');
      }

      const generatedContent = String(data.content || '');
      setDraft({
        id: draft?.id,
        title: String(data.title || topic),
        slug: slugifyBlog(String(data.slug || data.title || topic)),
        excerpt: String(data.excerpt || ''),
        content: generatedContent,
        featuredImage: String(data.featuredImage || '/assets/blog/blog_embroidery_craft.jpg'),
        featuredImageAlt: String(data.featuredImageAlt || data.title || topic),
        galleryImages: Array.isArray(data.galleryImages) ? data.galleryImages : [],
        galleryImageAlts: Array.isArray(data.galleryImageAlts) ? data.galleryImageAlts : [],
        category: String(data.category || genCategory || 'Ethnic Wear'),
        tags: Array.isArray(data.tags) ? data.tags : [],
        seoTitle: String(data.seoTitle || data.title || topic),
        seoDescription: String(data.seoDescription || data.excerpt || ''),
        focusKeyword: String(data.focusKeyword || topic),
        secondaryKeywords: Array.isArray(data.secondaryKeywords) ? data.secondaryKeywords : [],
        faqs: Array.isArray(data.faqs) ? data.faqs : [],
        relatedProductIds: Array.isArray(data.relatedProductIds) ? data.relatedProductIds : [],
        author: 'StylesIndia',
        readingTimeMinutes: Number(data.readingTimeMinutes) || estimateReadingTime(generatedContent),
        isFeatured: draft?.isFeatured ?? false,
        status: 'draft',
      });
      setImageRotateOffset((prev) => prev + 1);
      notify('AI blog draft generated! Review, edit if needed, then Save or Publish.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Blog generation failed. Please retry.';
      setGenError(msg);
      notify(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerateTitle = async () => {
    if (!draft) return;
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setRegenTitleLoading(true);
    try {
      const idToken = await currentUser.getIdToken();
      const resp = await fetch(apiUrl('/api/blog/regenerate-title'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          keyword: draft.focusKeyword || keyword || draft.title,
          currentTitle: draft.title,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        title?: string;
        slug?: string;
        seoTitle?: string;
        seoDescription?: string;
        error?: string;
      };
      if (!resp.ok || !data.title) {
        throw new Error(data.error || 'Could not regenerate title.');
      }
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              title: data.title || prev.title,
              slug: data.slug || slugifyBlog(data.title || prev.title),
              seoTitle: data.seoTitle || prev.seoTitle,
              seoDescription: data.seoDescription || prev.seoDescription,
            }
          : prev
      );
      notify('Generated a fresh SEO title and meta description.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Title regeneration failed.', 'error');
    } finally {
      setRegenTitleLoading(false);
    }
  };

  const handleRegenerateImages = () => {
    if (!draft) return;
    const catalogImgs = products
      .filter((p) => p.images?.[0])
      .map((p) => ({ url: p.images[0], alt: `${p.title} — ${p.categoryName}` }));
    const next = selectRelevantBlogImages(
      draft.focusKeyword || draft.title || keyword,
      draft.category,
      catalogImgs,
      imageRotateOffset
    );
    setImageRotateOffset((prev) => prev + 1);
    setDraft((prev) => {
      if (!prev) return prev;
      let updatedContent = prev.content;
      const oldGallery = prev.galleryImages || [];
      if (oldGallery[0] && next.galleryImages[0]) {
        updatedContent = updatedContent.replaceAll(oldGallery[0], next.galleryImages[0]);
      }
      if (oldGallery[1] && next.galleryImages[1]) {
        updatedContent = updatedContent.replaceAll(oldGallery[1], next.galleryImages[1]);
      }
      return {
        ...prev,
        featuredImage: next.featuredImage,
        featuredImageAlt: next.featuredImageAlt,
        galleryImages: next.galleryImages,
        galleryImageAlts: next.galleryImageAlts,
        content: updatedContent,
      };
    });
    notify('Swapped in fresh topic-matched editorial images.', 'success');
  };

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    try {
      const url = await uploadProductImageFile(file);
      if (uploadTarget === 'featured') {
        setDraft((prev) => (prev ? { ...prev, featuredImage: url } : prev));
        notify('Featured image uploaded and set.', 'success');
      } else {
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                galleryImages: [...prev.galleryImages, url],
                galleryImageAlts: [...prev.galleryImageAlts, prev.title || 'StylesIndia blog visual'],
              }
            : prev
        );
        notify('Image uploaded and added to gallery.', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const insertSnippet = (snippet: string) => {
    const textarea = contentRef.current;
    if (!draft) return;
    if (!textarea) {
      setDraft({ ...draft, content: `${draft.content}\n\n${snippet}` });
      return;
    }
    const start = textarea.selectionStart ?? draft.content.length;
    const end = textarea.selectionEnd ?? draft.content.length;
    const nextContent =
      draft.content.slice(0, start) + snippet + draft.content.slice(end);
    setDraft({ ...draft, content: nextContent });
    window.setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    if (!draft) return;
    if (draft.title.trim().length < 3) {
      notify('Please add a blog title before saving.', 'error');
      return;
    }
    if (draft.content.trim().length < 50) {
      notify('Article content must be at least 50 characters.', 'error');
      return;
    }
    const safeExcerpt = (draft.excerpt.trim() || draft.content.trim().slice(0, 180)).slice(0, 400);
    if (safeExcerpt.length < 10) {
      notify('Please add a short blog excerpt (at least 10 characters).', 'error');
      return;
    }
    const safeSeoTitle = (draft.seoTitle.trim() || draft.title.trim()).slice(0, 120);
    const safeSeoDesc = (draft.seoDescription.trim() || safeExcerpt).slice(0, 300);
    const safeSlug = slugifyBlog(draft.slug || draft.title) || `post-${Date.now()}`;

    setSaving(true);
    try {
      const saved = await adminSaveBlog({
        id: draft.id,
        title: draft.title.trim(),
        slug: safeSlug,
        excerpt: safeExcerpt,
        content: draft.content.trim(),
        featuredImage: draft.featuredImage.trim() || '/assets/blog/blog_embroidery_craft.jpg',
        featuredImageAlt: (draft.featuredImageAlt || draft.title).trim(),
        galleryImages: draft.galleryImages.filter(Boolean),
        galleryImageAlts: draft.galleryImageAlts,
        category: draft.category || 'Ethnic Wear',
        tags: draft.tags,
        seoTitle: safeSeoTitle,
        seoDescription: safeSeoDesc,
        focusKeyword: (draft.focusKeyword || draft.title).trim(),
        secondaryKeywords: draft.secondaryKeywords,
        faqs: draft.faqs.filter((f) => f.question.trim() && f.answer.trim()),
        relatedProductIds: draft.relatedProductIds,
        author: draft.author.trim() || 'StylesIndia',
        readingTimeMinutes: estimateReadingTime(draft.content),
        isFeatured: draft.isFeatured,
        status: targetStatus,
        publishedAt:
          targetStatus === 'published'
            ? draft.publishedAt || new Date().toISOString()
            : draft.publishedAt,
      });
      setDraft(postToDraft(saved));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleQuickStatus = async (post: BlogPost) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    await adminSaveBlog({
      ...post,
      status: nextStatus,
      publishedAt: nextStatus === 'published' ? post.publishedAt || new Date().toISOString() : post.publishedAt,
    });
  };

  const handleSeedStarterBlogs = async () => {
    setSeeding(true);
    try {
      await adminSeedBlogs();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hidden File Input for Image Uploads */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void handleImageUpload(file);
        }}
      />

      {/* 1. AI Blog Generator Studio */}
      <section className="bg-[#2C1E18] text-[#FAF7F2] border border-[#B89352]/40 p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] tracking-[0.22em] uppercase text-[#B89352] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Blog Assistant</span>
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#FAF7F2]">
              Generate an SEO Fashion Article in One Click
            </h2>
            <p className="text-xs sm:text-sm text-[#E6DCCE]/80 max-w-2xl leading-relaxed">
              Enter any topic or keyword. The AI writes a complete structured article, meta title,
              description, URL slug, tags, FAQs, product recommendations, and matches curated
              StylesIndia imagery automatically—ready for your review before publishing.
            </p>
          </div>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 border border-[#B89352]/60 text-[#FAF7F2] text-xs inline-flex items-center gap-1.5 hover:bg-[#B89352] hover:text-[#2C1E18] transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>View sitemap.xml</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !generating) {
                e.preventDefault();
                void handleGenerateBlog();
              }
            }}
            placeholder="e.g. Latest trends in women's unstitched embroidered suits"
            className="md:col-span-6 bg-[#FAF7F2] text-[#2C1E18] border border-[#E6DCCE] px-4 py-3 text-sm placeholder:text-[#6B584C]/75 focus:outline-none focus:border-[#B89352]"
          />
          <select
            value={genCategory}
            onChange={(e) => setGenCategory(e.target.value)}
            aria-label="Preferred blog category"
            className="md:col-span-3 bg-[#FAF7F2] text-[#2C1E18] border border-[#E6DCCE] px-3 py-3 text-xs focus:outline-none"
          >
            <option value="">Auto-Select Category</option>
            {BLOG_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <select
            value={genTone}
            onChange={(e) => setGenTone(e.target.value)}
            aria-label="Writing tone"
            className="md:col-span-3 bg-[#FAF7F2] text-[#2C1E18] border border-[#E6DCCE] px-3 py-3 text-xs focus:outline-none"
          >
            {TONE_OPTIONS.map((t) => (
              <option key={t.label} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerateBlog()}
            className="px-6 py-3 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase inline-flex items-center gap-2 hover:bg-[#5F1924] disabled:opacity-60 transition-colors"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? 'Generating Article...' : 'Generate Blog'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDraft({ ...EMPTY_DRAFT })}
            className="px-4 py-3 border border-[#E6DCCE]/40 text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#B89352] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Write Blank Article</span>
          </button>

          <span className="text-[11px] text-[#E6DCCE]/70">
            Visuals use curated editorial photography, catalog photos, or your own uploads.
          </span>
        </div>

        {generating && (
          <div className="bg-[#FAF7F2]/10 border border-[#B89352]/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#FAF7F2]">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B89352]" />
                {GENERATION_STEPS[genStepIdx]}
              </span>
              <span className="text-[#B89352] tabular-nums">
                Step {genStepIdx + 1} / {GENERATION_STEPS.length}
              </span>
            </div>
            <div className="w-full h-1.5 bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#B89352] transition-all duration-700"
                style={{ width: `${((genStepIdx + 1) / GENERATION_STEPS.length) * 100}%` }}
              />
            </div>
          </div>
        )}

        {genError && (
          <div className="bg-[#7A2331]/40 border border-[#E6DCCE]/30 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#FAF7F2]" />
              {genError}
            </span>
            <button
              type="button"
              onClick={() => void handleGenerateBlog()}
              className="px-3 py-1 bg-[#FAF7F2] text-[#2C1E18] font-medium hover:bg-[#B89352] transition-colors"
            >
              Retry Generation
            </button>
          </div>
        )}
      </section>

      {/* 2. Review & Editor Workbench */}
      {draft && (
        <section className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DCCE] pb-5">
            <div>
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#B89352]">
                {draft.id ? 'Editing Article' : 'New Draft Ready for Review'}
              </p>
              <h3 className="font-serif text-3xl text-[#2C1E18]">
                {draft.title || 'Untitled Blog Post'}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={regenTitleLoading}
                onClick={() => void handleRegenerateTitle()}
                className="px-3 py-2 border border-[#E6DCCE] bg-white text-xs font-medium text-[#2C1E18] inline-flex items-center gap-1.5 hover:border-[#7A2331] disabled:opacity-60"
              >
                {regenTitleLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>Regenerate Title</span>
              </button>
              <button
                type="button"
                onClick={handleRegenerateImages}
                className="px-3 py-2 border border-[#E6DCCE] bg-white text-xs font-medium text-[#2C1E18] inline-flex items-center gap-1.5 hover:border-[#7A2331]"
              >
                <Images className="w-3.5 h-3.5" />
                <span>Regenerate Images</span>
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateBlog(draft.focusKeyword || draft.title || keyword)}
                disabled={generating}
                className="px-3 py-2 border border-[#E6DCCE] bg-white text-xs font-medium text-[#2C1E18] inline-flex items-center gap-1.5 hover:border-[#7A2331] disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#7A2331]" />
                <span>Regenerate Blog</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="px-3 py-2 border border-[#2C1E18] text-xs font-medium text-[#2C1E18] inline-flex items-center gap-1.5 hover:bg-[#2C1E18] hover:text-white transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview Blog</span>
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                aria-label="Close editor"
                className="p-2 text-[#6B584C] hover:text-[#2C1E18]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Core Article Details */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-8 space-y-1.5">
              <label className="text-xs font-medium text-[#2C1E18]">Blog Title (H1)</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18]"
                maxLength={180}
              />
            </div>

            <div className="md:col-span-4 space-y-1.5">
              <label className="text-xs font-medium text-[#2C1E18]">Category</label>
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                className="w-full bg-white border border-[#E6DCCE] px-3 py-2.5 text-sm text-[#2C1E18]"
              >
                {BLOG_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-7 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#2C1E18]">SEO URL Slug</label>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, slug: slugifyBlog(draft.title) })}
                  className="text-[11px] text-[#7A2331] underline"
                >
                  Generate from title
                </button>
              </div>
              <div className="flex items-center bg-white border border-[#E6DCCE]">
                <span className="px-3 py-2 text-xs text-[#6B584C] bg-[#F3ECE1] border-r border-[#E6DCCE]">
                  /blog/
                </span>
                <input
                  type="text"
                  value={draft.slug}
                  onChange={(e) => setDraft({ ...draft, slug: slugifyBlog(e.target.value) })}
                  className="flex-1 px-3 py-2 text-xs text-[#2C1E18] focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label className="text-xs font-medium text-[#2C1E18]">Author</label>
              <input
                type="text"
                value={draft.author}
                onChange={(e) => setDraft({ ...draft, author: e.target.value })}
                className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
              />
            </div>

            <div className="md:col-span-2 flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs text-[#2C1E18] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isFeatured}
                  onChange={(e) => setDraft({ ...draft, isFeatured: e.target.checked })}
                  className="accent-[#7A2331]"
                />
                <span>Featured</span>
              </label>
            </div>

            <div className="md:col-span-12 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-[#2C1E18]">Short Excerpt</label>
                <span className="text-[11px] text-[#6B584C] tabular-nums">
                  {draft.excerpt.length}/400
                </span>
              </div>
              <textarea
                rows={2}
                value={draft.excerpt}
                onChange={(e) => setDraft({ ...draft, excerpt: e.target.value.slice(0, 400) })}
                className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18]"
              />
            </div>
          </div>

          {/* Content Editor with Formatting Toolbar */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-[#2C1E18]">
                Article Content (Markdown Formatting Supported)
              </label>
              <span className="text-[11px] text-[#6B584C] tabular-nums">
                {wordCount} words · ~{estimateReadingTime(draft.content)} min read
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 bg-[#F3ECE1] border border-[#E6DCCE] border-b-0 p-2">
              {[
                { label: 'H2', snippet: '\n\n## Section Heading\n' },
                { label: 'H3', snippet: '\n\n### Subheading\n' },
                { label: 'Bold', snippet: '**highlighted text**' },
                { label: '• List', snippet: '\n\n- First point\n- Second point\n- Third point\n' },
                { label: '1. List', snippet: '\n\n1. First step\n2. Second step\n' },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => insertSnippet(btn.snippet)}
                  className="px-2.5 py-1 bg-white border border-[#E6DCCE] text-[11px] font-medium text-[#2C1E18] hover:border-[#7A2331]"
                >
                  {btn.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setMediaModalTarget('inline')}
                className="px-2.5 py-1 bg-white border border-[#E6DCCE] text-[11px] font-medium text-[#7A2331] inline-flex items-center gap-1 hover:border-[#7A2331]"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Insert Image</span>
              </button>
            </div>
            <textarea
              ref={contentRef}
              rows={16}
              value={draft.content}
              onChange={(e) => setDraft({ ...draft, content: e.target.value })}
              className="w-full bg-white border border-[#E6DCCE] p-4 text-sm text-[#2C1E18] leading-relaxed font-mono focus:outline-none focus:border-[#7A2331]"
            />
          </div>

          {/* Featured & Gallery Images */}
          <div className="border-t border-[#E6DCCE] pt-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h4 className="font-serif text-2xl text-[#2C1E18]">Featured &amp; Additional Images</h4>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => {
                    setUploadTarget('featured');
                    uploadInputRef.current?.click();
                  }}
                  className="px-3 py-1.5 bg-[#2C1E18] text-white text-xs inline-flex items-center gap-1.5 hover:bg-[#7A2331] disabled:opacity-60"
                >
                  {uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Upload Featured</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMediaModalTarget('featured')}
                  className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331]"
                >
                  Media Library
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-5 aspect-[16/10] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden">
                <SmartImage
                  src={draft.featuredImage}
                  alt={draft.featuredImageAlt || draft.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="md:col-span-7 space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#2C1E18]">Featured Image URL</label>
                  <input
                    type="text"
                    value={draft.featuredImage}
                    onChange={(e) => setDraft({ ...draft, featuredImage: e.target.value })}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#2C1E18]">
                    Featured Image Alt Text (SEO)
                  </label>
                  <input
                    type="text"
                    value={draft.featuredImageAlt}
                    onChange={(e) => setDraft({ ...draft, featuredImageAlt: e.target.value })}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs text-[#2C1E18]"
                  />
                </div>
              </div>
            </div>

            {/* Additional Gallery */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#2C1E18]">
                  Additional Gallery Images ({draft.galleryImages.length})
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => {
                      setUploadTarget('gallery');
                      uploadInputRef.current?.click();
                    }}
                    className="px-2.5 py-1.5 border border-[#E6DCCE] bg-white text-[11px] hover:border-[#7A2331]"
                  >
                    + Upload Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaModalTarget('gallery')}
                    className="px-2.5 py-1.5 border border-[#E6DCCE] bg-white text-[11px] hover:border-[#7A2331]"
                  >
                    + Pick from Library
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={customImageUrl}
                  onChange={(e) => setCustomImageUrl(e.target.value)}
                  placeholder="Or paste an image URL (https://... or /assets/...)"
                  className="flex-1 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const u = customImageUrl.trim();
                    if (!u) return;
                    setDraft({
                      ...draft,
                      galleryImages: [...draft.galleryImages, u],
                      galleryImageAlts: [...draft.galleryImageAlts, draft.title || 'StylesIndia visual'],
                    });
                    setCustomImageUrl('');
                  }}
                  className="px-4 py-2 bg-[#2C1E18] text-white text-xs"
                >
                  Add URL
                </button>
              </div>

              {draft.galleryImages.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {draft.galleryImages.map((imgUrl, idx) => (
                    <div key={`${imgUrl}-${idx}`} className="bg-white border border-[#E6DCCE] p-2 space-y-2">
                      <div className="aspect-[16/10] bg-[#F3ECE1] overflow-hidden">
                        <SmartImage src={imgUrl} alt={draft.galleryImageAlts[idx] || ''} className="w-full h-full object-cover" />
                      </div>
                      <input
                        type="text"
                        value={draft.galleryImageAlts[idx] || ''}
                        onChange={(e) => {
                          const nextAlts = [...draft.galleryImageAlts];
                          nextAlts[idx] = e.target.value;
                          setDraft({ ...draft, galleryImageAlts: nextAlts });
                        }}
                        placeholder="Image alt text"
                        className="w-full border border-[#E6DCCE] px-2 py-1 text-[11px]"
                      />
                      <div className="flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            insertSnippet(`\n\n![${draft.galleryImageAlts[idx] || draft.title}](${imgUrl})\n\n`)
                          }
                          className="text-[#7A2331] underline"
                        >
                          Insert in Body
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              featuredImage: imgUrl,
                              featuredImageAlt: draft.galleryImageAlts[idx] || draft.title,
                            })
                          }
                          className="text-[#2C1E18] underline"
                        >
                          Make Featured
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              galleryImages: draft.galleryImages.filter((_, i) => i !== idx),
                              galleryImageAlts: draft.galleryImageAlts.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-[#6B584C] hover:text-[#7A2331]"
                          aria-label="Remove gallery image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SEO & Tags */}
          <div className="border-t border-[#E6DCCE] pt-6 space-y-5">
            <h4 className="font-serif text-2xl text-[#2C1E18]">SEO Metadata &amp; Keywords</h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <label className="text-xs font-medium text-[#2C1E18]">Meta Title</label>
                    <span className="text-[11px] text-[#6B584C] tabular-nums">
                      {draft.seoTitle.length}/60 optimal
                    </span>
                  </div>
                  <input
                    type="text"
                    value={draft.seoTitle}
                    onChange={(e) => setDraft({ ...draft, seoTitle: e.target.value.slice(0, 120) })}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between">
                    <label className="text-xs font-medium text-[#2C1E18]">Meta Description</label>
                    <span className="text-[11px] text-[#6B584C] tabular-nums">
                      {draft.seoDescription.length}/160 optimal
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={draft.seoDescription}
                    onChange={(e) =>
                      setDraft({ ...draft, seoDescription: e.target.value.slice(0, 300) })
                    }
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#2C1E18]">Primary Focus Keyword</label>
                  <input
                    type="text"
                    value={draft.focusKeyword}
                    onChange={(e) => setDraft({ ...draft, focusKeyword: e.target.value })}
                    className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Google Search Preview */}
              <div className="bg-white border border-[#E6DCCE] p-5 space-y-2 h-fit">
                <p className="text-[10px] tracking-[0.18em] uppercase text-[#B89352]">
                  Search Snippet Preview
                </p>
                <p className="text-[11px] text-[#6B584C] truncate">
                  stylesindia.store › blog › {draft.slug || 'article-slug'}
                </p>
                <p className="text-base text-[#1a0dab] font-medium leading-snug">
                  {draft.seoTitle || draft.title || 'Your SEO Title Appears Here'}
                </p>
                <p className="text-xs text-[#4d5156] leading-relaxed line-clamp-3">
                  {draft.seoDescription || draft.excerpt || 'Your concise search description appears here.'}
                </p>
              </div>
            </div>

            {/* Tags & Secondary Keywords */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#2C1E18]">Blog Tags</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && tagInput.trim()) {
                        e.preventDefault();
                        const next = tagInput.trim();
                        if (!draft.tags.includes(next)) {
                          setDraft({ ...draft, tags: [...draft.tags, next].slice(0, 10) });
                        }
                        setTagInput('');
                      }
                    }}
                    placeholder="Add tag & press Enter"
                    className="flex-1 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = tagInput.trim();
                      if (next && !draft.tags.includes(next)) {
                        setDraft({ ...draft, tags: [...draft.tags, next].slice(0, 10) });
                      }
                      setTagInput('');
                    }}
                    className="px-3 py-2 bg-[#2C1E18] text-white text-xs"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draft.tags.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 bg-[#F3ECE1] text-xs text-[#2C1E18] inline-flex items-center gap-1.5"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, tags: draft.tags.filter((x) => x !== t) })}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#2C1E18]">Secondary Keywords</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={secondaryKwInput}
                    onChange={(e) => setSecondaryKwInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && secondaryKwInput.trim()) {
                        e.preventDefault();
                        const next = secondaryKwInput.trim();
                        if (!draft.secondaryKeywords.includes(next)) {
                          setDraft({
                            ...draft,
                            secondaryKeywords: [...draft.secondaryKeywords, next].slice(0, 10),
                          });
                        }
                        setSecondaryKwInput('');
                      }
                    }}
                    placeholder="Add keyword & press Enter"
                    className="flex-1 bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = secondaryKwInput.trim();
                      if (next && !draft.secondaryKeywords.includes(next)) {
                        setDraft({
                          ...draft,
                          secondaryKeywords: [...draft.secondaryKeywords, next].slice(0, 10),
                        });
                      }
                      setSecondaryKwInput('');
                    }}
                    className="px-3 py-2 bg-[#2C1E18] text-white text-xs"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draft.secondaryKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2.5 py-1 bg-white border border-[#E6DCCE] text-xs text-[#6B584C] inline-flex items-center gap-1.5"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            secondaryKeywords: draft.secondaryKeywords.filter((x) => x !== kw),
                          })
                        }
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* FAQs Editor */}
          <div className="border-t border-[#E6DCCE] pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-2xl text-[#2C1E18]">FAQs (Structured Schema)</h4>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    faqs: [...draft.faqs, { question: '', answer: '' }],
                  })
                }
                className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs inline-flex items-center gap-1 hover:border-[#7A2331]"
              >
                <Plus className="w-3.5 h-3.5" />
                Add FAQ
              </button>
            </div>
            {draft.faqs.length === 0 ? (
              <p className="text-xs text-[#6B584C]">No FAQs added yet.</p>
            ) : (
              <div className="space-y-3">
                {draft.faqs.map((faq, idx) => (
                  <div key={idx} className="bg-white border border-[#E6DCCE] p-3.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...draft.faqs];
                          next[idx] = { ...next[idx], question: e.target.value };
                          setDraft({ ...draft, faqs: next });
                        }}
                        placeholder="Question"
                        className="flex-1 border border-[#E6DCCE] px-3 py-1.5 text-xs font-medium"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, faqs: draft.faqs.filter((_, i) => i !== idx) })
                        }
                        className="p-1.5 text-[#6B584C] hover:text-[#7A2331]"
                        aria-label="Remove FAQ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => {
                        const next = [...draft.faqs];
                        next[idx] = { ...next[idx], answer: e.target.value };
                        setDraft({ ...draft, faqs: next });
                      }}
                      placeholder="Clear, helpful answer"
                      className="w-full border border-[#E6DCCE] px-3 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Related StylesIndia Products */}
          <div className="border-t border-[#E6DCCE] pt-6 space-y-3">
            <h4 className="font-serif text-2xl text-[#2C1E18]">
              Shop the Story — Recommended Products ({draft.relatedProductIds.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {products.map((p) => {
                const checked = draft.relatedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2.5 p-2 border cursor-pointer text-xs transition-colors ${
                      checked
                        ? 'bg-[#7A2331]/5 border-[#7A2331]'
                        : 'bg-white border-[#E6DCCE] hover:border-[#B89352]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? draft.relatedProductIds.filter((id) => id !== p.id)
                          : [...draft.relatedProductIds, p.id].slice(0, 8);
                        setDraft({ ...draft, relatedProductIds: next });
                      }}
                      className="accent-[#7A2331]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#2C1E18] truncate">{p.title}</p>
                      <p className="text-[11px] text-[#6B584C]">{formatINR(p.sellingPrice)}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Bottom Save / Publish Controls */}
          <div className="border-t border-[#E6DCCE] pt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-[#6B584C]">
              Nothing is published automatically until you click{' '}
              <strong className="text-[#2C1E18]">Publish Blog</strong>.
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('draft')}
                className="px-5 py-2.5 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F3ECE1] disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save as Draft</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('published')}
                className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924] disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>
                  {draft.status === 'published' && draft.id ? 'Update Published Blog' : 'Publish Blog'}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 3. All Blog Articles Management List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-serif text-3xl text-[#2C1E18]">All Journal Articles</h3>
            <p className="text-xs text-[#6B584C]">
              {allBlogs.length} stored in database ·{' '}
              <button
                type="button"
                onClick={() => onNavigate('/blog')}
                className="text-[#7A2331] underline"
              >
                Open Public Blog Page
              </button>
            </p>
          </div>
          {!blogsSyncedToDb && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedStarterBlogs()}
              className="px-4 py-2.5 bg-[#2C1E18] text-[#FAF7F2] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] disabled:opacity-60"
            >
              {seeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Publish 3 Starter Articles</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(['all', 'published', 'draft'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setListFilter(f)}
                className={`px-3.5 py-1.5 text-xs font-medium capitalize border ${
                  listFilter === f
                    ? 'bg-[#7A2331] text-white border-[#7A2331]'
                    : 'bg-[#FBF9F5] text-[#6B584C] border-[#E6DCCE] hover:border-[#7A2331]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#6B584C] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Filter articles..."
              className="w-full bg-white border border-[#E6DCCE] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {filteredBlogs.length === 0 ? (
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-10 text-center space-y-3">
            <FileText className="w-8 h-8 text-[#B89352] mx-auto" />
            <p className="text-sm text-[#6B584C]">
              {allBlogs.length === 0
                ? 'No saved articles yet. Enter a keyword above to generate your first post, or publish the 3 curated starter articles.'
                : 'No articles match your current filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBlogs.map((post) => (
              <div
                key={post.id}
                className="bg-[#FBF9F5] border border-[#E6DCCE] p-4 flex flex-col md:flex-row gap-4 items-start md:items-center"
              >
                <div className="w-full md:w-32 aspect-[16/10] bg-[#F3ECE1] border border-[#E6DCCE] shrink-0 overflow-hidden">
                  <SmartImage
                    src={post.featuredImage}
                    alt={post.featuredImageAlt || post.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[10px] tracking-[0.12em] uppercase font-medium ${
                        post.status === 'published'
                          ? 'bg-[#2C1E18] text-[#FAF7F2]'
                          : 'bg-[#B89352]/20 text-[#2C1E18]'
                      }`}
                    >
                      {post.status}
                    </span>
                    <span className="text-[11px] text-[#7A2331]">{post.category}</span>
                    {post.isFeatured && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#B89352]">
                        <Star className="w-3 h-3 fill-[#B89352]" />
                        Featured
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif text-xl text-[#2C1E18] leading-snug">{post.title}</h4>
                  <p className="text-[11px] text-[#6B584C] truncate">/blog/{post.slug}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(postToDraft(post));
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs font-medium text-[#2C1E18] hover:border-[#7A2331]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/blog/${encodeURIComponent(post.slug)}`)}
                    className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331]"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleQuickStatus(post)}
                    className="px-3 py-1.5 border border-[#7A2331] text-xs font-medium text-[#7A2331] hover:bg-[#7A2331] hover:text-white transition-colors"
                  >
                    {post.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  {confirmDeleteId === post.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await adminDeleteBlog(post.id);
                          setConfirmDeleteId(null);
                          if (draft?.id === post.id) setDraft(null);
                        }}
                        className="px-2.5 py-1.5 bg-[#7A2331] text-white text-xs"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 border border-[#E6DCCE] bg-white text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(post.id)}
                      aria-label={`Delete ${post.title}`}
                      className="p-1.5 text-[#6B584C] hover:text-[#7A2331]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Media Library Modal */}
      {mediaModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#E6DCCE] max-w-4xl w-full max-h-[85vh] flex flex-col">
            <div className="p-5 border-b border-[#E6DCCE] flex items-center justify-between">
              <div>
                <h4 className="font-serif text-2xl text-[#2C1E18]">StylesIndia Media Library</h4>
                <p className="text-xs text-[#6B584C]">
                  {mediaModalTarget === 'featured'
                    ? 'Select a cover image for your blog article.'
                    : mediaModalTarget === 'inline'
                    ? 'Select an image to insert directly into your article body.'
                    : 'Select an image to add to your gallery.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMediaModalTarget(null)}
                className="p-2 text-[#6B584C] hover:text-[#2C1E18]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-4">
              {mediaLibraryItems.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    if (!draft) return;
                    if (mediaModalTarget === 'featured') {
                      setDraft({
                        ...draft,
                        featuredImage: item.url,
                        featuredImageAlt: item.alt,
                      });
                    } else if (mediaModalTarget === 'gallery') {
                      setDraft({
                        ...draft,
                        galleryImages: [...draft.galleryImages, item.url],
                        galleryImageAlts: [...draft.galleryImageAlts, item.alt],
                      });
                    } else {
                      insertSnippet(`\n\n![${item.alt}](${item.url})\n\n`);
                    }
                    setMediaModalTarget(null);
                  }}
                  className="group text-left bg-white border border-[#E6DCCE] overflow-hidden hover:border-[#7A2331] transition-colors"
                >
                  <div className="aspect-[16/10] bg-[#F3ECE1] overflow-hidden">
                    <SmartImage src={item.url} alt={item.alt} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform" />
                  </div>
                  <div className="p-2.5">
                    <p className="text-[10px] uppercase tracking-[0.12em] text-[#B89352]">
                      {item.source}
                    </p>
                    <p className="text-xs font-medium text-[#2C1E18] truncate">{item.label}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal */}
      {previewOpen && draft && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-[#FAF7F2] border border-[#E6DCCE] max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#E6DCCE] flex items-center justify-between bg-[#FBF9F5]">
              <div>
                <p className="text-[10px] tracking-[0.2em] uppercase text-[#B89352]">
                  Live Article Preview
                </p>
                <p className="text-xs text-[#6B584C]">/blog/{draft.slug || 'preview'}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3 py-1.5 border border-[#E6DCCE] text-xs hover:border-[#7A2331]"
              >
                Close Preview
              </button>
            </div>
            <div className="p-6 sm:p-10 overflow-y-auto space-y-8">
              <div className="text-center space-y-3">
                <p className="text-xs tracking-[0.2em] uppercase text-[#7A2331]">{draft.category}</p>
                <h1 className="font-serif text-4xl text-[#2C1E18] leading-tight">{draft.title}</h1>
                <p className="text-sm text-[#6B584C] max-w-2xl mx-auto">{draft.excerpt}</p>
              </div>
              <div className="aspect-[16/9] bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden">
                <SmartImage
                  src={draft.featuredImage}
                  alt={draft.featuredImageAlt || draft.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <BlogArticleBody content={draft.content} />
              {draft.faqs.length > 0 && (
                <div className="pt-6 border-t border-[#E6DCCE] space-y-3">
                  <h2 className="font-serif text-2xl text-[#2C1E18]">Frequently Asked Questions</h2>
                  {draft.faqs.map((f, idx) => (
                    <div key={idx} className="bg-[#FBF9F5] border border-[#E6DCCE] p-4 space-y-1">
                      <p className="font-medium text-sm text-[#2C1E18]">{f.question}</p>
                      <p className="text-xs text-[#6B584C] leading-relaxed">{f.answer}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
