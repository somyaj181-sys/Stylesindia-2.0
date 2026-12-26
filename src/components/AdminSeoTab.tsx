import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Wand2,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiUrl } from '../lib/api';
import { SeoAuditItem, SeoConfig, SeoPageOverride } from '../types/store';
import {
  buildAutoOverridesFromAudit,
  resolveRouteSeo,
  runSeoAudit,
} from '../utils/seoEngine';

interface AdminSeoTabProps {
  onNavigate: (path: string) => void;
}

type AuditFilter = 'all' | 'issues' | 'page' | 'product' | 'blog';

const TOGGLE_FIELDS: {
  key: keyof Pick<
    SeoConfig,
    | 'autoMetaEnabled'
    | 'autoSchemaEnabled'
    | 'autoAltTextEnabled'
    | 'autoCanonicalEnabled'
    | 'autoRobotsEnabled'
    | 'autoSitemapIncludeProducts'
  >;
  label: string;
  desc: string;
}[] = [
  {
    key: 'autoMetaEnabled',
    label: 'Auto Meta Titles & Descriptions',
    desc: 'Automatically adjusts titles (30–60 chars) and descriptions (120–160 chars) for every page and product.',
  },
  {
    key: 'autoSchemaEnabled',
    label: 'Auto Structured Data (JSON-LD)',
    desc: 'Injects ClothingStore, Product, Offer, AggregateRating, CollectionPage, FAQPage & BreadcrumbList schema.',
  },
  {
    key: 'autoAltTextEnabled',
    label: 'Auto Image Alt-Text Healing',
    desc: 'Automatically replaces missing or generic image alt attributes with descriptive product & brand text.',
  },
  {
    key: 'autoCanonicalEnabled',
    label: 'Auto Canonical & OpenGraph URLs',
    desc: 'Keeps canonical links, og:url, and Twitter/WhatsApp share cards synced across all storefront routes.',
  },
  {
    key: 'autoRobotsEnabled',
    label: 'Auto NoIndex Private Routes',
    desc: 'Protects /admin, /cart, /checkout, /account, and /orders from search engine indexing.',
  },
  {
    key: 'autoSitemapIncludeProducts',
    label: 'Auto Sitemap Sync (Products & Categories)',
    desc: 'Automatically includes live Firestore products, categories, and published blogs in /sitemap.xml.',
  },
];

