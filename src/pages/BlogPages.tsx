import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BLOG_CATEGORIES } from '../data/seedBlogs';
import { BlogPost, Product } from '../types/store';
import { SmartImage } from '../components/SmartImage';
import { BlogArticleBody } from '../utils/blogMarkdown';
import { formatINR } from '../utils/recommendations';

interface BlogHomePageProps {
  initialQuery?: string;
  initialCategory?: string;
  onNavigate: (path: string) => void;
}

interface BlogDetailPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

const POSTS_PER_BATCH = 6;

function formatBlogDate(iso?: string): string {
  if (!iso) return 'Recent';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getAbsoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stylesindia.store';
  return `${origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): HTMLMetaElement {
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
  return tag;
}

function upsertCanonical(href: string): HTMLLinkElement {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
  return link;
}

const BlogCard: React.FC<{ post: BlogPost; onNavigate: (path: string) => void }> = ({
  post,
  onNavigate,
}) => (
  <article
    className="group bg-[#FBF9F5] border border-[#E6DCCE] flex flex-col overflow-hidden hover:border-[#B89352] transition-colors cursor-pointer"
    onClick={() => onNavigate(`/blog/${encodeURIComponent(post.slug)}`)}
  >
    <div className="aspect-[16/10] bg-[#F3ECE1] overflow-hidden relative">
      <SmartImage
        src={post.featuredImage}
        alt={post.featuredImageAlt || post.title}
        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
      />
      <span className="absolute top-3 left-3 bg-[#FAF7F2]/95 border border-[#E6DCCE] px-2.5 py-1 text-[10px] tracking-[0.16em] uppercase text-[#7A2331] font-medium">
        {post.category}
      </span>
    </div>
    <div className="p-6 flex flex-col flex-1">
      <div className="flex items-center gap-3 text-[11px] text-[#6B584C] mb-3">
        <span className="inline-flex items-center gap-1">
          <Calendar className="w-3.5 h-3.5 text-[#B89352]" />
          {formatBlogDate(post.publishedAt)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-[#B89352]" />
          {post.readingTimeMinutes || 4} min read
        </span>
      </div>
      <h3 className="font-serif text-2xl font-medium text-[#2C1E18] leading-snug group-hover:text-[#7A2331] transition-colors mb-2.5">
        {post.title}
      </h3>
      <p className="text-sm text-[#6B584C] leading-relaxed line-clamp-3 mb-5 flex-1">
        {post.excerpt}
      </p>
      <div className="pt-4 border-t border-[#E6DCCE]/70 flex items-center justify-between text-xs">
        <span className="text-[#6B584C]">By {post.author || 'StylesIndia'}</span>
        <span className="inline-flex items-center gap-1.5 font-medium text-[#7A2331] group-hover:gap-2 transition-all">
          Read Story
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </div>
  </article>
);

export const BlogHomePage: React.FC<BlogHomePageProps> = ({
  initialQuery = '',
  initialCategory = '',
  onNavigate,
}) => {
  const { blogs, isAdmin } = useStore();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'All');
  const [visibleCount, setVisibleCount] = useState(POSTS_PER_BATCH);

  useEffect(() => {
    setSearchInput(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setSelectedCategory(initialCategory || 'All');
  }, [initialCategory]);

  useEffect(() => {
    setVisibleCount(POSTS_PER_BATCH);
  }, [searchInput, selectedCategory]);

  useEffect(() => {
    document.title = 'The StylesIndia Journal — Ethnic Fashion Trends, Styling Tips & Guides';
    upsertMetaTag(
      'name',
      'description',
      "Read expert Indian ethnic wear guides, women's unstitched embroidered suit trends, kids' Jodhpuri styling tips, and craft stories from StylesIndia."
    );
    upsertCanonical(getAbsoluteUrl('/#/blog'));
  }, []);

  const sortedBlogs = useMemo(() => {
    return [...blogs].sort((a, b) => {
      const ta = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const tb = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return tb - ta;
    });
  }, [blogs]);

  const featuredPost = useMemo(() => {
    return sortedBlogs.find((b) => b.isFeatured) || sortedBlogs[0] || null;
  }, [sortedBlogs]);

  const isFiltered = Boolean(searchInput.trim()) || selectedCategory !== 'All';

  const filteredPosts = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return sortedBlogs.filter((post) => {
      if (selectedCategory !== 'All' && post.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        post.title,
        post.excerpt,
        post.category,
        post.focusKeyword,
        ...(post.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sortedBlogs, searchInput, selectedCategory]);

  // On unfiltered view, keep featured post in the hero banner so it isn't duplicated below
  const gridPosts = useMemo(() => {
    if (isFiltered || !featuredPost) return filteredPosts;
    const withoutFeatured = filteredPosts.filter((p) => p.id !== featuredPost.id);
    return withoutFeatured.length > 0 ? withoutFeatured : filteredPosts;
  }, [filteredPosts, featuredPost, isFiltered]);

  const visiblePosts = gridPosts.slice(0, visibleCount);
  const hasMore = gridPosts.length > visibleCount;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      {/* Masthead */}
      <header className="border-b border-[#E6DCCE] pb-10 mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs tracking-[0.24em] uppercase text-[#B89352] mb-2">
            The StylesIndia Journal
          </p>
          <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-medium text-[#2C1E18] leading-[1.08] mb-3">
            Craft, Heritage &amp; Styling Stories
          </h1>
          <p className="text-sm sm:text-base text-[#6B584C] leading-relaxed">
            Seasonal ethnic fashion trends, heirloom unstitched suit guides, kids&apos; Jodhpuri
            styling notes, and textile care insights curated by the StylesIndia atelier.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#6B584C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search articles, fabrics, tips..."
              aria-label="Search blog articles"
              className="w-full bg-[#FBF9F5] border border-[#E6DCCE] pl-10 pr-4 py-2.5 text-sm text-[#2C1E18] placeholder:text-[#6B584C]/70 focus:outline-none focus:border-[#7A2331]"
            />
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin?tab=blog')}
              className="px-4 py-2.5 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-[#5F1924] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Blog Assistant</span>
            </button>
          )}
        </div>
      </header>

      {/* Featured Story (when not filtering) */}
      {!isFiltered && featuredPost && (
        <section className="mb-14">
          <div
            onClick={() => onNavigate(`/blog/${encodeURIComponent(featuredPost.slug)}`)}
            className="group grid grid-cols-1 lg:grid-cols-12 bg-[#FBF9F5] border border-[#E6DCCE] overflow-hidden cursor-pointer hover:border-[#B89352] transition-colors"
          >
            <div className="lg:col-span-7 aspect-[16/10] lg:aspect-auto bg-[#F3ECE1] overflow-hidden relative min-h-[280px]">
              <SmartImage
                src={featuredPost.featuredImage}
                alt={featuredPost.featuredImageAlt || featuredPost.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700"
              />
              <span className="absolute top-4 left-4 bg-[#2C1E18] text-[#FAF7F2] px-3 py-1 text-[10px] tracking-[0.2em] uppercase font-medium">
                Featured Story
              </span>
            </div>
            <div className="lg:col-span-5 p-8 sm:p-10 lg:p-12 flex flex-col justify-center">
              <p className="text-xs tracking-[0.2em] uppercase text-[#7A2331] font-medium mb-3">
                {featuredPost.category}
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#2C1E18] leading-tight group-hover:text-[#7A2331] transition-colors mb-4">
                {featuredPost.title}
              </h2>
              <p className="text-sm sm:text-[15px] text-[#6B584C] leading-relaxed mb-6">
                {featuredPost.excerpt}
              </p>
              <div className="flex items-center gap-4 text-xs text-[#6B584C] mb-8">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#B89352]" />
                  {formatBlogDate(featuredPost.publishedAt)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#B89352]" />
                  {featuredPost.readingTimeMinutes || 5} min read
                </span>
              </div>
              <div>
                <span className="inline-flex items-center gap-2 px-6 py-3 bg-[#7A2331] text-white text-xs font-medium tracking-wide group-hover:bg-[#5F1924] transition-colors">
                  <span>Read Full Article</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Category Filters */}
      <nav aria-label="Blog categories" className="mb-8 pb-4 border-b border-[#E6DCCE]">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...BLOG_CATEGORIES].map((cat) => {
            const active = selectedCategory.toLowerCase() === cat.toLowerCase();
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 text-xs font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? 'bg-[#2C1E18] text-[#FAF7F2] border-[#2C1E18]'
                    : 'bg-[#FBF9F5] text-[#6B584C] border-[#E6DCCE] hover:border-[#7A2331] hover:text-[#2C1E18]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Heading & Count */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="font-serif text-2xl sm:text-3xl text-[#2C1E18]">
          {selectedCategory === 'All'
            ? searchInput.trim()
              ? `Search Results for “${searchInput.trim()}”`
              : 'Latest Articles'
            : selectedCategory}
        </h2>
        <span className="text-xs text-[#6B584C] tabular-nums">
          {filteredPosts.length} {filteredPosts.length === 1 ? 'story' : 'stories'}
        </span>
      </div>

      {/* Blog Grid */}
      {visiblePosts.length === 0 ? (
        <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-12 text-center space-y-4">
          <BookOpen className="w-8 h-8 text-[#B89352] mx-auto" />
          <h3 className="font-serif text-2xl text-[#2C1E18]">No matching stories found</h3>
          <p className="text-sm text-[#6B584C] max-w-md mx-auto">
            Try clearing your search or exploring another category from the StylesIndia Journal.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setSelectedCategory('All');
            }}
            className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924]"
          >
            View All Articles
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {visiblePosts.map((post) => (
              <BlogCard key={post.id} post={post} onNavigate={onNavigate} />
            ))}
          </div>

          {hasMore && (
            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + POSTS_PER_BATCH)}
                className="px-8 py-3 border border-[#7A2331] text-[#7A2331] text-xs font-medium tracking-wider uppercase hover:bg-[#7A2331] hover:text-white transition-colors"
              >
                Load More Articles ({gridPosts.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export const BlogDetailPage: React.FC<BlogDetailPageProps> = ({ slug, onNavigate }) => {
  const { blogs, allBlogs, isAdmin, products, addToCart, notify } = useStore();
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [copiedLink, setCopiedLink] = useState(false);

  const post = useMemo(() => {
    const decoded = decodeURIComponent(slug).toLowerCase();
    const publishedMatch = blogs.find((b) => b.slug.toLowerCase() === decoded);
    if (publishedMatch) return publishedMatch;
    if (isAdmin) {
      return allBlogs.find((b) => b.slug.toLowerCase() === decoded) || null;
    }
    return null;
  }, [blogs, allBlogs, isAdmin, slug]);

  // Dynamic On-Page SEO + Structured Data (Article, FAQPage, BreadcrumbList)
  useEffect(() => {
    if (!post) return;

    const canonicalUrl = getAbsoluteUrl(`/#/blog/${post.slug}`);
    const imageUrl = getAbsoluteUrl(post.featuredImage);
    const metaTitle = post.seoTitle || `${post.title} | StylesIndia`;
    const metaDesc = post.seoDescription || post.excerpt;

    document.title = metaTitle;
    upsertMetaTag('name', 'description', metaDesc);
    upsertMetaTag('property', 'og:type', 'article');
    upsertMetaTag('property', 'og:title', metaTitle);
    upsertMetaTag('property', 'og:description', metaDesc);
    upsertMetaTag('property', 'og:image', imageUrl);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', metaTitle);
    upsertMetaTag('name', 'twitter:description', metaDesc);
    upsertMetaTag('name', 'twitter:image', imageUrl);
    upsertCanonical(canonicalUrl);

    const graph: Record<string, unknown>[] = [
      {
        '@type': 'Article',
        headline: post.title,
        description: metaDesc,
        image: [imageUrl],
        author: {
          '@type': 'Organization',
          name: post.author || 'StylesIndia',
        },
        publisher: {
          '@type': 'Organization',
          name: 'StylesIndia',
          url: getAbsoluteUrl('/'),
        },
        datePublished: post.publishedAt || new Date().toISOString(),
        dateModified: post.publishedAt || new Date().toISOString(),
        mainEntityOfPage: canonicalUrl,
        keywords: [post.focusKeyword, ...(post.secondaryKeywords || []), ...(post.tags || [])]
          .filter(Boolean)
          .join(', '),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: getAbsoluteUrl('/'),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Journal',
            item: getAbsoluteUrl('/#/blog'),
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: post.title,
            item: canonicalUrl,
          },
        ],
      },
    ];

    if (post.faqs && post.faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: post.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      });
    }

    const scriptId = 'stylesindia-blog-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    });

    return () => {
      const existing = document.getElementById(scriptId);
      if (existing) existing.remove();
    };
  }, [post]);

  const relatedProducts = useMemo<Product[]>(() => {
    if (!post || products.length === 0) return [];
    const byId = (post.relatedProductIds || [])
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));

    if (byId.length >= 2) return byId.slice(0, 4);

    const query = `${post.title} ${post.category} ${post.focusKeyword}`.toLowerCase();
    const isKidsPost = query.includes('kid') || query.includes('jodhpuri') || query.includes('boy');
    const fallbacks = products.filter((p) => {
      if (byId.some((x) => x.id === p.id)) return false;
      const catText = `${p.categoryName} ${p.title}`.toLowerCase();
      return isKidsPost ? catText.includes('kid') || catText.includes('jodhpuri') : !catText.includes('kid');
    });

    return [...byId, ...fallbacks, ...products.filter((p) => !byId.some((x) => x.id === p.id))]
      .filter((p, idx, arr) => arr.findIndex((a) => a.id === p.id) === idx)
      .slice(0, 3);
  }, [post, products]);

  const relatedBlogs = useMemo(() => {
    if (!post) return [];
    const pool = blogs.filter((b) => b.id !== post.id);
    const sameCat = pool.filter((b) => b.category.toLowerCase() === post.category.toLowerCase());
    const others = pool.filter((b) => b.category.toLowerCase() !== post.category.toLowerCase());
    return [...sameCat, ...others].slice(0, 3);
  }, [blogs, post]);

  const shareUrl = post ? getAbsoluteUrl(`/#/blog/${post.slug}`) : '';

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      notify('Article link copied to clipboard.', 'success');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      notify('Could not copy link automatically.', 'error');
    }
  };

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-24 text-center space-y-5">
        <BookOpen className="w-10 h-10 text-[#B89352] mx-auto" />
        <h1 className="font-serif text-4xl text-[#2C1E18]">Article Not Found</h1>
        <p className="text-sm text-[#6B584C]">
          This story may have been moved or is still being prepared in draft mode.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/blog')}
          className="px-6 py-3 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-2 hover:bg-[#5F1924]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to StylesIndia Journal</span>
        </button>
      </div>
    );
  }

  return (
    <article className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      {/* Breadcrumbs & Admin Quick Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <nav aria-label="Breadcrumb" className="text-xs text-[#6B584C] flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onNavigate('/')} className="hover:text-[#7A2331]">
            Home
          </button>
          <span aria-hidden="true">/</span>
          <button type="button" onClick={() => onNavigate('/blog')} className="hover:text-[#7A2331]">
            Journal
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate(`/blog?category=${encodeURIComponent(post.category)}`)}
            className="hover:text-[#7A2331]"
          >
            {post.category}
          </button>
        </nav>

        <div className="flex items-center gap-2">
          {post.status === 'draft' && (
            <span className="px-2.5 py-1 bg-[#B89352]/20 border border-[#B89352] text-[10px] tracking-[0.16em] uppercase font-medium text-[#2C1E18]">
              Draft Preview
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onNavigate(`/admin?tab=blog&edit=${encodeURIComponent(post.id)}`)}
              className="px-3.5 py-2 border border-[#7A2331] text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit in AI Blog Assistant</span>
            </button>
          )}
        </div>
      </div>

      {/* Article Header */}
      <header className="max-w-4xl mx-auto text-center mb-10">
        <p className="text-xs tracking-[0.22em] uppercase text-[#7A2331] font-medium mb-3">
          {post.category}
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-medium text-[#2C1E18] leading-[1.1] mb-5">
          {post.title}
        </h1>
        <p className="text-base sm:text-lg text-[#6B584C] leading-relaxed max-w-3xl mx-auto mb-6">
          {post.excerpt}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#6B584C]">
          <span className="inline-flex items-center gap-1.5 text-[#2C1E18] font-medium">
            <User className="w-3.5 h-3.5 text-[#B89352]" />
            {post.author || 'StylesIndia'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#B89352]" />
            {formatBlogDate(post.publishedAt)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#B89352]" />
            {post.readingTimeMinutes || 5} min read
          </span>
        </div>
      </header>

      {/* Large Featured Image */}
      <figure className="mb-12 bg-[#FBF9F5] border border-[#E6DCCE] overflow-hidden">
        <div className="aspect-[16/9] max-h-[620px] bg-[#F3ECE1] overflow-hidden">
          <SmartImage
            src={post.featuredImage}
            alt={post.featuredImageAlt || post.title}
            className="w-full h-full object-cover"
          />
        </div>
        {post.featuredImageAlt && (
          <figcaption className="px-5 py-3 text-xs text-[#6B584C] italic border-t border-[#E6DCCE]/70">
            {post.featuredImageAlt}
          </figcaption>
        )}
      </figure>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-8 space-y-12">
          <BlogArticleBody content={post.content} />

          {/* Tags & Social Share */}
          <div className="pt-8 border-t border-[#E6DCCE] space-y-6">
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase tracking-[0.16em] text-[#6B584C] mr-1">
                  Topics:
                </span>
                {post.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onNavigate(`/blog?q=${encodeURIComponent(tag)}`)}
                    className="px-3 py-1 bg-[#F3ECE1] text-[#2C1E18] text-xs hover:bg-[#7A2331] hover:text-white transition-colors"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FBF9F5] border border-[#E6DCCE] p-4">
              <div className="flex items-center gap-2 text-xs font-medium text-[#2C1E18]">
                <Share2 className="w-4 h-4 text-[#7A2331]" />
                <span>Share this story</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${post.title} — ${shareUrl}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331] transition-colors"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331] transition-colors"
                >
                  Facebook
                </a>
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] hover:border-[#7A2331] transition-colors"
                >
                  X
                </a>
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="px-3 py-1.5 bg-[#2C1E18] text-[#FAF7F2] text-xs inline-flex items-center gap-1.5 hover:bg-[#7A2331] transition-colors"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Frequently Asked Questions */}
          {post.faqs && post.faqs.length > 0 && (
            <section className="pt-4">
              <p className="text-xs tracking-[0.2em] uppercase text-[#B89352] mb-1">Quick Answers</p>
              <h2 className="font-serif text-3xl text-[#2C1E18] mb-5">
                Frequently Asked Questions
              </h2>
              <div className="border-t border-[#E6DCCE] divide-y divide-[#E6DCCE]">
                {post.faqs.map((faq, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={idx} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-4 text-left"
                      >
                        <span className="font-serif text-xl text-[#2C1E18]">{faq.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#7A2331] shrink-0 transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-3 text-sm text-[#6B584C] leading-relaxed pr-6">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Sticky Sidebar: Shop the Story */}
        <aside className="lg:col-span-4 lg:sticky lg:top-28 space-y-6">
          <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 space-y-5">
            <div>
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#B89352] mb-1">
                Shop the Story
              </p>
              <h2 className="font-serif text-2xl text-[#2C1E18]">Recommended Pieces</h2>
            </div>

            {relatedProducts.length === 0 ? (
              <p className="text-xs text-[#6B584C]">
                Explore our full collection of unstitched embroidered suits and Kids&apos; Jodhpuri
                sets.
              </p>
            ) : (
              <div className="space-y-4">
                {relatedProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex gap-3.5 pb-4 border-b border-[#E6DCCE]/70 last:border-0 last:pb-0"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(`/product/${encodeURIComponent(product.slug)}`)}
                      className="w-20 h-24 bg-[#F3ECE1] border border-[#E6DCCE] shrink-0 overflow-hidden"
                    >
                      <SmartImage
                        src={product.images?.[0] || '/assets/blog/blog_embroidery_craft.jpg'}
                        alt={product.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.12em] text-[#6B584C]">
                          {product.categoryName}
                        </p>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/product/${encodeURIComponent(product.slug)}`)}
                          className="font-serif text-base leading-snug text-[#2C1E18] hover:text-[#7A2331] text-left line-clamp-2"
                        >
                          {product.title}
                        </button>
                        <p className="text-xs font-medium text-[#7A2331] mt-1 tabular-nums">
                          {formatINR(product.sellingPrice)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/product/${encodeURIComponent(product.slug)}`)}
                          className="text-[11px] font-medium text-[#2C1E18] underline hover:text-[#7A2331]"
                        >
                          View Piece
                        </button>
                        <span className="text-[#E6DCCE]">|</span>
                        <button
                          type="button"
                          onClick={() =>
                            void addToCart(
                              product,
                              product.colors?.[0] || 'Default',
                              product.categoryName.toLowerCase().includes('kid') ? 'Age 6-7' : 'Unstitched Set (3-Piece)',
                              1
                            )
                          }
                          className="text-[11px] font-medium text-[#7A2331] inline-flex items-center gap-1 hover:text-[#5F1924]"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onNavigate(
                  post.category.toLowerCase().includes('kid') ? '/kids' : '/women'
                )
              }
              className="w-full py-3 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase hover:bg-[#5F1924] transition-colors inline-flex items-center justify-center gap-2"
            >
              <span>
                Explore {post.category.toLowerCase().includes('kid') ? "Kids' Suits" : "Women's Suits"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-[#2C1E18] text-[#FAF7F2] p-6 space-y-3">
            <p className="text-[10px] tracking-[0.22em] uppercase text-[#B89352]">
              Personal Styling
            </p>
            <h3 className="font-serif text-2xl leading-snug">
              Find Your Signature Heritage Silhouette
            </h3>
            <p className="text-xs text-[#E6DCCE]/80 leading-relaxed">
              Take our short Style Quiz to receive tailored suit recommendations matched to your
              occasion, palette, and fit preferences.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/style-profile')}
              className="mt-2 w-full py-2.5 border border-[#B89352] text-[#FAF7F2] text-xs font-medium hover:bg-[#B89352] hover:text-[#2C1E18] transition-colors"
            >
              Take the Style Quiz
            </button>
          </div>
        </aside>
      </div>

      {/* Related Stories */}
      {relatedBlogs.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#E6DCCE]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase text-[#B89352] mb-1">
                Continue Reading
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#2C1E18]">Related Stories</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/blog')}
              className="text-xs font-medium text-[#7A2331] inline-flex items-center gap-1.5 hover:gap-2 transition-all"
            >
              <span>All Journal Articles</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {relatedBlogs.map((rel) => (
              <BlogCard key={rel.id} post={rel} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