export const AdminSeoTab: React.FC<AdminSeoTabProps> = ({ onNavigate }) => {
  const {
    products,
    categories,
    reviews,
    blogs,
    pageContent,
    siteSettings,
    seoConfig,
    adminSaveSeoConfig,
    adminResetSeoConfig,
    notify,
  } = useStore();

  const [draft, setDraft] = useState<SeoConfig>(seoConfig);
  const [keywordsText, setKeywordsText] = useState(seoConfig.baseKeywords.join(', '));
  const [robotsText, setRobotsText] = useState(seoConfig.robotsDisallowPaths.join('\n'));
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<AuditFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedKey, setSelectedKey] = useState<string>('route:/');
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [showSchemaPreview, setShowSchemaPreview] = useState(false);

  useEffect(() => {
    setDraft(seoConfig);
    setKeywordsText(seoConfig.baseKeywords.join(', '));
    setRobotsText(seoConfig.robotsDisallowPaths.join('\n'));
  }, [seoConfig]);

  const audit = useMemo(
    () =>
      runSeoAudit({
        products,
        categories,
        reviews,
        blogs,
        pageContent,
        siteSettings,
        seoConfig: draft,
      }),
    [products, categories, reviews, blogs, pageContent, siteSettings, draft]
  );

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return audit.items.filter((item) => {
      if (filter === 'issues' && item.score >= 95) return false;
      if ((filter === 'page' || filter === 'product' || filter === 'blog') && item.kind !== filter) {
        return false;
      }
      if (q) {
        const hay = `${item.label} ${item.path} ${item.resolvedTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [audit.items, filter, searchTerm]);

  const selectedItem =
    audit.items.find((it) => it.key === selectedKey) || audit.items[0] || null;

  const selectedOverride = selectedItem
    ? draft.pageOverrides.find((o) => o.key === selectedItem.key) || null
    : null;

  const selectedJsonLd = useMemo(() => {
    if (!selectedItem || selectedItem.kind === 'blog') return null;
    const resolved = resolveRouteSeo({
      path: selectedItem.path,
      products,
      categories,
      reviews,
      pageContent,
      siteSettings,
      seoConfig: draft,
    });
    return resolved.jsonLd;
  }, [selectedItem, products, categories, reviews, pageContent, siteSettings, draft]);

  const updateOverride = (key: string, patch: Partial<SeoPageOverride>) => {
    setDraft((prev) => {
      const existing = prev.pageOverrides.find((o) => o.key === key);
      const nextList = existing
        ? prev.pageOverrides.map((o) => (o.key === key ? { ...o, ...patch } : o))
        : [
            ...prev.pageOverrides,
            {
              key,
              title: patch.title || '',
              description: patch.description || '',
              keywords: patch.keywords || [],
              noIndex: Boolean(patch.noIndex),
            },
          ].slice(0, 40);
      return { ...prev, pageOverrides: nextList };
    });
  };

  const removeOverride = (key: string) => {
    setDraft((prev) => ({
      ...prev,
      pageOverrides: prev.pageOverrides.filter((o) => o.key !== key),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const baseKeywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 20);
      const robotsDisallowPaths = robotsText
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 20);
      await adminSaveSeoConfig({
        ...draft,
        baseKeywords,
        robotsDisallowPaths,
        lastAuditScore: audit.overallScore,
        lastOptimizedAt: new Date().toISOString(),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAutoOptimizeAll = async () => {
    setSaving(true);
    try {
      const baseKeywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 20);
      const robotsDisallowPaths = robotsText
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean)
        .slice(0, 20);
      const nextOverrides = buildAutoOverridesFromAudit(
        audit.items,
        draft.pageOverrides,
        draft
      );
      const updated: SeoConfig = {
        ...draft,
        autoMetaEnabled: true,
        autoSchemaEnabled: true,
        autoAltTextEnabled: true,
        autoCanonicalEnabled: true,
        autoRobotsEnabled: true,
        autoSitemapIncludeProducts: true,
        baseKeywords,
        robotsDisallowPaths,
        pageOverrides: nextOverrides,
        lastAuditScore: audit.overallScore,
        lastOptimizedAt: new Date().toISOString(),
      };
      setDraft(updated);
      await adminSaveSeoConfig(updated);
      notify(
        `Auto-optimized ${nextOverrides.length} pages and products using live SEO rules.`,
        'success'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAiOptimizeItem = async (item: SeoAuditItem) => {
    if (item.kind === 'blog') {
      onNavigate(`/admin?tab=blog`);
      return;
    }
    setAiLoadingKey(item.key);
    try {
      const resp = await fetch(apiUrl('/api/seo/optimize'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: item.sourceTitle,
          description: item.sourceDescription,
          kind: item.kind,
          category: item.sourceCategory,
          fabric: item.sourceFabric,
          price: item.sourcePrice,
          currentKeywords: item.resolvedKeywords,
        }),
      });
      const data = (await resp.json()) as {
        seoTitle?: string;
        seoDescription?: string;
        keywords?: string[];
        error?: string;
      };
      if (!resp.ok) {
        notify(data.error || 'Could not run AI SEO optimizer.', 'error');
        return;
      }
      updateOverride(item.key, {
        title: data.seoTitle || item.resolvedTitle,
        description: data.seoDescription || item.resolvedDescription,
        keywords: Array.isArray(data.keywords) ? data.keywords : item.resolvedKeywords,
      });
      setSelectedKey(item.key);
      notify(`AI optimized SEO metadata for "${item.label}". Click Save to publish.`, 'success');
    } catch {
      notify('Network error while contacting AI SEO Optimizer.', 'error');
    } finally {
      setAiLoadingKey(null);
    }
  };

  const scoreTone =
    audit.overallScore >= 85
      ? 'text-emerald-700'
      : audit.overallScore >= 65
        ? 'text-amber-700'
        : 'text-[#7A2331]';

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B89352] font-medium">
              Automated Search Engine Optimization
            </p>
            <h2 className="font-serif text-3xl text-[#2C1E18] mt-1">
              Auto SEO Control Center
            </h2>
            <p className="text-xs text-[#6B584C] mt-1.5 max-w-2xl">
              Automatically adapts meta titles, descriptions, OpenGraph cards, canonical links,
              image alt text, JSON-LD structured data, <code className="text-[11px]">robots.txt</code>,
              and <code className="text-[11px]">sitemap.xml</code> whenever you add or edit products,
              categories, pages, or blogs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] inline-flex items-center gap-1.5 hover:border-[#B89352]"
            >
              <Globe className="w-3.5 h-3.5 text-[#B89352]" />
              <span>sitemap.xml</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
            <a
              href="/robots.txt"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 border border-[#E6DCCE] bg-white text-xs text-[#2C1E18] inline-flex items-center gap-1.5 hover:border-[#B89352]"
            >
              <Search className="w-3.5 h-3.5 text-[#B89352]" />
              <span>robots.txt</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
            <button
              type="button"
              onClick={() => void handleAutoOptimizeAll()}
              disabled={saving}
              className="px-4 py-2 border border-[#7A2331] text-[#7A2331] bg-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white transition-colors disabled:opacity-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Auto-Optimize All</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="px-5 py-2 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924] transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Live SEO</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-6 border-t border-[#E6DCCE]">
          <div className="bg-white border border-[#E6DCCE] p-4">
            <p className="text-[10px] tracking-[0.16em] uppercase text-[#6B584C]">
              Live SEO Score
            </p>
            <p className={`font-serif text-4xl mt-1 tabular-nums ${scoreTone}`}>
              {audit.overallScore}
              <span className="text-base text-[#6B584C]">/100</span>
            </p>
          </div>
          <div className="bg-white border border-[#E6DCCE] p-4">
            <p className="text-[10px] tracking-[0.16em] uppercase text-[#6B584C]">
              URLs Audited
            </p>
            <p className="font-serif text-4xl text-[#2C1E18] mt-1 tabular-nums">
              {audit.items.length}
            </p>
            <p className="text-[11px] text-[#6B584C] mt-0.5">
              {products.length} products · {blogs.filter((b) => b.status === 'published').length} blogs
            </p>
          </div>
          <div className="bg-white border border-[#E6DCCE] p-4">
            <p className="text-[10px] tracking-[0.16em] uppercase text-[#6B584C]">
              Auto Rules Active
            </p>
            <p className="font-serif text-4xl text-[#2C1E18] mt-1 tabular-nums">
              {TOGGLE_FIELDS.filter((f) => draft[f.key]).length}/6
            </p>
            <p className="text-[11px] text-[#6B584C] mt-0.5">
              {draft.pageOverrides.length} custom overrides
            </p>
          </div>
          <div className="bg-white border border-[#E6DCCE] p-4">
            <p className="text-[10px] tracking-[0.16em] uppercase text-[#6B584C]">
              Issues Detected
            </p>
            <p className="font-serif text-4xl text-[#2C1E18] mt-1 tabular-nums">
              {audit.totalErrors + audit.totalWarnings}
            </p>
            <p className="text-[11px] text-[#6B584C] mt-0.5">
              {audit.totalErrors} errors · {audit.totalWarnings} warnings
            </p>
          </div>
        </div>
      </div>

      {/* Automation Switches */}
      <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8">
        <h3 className="font-serif text-2xl text-[#2C1E18] mb-4">Automation Engine Rules</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {TOGGLE_FIELDS.map((field) => {
            const enabled = draft[field.key];
            return (
              <label
                key={field.key}
                className={`flex items-start justify-between gap-4 p-4 border cursor-pointer transition-colors ${
                  enabled
                    ? 'bg-white border-[#B89352]'
                    : 'bg-[#FAF7F2] border-[#E6DCCE]'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#2C1E18]">{field.label}</p>
                  <p className="text-[11px] text-[#6B584C] mt-1 leading-relaxed">{field.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setDraft({ ...draft, [field.key]: e.target.checked })}
                  className="mt-1 accent-[#7A2331] w-4 h-4 shrink-0"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Global Templates, Keywords, Robots & Verification */}
      <div className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DCCE] pb-3">
          <h3 className="font-serif text-2xl text-[#2C1E18]">
            Global Templates, Indexing &amp; Search Console
          </h3>
          <button
            type="button"
            onClick={() => void adminResetSeoConfig()}
            className="text-xs text-[#6B584C] hover:text-[#7A2331] inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#2C1E18]">Site / Brand Name</span>
            <input
              type="text"
              value={draft.siteName}
              onChange={(e) => setDraft({ ...draft, siteName: e.target.value.slice(0, 80) })}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#2C1E18]">
              Auto Title Template <span className="text-[#6B584C] font-normal">(uses {'{title}'} &amp; {'{siteName}'})</span>
            </span>
            <input
              type="text"
              value={draft.titleTemplate}
              onChange={(e) => setDraft({ ...draft, titleTemplate: e.target.value.slice(0, 120) })}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5 md:col-span-2">
            <span className="flex items-center justify-between text-xs font-medium text-[#2C1E18]">
              <span>Default Home / Fallback Meta Title</span>
              <span className="text-[11px] font-normal text-[#6B584C] tabular-nums">
                {draft.defaultTitle.length}/60 optimal
              </span>
            </span>
            <input
              type="text"
              value={draft.defaultTitle}
              onChange={(e) => setDraft({ ...draft, defaultTitle: e.target.value.slice(0, 120) })}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5 md:col-span-2">
            <span className="flex items-center justify-between text-xs font-medium text-[#2C1E18]">
              <span>Default Meta Description</span>
              <span className="text-[11px] font-normal text-[#6B584C] tabular-nums">
                {draft.defaultDescription.length}/160 optimal
              </span>
            </span>
            <textarea
              rows={2}
              value={draft.defaultDescription}
              onChange={(e) =>
                setDraft({ ...draft, defaultDescription: e.target.value.slice(0, 300) })
              }
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#2C1E18]">
              Base Keywords <span className="text-[#6B584C] font-normal">(comma separated)</span>
            </span>
            <textarea
              rows={3}
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#2C1E18]">
              robots.txt Disallow Paths <span className="text-[#6B584C] font-normal">(one per line)</span>
            </span>
            <textarea
              rows={3}
              value={robotsText}
              onChange={(e) => setRobotsText(e.target.value)}
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#2C1E18]">
              Google Search Console Verification Code
            </span>
            <input
              type="text"
              placeholder="Paste content value of google-site-verification"
              value={draft.googleVerificationCode}
              onChange={(e) =>
                setDraft({ ...draft, googleVerificationCode: e.target.value.slice(0, 120) })
              }
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#2C1E18]">
              Bing Webmaster Verification Code
            </span>
            <input
              type="text"
              placeholder="Paste content value of msvalidate.01"
              value={draft.bingVerificationCode}
              onChange={(e) =>
                setDraft({ ...draft, bingVerificationCode: e.target.value.slice(0, 120) })
              }
              className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
            />
          </label>
        </div>
      </div>

      {/* Live Audit + Google Snippet Preview + AI Per-Item Optimizer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-[#FBF9F5] border border-[#E6DCCE] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-serif text-2xl text-[#2C1E18]">Live Page &amp; Product Audit</h3>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B584C] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter pages or products..."
                className="bg-white border border-[#E6DCCE] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#7A2331]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {(
              [
                ['all', 'All'],
                ['issues', 'Needs Attention'],
                ['page', 'Pages'],
                ['product', 'Products'],
                ['blog', 'Blogs'],
              ] as [AuditFilter, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={`px-3 py-1 text-[11px] border transition-colors ${
                  filter === val
                    ? 'bg-[#2C1E18] text-[#FAF7F2] border-[#2C1E18]'
                    : 'bg-white text-[#6B584C] border-[#E6DCCE] hover:border-[#B89352]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[520px] overflow-y-auto divide-y divide-[#E6DCCE] border border-[#E6DCCE] bg-white">
            {filteredItems.length === 0 ? (
              <p className="p-6 text-xs text-[#6B584C] text-center">
                No matching URLs found.
              </p>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedItem?.key === item.key;
                const badgeColor =
                  item.score >= 85
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : item.score >= 65
                      ? 'text-amber-700 bg-amber-50 border-amber-200'
                      : 'text-[#7A2331] bg-[#7A2331]/5 border-[#7A2331]/20';
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedKey(item.key)}
                    className={`w-full text-left p-3.5 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#F3ECE1]/80' : 'hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] tracking-[0.14em] uppercase text-[#B89352] font-medium">
                          {item.kind}
                        </span>
                        {item.hasOverride && (
                          <span className="text-[10px] text-[#7A2331] font-medium">
                            · Custom
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-[#2C1E18] truncate mt-0.5">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-[#6B584C] truncate">{item.path}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-medium border tabular-nums shrink-0 ${badgeColor}`}
                    >
                      {item.score}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Inspector + Google Preview + AI Optimize */}
        <div className="xl:col-span-5 bg-[#FBF9F5] border border-[#E6DCCE] p-5 sm:p-6 space-y-5">
          {selectedItem ? (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-[#E6DCCE] pb-3">
                <div className="min-w-0">
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#B89352]">
                    {selectedItem.kind} Preview &amp; Adjust
                  </p>
                  <h4 className="font-serif text-xl text-[#2C1E18] truncate">
                    {selectedItem.label}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => void handleAiOptimizeItem(selectedItem)}
                  disabled={aiLoadingKey === selectedItem.key}
                  className="px-3 py-1.5 bg-[#2C1E18] text-[#FAF7F2] text-[11px] inline-flex items-center gap-1.5 hover:bg-[#7A2331] transition-colors shrink-0 disabled:opacity-50"
                >
                  {aiLoadingKey === selectedItem.key ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[#B89352]" />
                  )}
                  <span>{selectedItem.kind === 'blog' ? 'Open Blog SEO' : 'AI Optimize'}</span>
                </button>
              </div>

              {/* Google Snippet Preview */}
              <div className="bg-white border border-[#E6DCCE] p-4 space-y-1">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#6B584C] mb-1.5">
                  Google Search Snippet Preview
                </p>
                <p className="text-[11px] text-[#202124] truncate">
                  {typeof window !== 'undefined' ? window.location.origin : 'https://stylesindia.in'}
                  {selectedItem.path === '/' ? '/' : `/#${selectedItem.path}`}
                </p>
                <p className="text-[15px] leading-snug text-[#1a0dab] font-medium">
                  {selectedItem.resolvedTitle}
                </p>
                <p className="text-[12px] text-[#4d5156] leading-relaxed">
                  {selectedItem.resolvedDescription}
                </p>
              </div>

              {/* Override Editor for Pages & Products */}
              {selectedItem.kind !== 'blog' && (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] font-medium text-[#2C1E18]">
                      <span>SEO Title</span>
                      <span className="text-[#6B584C] tabular-nums">
                        {(selectedOverride?.title ?? selectedItem.resolvedTitle).length}/60
                      </span>
                    </span>
                    <input
                      type="text"
                      value={selectedOverride?.title ?? selectedItem.resolvedTitle}
                      onChange={(e) =>
                        updateOverride(selectedItem.key, {
                          title: e.target.value.slice(0, 120),
                          description:
                            selectedOverride?.description ?? selectedItem.resolvedDescription,
                          keywords: selectedOverride?.keywords ?? selectedItem.resolvedKeywords,
                        })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-[11px] font-medium text-[#2C1E18]">
                      <span>Meta Description</span>
                      <span className="text-[#6B584C] tabular-nums">
                        {(selectedOverride?.description ?? selectedItem.resolvedDescription).length}/160
                      </span>
                    </span>
                    <textarea
                      rows={3}
                      value={selectedOverride?.description ?? selectedItem.resolvedDescription}
                      onChange={(e) =>
                        updateOverride(selectedItem.key, {
                          title: selectedOverride?.title ?? selectedItem.resolvedTitle,
                          description: e.target.value.slice(0, 300),
                          keywords: selectedOverride?.keywords ?? selectedItem.resolvedKeywords,
                        })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-[#2C1E18]">
                      Keywords (comma separated)
                    </span>
                    <input
                      type="text"
                      value={(selectedOverride?.keywords ?? selectedItem.resolvedKeywords).join(', ')}
                      onChange={(e) =>
                        updateOverride(selectedItem.key, {
                          title: selectedOverride?.title ?? selectedItem.resolvedTitle,
                          description:
                            selectedOverride?.description ?? selectedItem.resolvedDescription,
                          keywords: e.target.value
                            .split(',')
                            .map((k) => k.trim())
                            .filter(Boolean)
                            .slice(0, 12),
                        })
                      }
                      className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs focus:outline-none focus:border-[#7A2331]"
                    />
                  </label>
                  <div className="flex items-center justify-between text-[11px]">
                    <label className="inline-flex items-center gap-2 text-[#6B584C]">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedOverride?.noIndex)}
                        onChange={(e) =>
                          updateOverride(selectedItem.key, {
                            title: selectedOverride?.title ?? selectedItem.resolvedTitle,
                            description:
                              selectedOverride?.description ?? selectedItem.resolvedDescription,
                            keywords: selectedOverride?.keywords ?? selectedItem.resolvedKeywords,
                            noIndex: e.target.checked,
                          })
                        }
                        className="accent-[#7A2331]"
                      />
                      <span>Hide from search engines (noindex)</span>
                    </label>
                    {selectedOverride && (
                      <button
                        type="button"
                        onClick={() => removeOverride(selectedItem.key)}
                        className="text-[#7A2331] hover:underline"
                      >
                        Revert to Auto
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Audit Checklist */}
              <div className="space-y-1.5 border-t border-[#E6DCCE] pt-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#6B584C] mb-1">
                  SEO Checks ({selectedItem.score}/100)
                </p>
                {selectedItem.issues.map((iss, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-[11px] text-[#2C1E18]">
                    {iss.severity === 'pass' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    ) : iss.severity === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-[#7A2331] shrink-0 mt-0.5" />
                    )}
                    <span>{iss.message}</span>
                  </div>
                ))}
              </div>

              {/* Structured Data JSON-LD toggle */}
              {selectedJsonLd && (
                <div className="border-t border-[#E6DCCE] pt-3">
                  <button
                    type="button"
                    onClick={() => setShowSchemaPreview((v) => !v)}
                    className="text-[11px] font-medium text-[#7A2331] hover:underline"
                  >
                    {showSchemaPreview ? 'Hide Auto JSON-LD Schema' : 'Inspect Auto JSON-LD Schema'}
                  </button>
                  {showSchemaPreview && (
                    <pre className="mt-2 p-3 bg-[#2C1E18] text-[#FAF7F2] text-[10px] overflow-x-auto max-h-52 leading-relaxed">
                      {JSON.stringify(selectedJsonLd, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-[#6B584C]">Select a page or product to inspect.</p>
          )}
        </div>
      </div>
    </div>
  );
};
