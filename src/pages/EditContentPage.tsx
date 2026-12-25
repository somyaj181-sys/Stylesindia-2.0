import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  HelpCircle,
  Home,
  Info,
  Mail,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  DEFAULT_PAGE_CONTENT,
  PAGE_CONTENT_KEYS,
} from '../data/defaultPageContent';
import {
  PageContentDoc,
  PageContentItem,
  PageContentKey,
  SiteSettings,
  WholesaleTierContent,
} from '../types/store';
import { SmartImage } from '../components/SmartImage';
import { uploadProductImageFile } from '../lib/imageUpload';

interface EditContentPageProps {
  onNavigate: (path: string) => void;
  initialPage?: string;
}

type PolicySlugKey = 'privacy' | 'terms' | 'returns' | 'shipping' | 'cookies';

const PAGE_META: Record<
  PageContentKey,
  { label: string; subtitle: string; livePath: string; icon: React.ReactNode }
> = {
  wholesale: {
    label: 'Wholesale & Bulk Orders',
    subtitle: 'Hero, highlights, images, pricing tiers, workflow steps & trade desk',
    livePath: '/wholesale',
    icon: <Building2 className="w-4 h-4" />,
  },
  about: {
    label: 'About Us',
    subtitle: 'Heritage story, hero image & craftsmanship pillars',
    livePath: '/about',
    icon: <Info className="w-4 h-4" />,
  },
  contact: {
    label: 'Contact Us',
    subtitle: 'Headings, studio image, email, phone, hours & address',
    livePath: '/contact',
    icon: <Mail className="w-4 h-4" />,
  },
  home: {
    label: 'Home & Announcements',
    subtitle: 'Ticker bar, hero banner, section titles, newsletter & footer',
    livePath: '/',
    icon: <Home className="w-4 h-4" />,
  },
  faqs: {
    label: 'FAQs',
    subtitle: 'Add, edit, remove & reorder customer questions',
    livePath: '/faqs',
    icon: <HelpCircle className="w-4 h-4" />,
  },
  policies: {
    label: 'Legal & Policies',
    subtitle: 'Privacy, Terms, Returns, Shipping & Cookie policies',
    livePath: '/privacy-policy',
    icon: <FileText className="w-4 h-4" />,
  },
};

const POLICY_TABS: { slug: PolicySlugKey; label: string; path: string }[] = [
  { slug: 'privacy', label: 'Privacy', path: '/privacy-policy' },
  { slug: 'terms', label: 'Terms', path: '/terms' },
  { slug: 'returns', label: 'Returns', path: '/return-refund-policy' },
  { slug: 'shipping', label: 'Shipping', path: '/shipping-policy' },
  { slug: 'cookies', label: 'Cookies', path: '/cookie-policy' },
];

const inputCls =
  'w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm text-[#2C1E18] focus:outline-none focus:border-[#7A2331] transition-colors';
const labelCls = 'block text-xs font-medium text-[#2C1E18] mb-1';
const sectionCardCls = 'bg-[#FBF9F5] border border-[#E6DCCE] p-5 sm:p-6 space-y-5';

interface ImageFieldEditorProps {
  label: string;
  value: string;
  altValue?: string;
  altLabel?: string;
  onChangeUrl: (url: string) => void;
  onChangeAlt?: (alt: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const ImageFieldEditor: React.FC<ImageFieldEditorProps> = ({
  label,
  value,
  altValue,
  altLabel,
  onChangeUrl,
  onChangeAlt,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImageFile(file);
      onChangeUrl(url);
      onNotify('Image uploaded. Click Save Changes to publish.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white border border-[#E6DCCE] p-4 flex flex-col sm:flex-row gap-4 items-start">
      <div className="w-24 h-28 bg-[#F3ECE1] border border-[#E6DCCE] overflow-hidden shrink-0">
        {value ? (
          <SmartImage src={value} alt={altValue || label} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[10px] text-[#6B584C] text-center p-1">
            No image
          </div>
        )}
      </div>
      <div className="flex-1 w-full space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#2C1E18]">{label}</span>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331] hover:text-white disabled:opacity-60 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFile(e)}
            className="hidden"
          />
        </div>
        <input
          type="text"
          maxLength={500}
          value={value}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder="/assets/... or https://..."
          className={inputCls}
        />
        {onChangeAlt && (
          <input
            type="text"
            maxLength={240}
            value={altValue || ''}
            onChange={(e) => onChangeAlt(e.target.value)}
            placeholder={altLabel || 'Image description (alt text)'}
            className={inputCls}
          />
        )}
      </div>
    </div>
  );
};

function cloneDoc(doc: PageContentDoc): PageContentDoc {
  return {
    ...doc,
    images: [...(doc.images || [])],
    highlights: [...(doc.highlights || [])],
    items: (doc.items || []).map((i) => ({ ...i })),
    tiers: (doc.tiers || []).map((t) => ({ ...t, perks: [...(t.perks || [])] })),
    extras: { ...(doc.extras || {}) },
  };
}

export const EditContentPage: React.FC<EditContentPageProps> = ({
  onNavigate,
  initialPage,
}) => {
  const {
    user,
    authReady,
    isAdmin,
    signInWithGoogle,
    siteSettings,
    pageContent,
    adminSaveSiteSettings,
    adminSavePageContent,
    adminResetPageContent,
    notify,
  } = useStore();

  const resolvedInitial: PageContentKey =
    initialPage && PAGE_CONTENT_KEYS.includes(initialPage as PageContentKey)
      ? (initialPage as PageContentKey)
      : 'wholesale';

  const [activePage, setActivePage] = useState<PageContentKey>(resolvedInitial);
  const [activePolicySlug, setActivePolicySlug] = useState<PolicySlugKey>('privacy');
  const [draft, setDraft] = useState<PageContentDoc>(() => cloneDoc(pageContent[resolvedInitial]));
  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  const [dirtyPage, setDirtyPage] = useState(false);
  const [dirtySettings, setDirtySettings] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    document.title = 'Edit Website Content — StylesIndia';
  }, []);

  useEffect(() => {
    if (initialPage && PAGE_CONTENT_KEYS.includes(initialPage as PageContentKey)) {
      setActivePage(initialPage as PageContentKey);
    }
  }, [initialPage]);

  useEffect(() => {
    setDraft(cloneDoc(pageContent[activePage]));
    setDirtyPage(false);
    setConfirmReset(false);
  }, [activePage, pageContent]);

  useEffect(() => {
    setSettingsDraft(siteSettings);
    setDirtySettings(false);
  }, [siteSettings]);

  const updateDraft = (updater: (prev: PageContentDoc) => PageContentDoc) => {
    setDraft((prev) => updater(prev));
    setDirtyPage(true);
  };

  const setExtra = (key: string, value: string) => {
    updateDraft((prev) => ({
      ...prev,
      extras: { ...(prev.extras || {}), [key]: value },
    }));
  };

  const updateSettingsField = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => {
    setSettingsDraft((prev) => ({ ...prev, [key]: value }));
    setDirtySettings(true);
  };

  const setImageAt = (index: number, url: string) => {
    updateDraft((prev) => {
      const next = [...(prev.images || [])];
      while (next.length <= index) next.push('');
      next[index] = url;
      return { ...prev, images: next };
    });
  };

  const hasUnsaved = dirtyPage || dirtySettings;

  const livePath = useMemo(() => {
    if (activePage === 'policies') {
      return POLICY_TABS.find((p) => p.slug === activePolicySlug)?.path || '/privacy-policy';
    }
    return PAGE_META[activePage].livePath;
  }, [activePage, activePolicySlug]);

  const handleSave = async () => {
    setSaving(true);
    try {
      if (activePage === 'wholesale') {
        await adminSavePageContent('wholesale', draft);
      } else if (activePage === 'about') {
        await adminSavePageContent('about', draft);
        if (dirtySettings) {
          await adminSaveSiteSettings({
            ...settingsDraft,
            aboutHeadline: draft.headline || settingsDraft.aboutHeadline,
            aboutBody: draft.body || settingsDraft.aboutBody,
          });
        }
      } else if (activePage === 'contact' || activePage === 'home') {
        await adminSavePageContent(activePage, draft);
        if (dirtySettings) {
          await adminSaveSiteSettings(settingsDraft);
        }
      } else {
        await adminSavePageContent(activePage, draft);
      }
      setDirtyPage(false);
      setDirtySettings(false);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await adminResetPageContent(activePage);
      setDraft(cloneDoc(DEFAULT_PAGE_CONTENT[activePage]));
      setDirtyPage(false);
      setConfirmReset(false);
    } finally {
      setSaving(false);
    }
  };

  const switchPage = (key: PageContentKey) => {
    setActivePage(key);
    setConfirmReset(false);
    window.history.replaceState(null, '', `#/edit-content?page=${key}`);
  };

  // Auth gate
  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center text-sm text-[#6B584C]">
        Checking administrator access...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <Shield className="w-10 h-10 text-[#7A2331] mx-auto" />
        <h1 className="font-serif text-4xl text-[#2C1E18]">Edit Website Content</h1>
        <p className="text-sm text-[#6B584C]">
          Sign in with your administrator Google account to edit Wholesale, About, Contact, Home,
          FAQs, and Policy pages.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-6 py-3 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase hover:bg-[#5F1924]"
        >
          Sign In With Google
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Shield className="w-10 h-10 text-[#7A2331] mx-auto" />
        <h1 className="font-serif text-3xl text-[#2C1E18]">Administrator Access Required</h1>
        <p className="text-sm text-[#6B584C]">
          This account ({user.email}) does not have permission to edit StylesIndia storefront pages.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="px-5 py-2.5 border border-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors"
        >
          Return to Storefront
        </button>
      </div>
    );
  }

  const updateTier = (idx: number, patch: Partial<WholesaleTierContent>) => {
    updateDraft((prev) => {
      const next = [...(prev.tiers || [])];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, tiers: next };
    });
  };

  const updateItem = (id: string, patch: Partial<PageContentItem>) => {
    updateDraft((prev) => ({
      ...prev,
      items: (prev.items || []).map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => {
      const list = [...(prev.items || [])];
      const target = index + direction;
      if (target < 0 || target >= list.length) return prev;
      [list[index], list[target]] = [list[target], list[index]];
      return { ...prev, items: list };
    });
  };

  const policyItemsForActive = (draft.items || []).filter(
    (it) => it.category === activePolicySlug
  );

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E6DCCE] pb-6">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="text-xs text-[#6B584C] hover:text-[#7A2331] inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Admin Dashboard</span>
          </button>
          <div>
            <p className="text-xs tracking-[0.2em] uppercase text-[#B89352]">
              Content Studio
            </p>
            <h1 className="font-serif text-4xl text-[#2C1E18]">Edit Page Content</h1>
          </div>
          <p className="text-xs sm:text-sm text-[#6B584C]">
            Edit headlines, descriptions, pricing tiers, FAQs, policies, contact info, and images
            for every storefront page. Changes go live immediately after saving.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasUnsaved && (
            <span className="text-xs text-[#7A2331] font-medium px-2.5 py-1.5 bg-[#7A2331]/10 border border-[#7A2331]/30">
              Unsaved changes
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigate(livePath)}
            className="px-4 py-2.5 border border-[#2C1E18] text-[#2C1E18] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#2C1E18] hover:text-[#FAF7F2] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Live Page</span>
          </button>
          {confirmReset ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleReset()}
                className="px-3.5 py-2.5 bg-[#2C1E18] text-white text-xs font-medium hover:bg-black"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2.5 border border-[#E6DCCE] text-xs text-[#6B584C]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2.5 border border-[#E6DCCE] text-[#6B584C] text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#7A2331] hover:text-[#7A2331] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase inline-flex items-center gap-1.5 hover:bg-[#5F1924] disabled:opacity-60 transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar Page Switcher */}
        <aside className="lg:col-span-3 bg-[#FBF9F5] border border-[#E6DCCE] p-3 space-y-1.5 lg:sticky lg:top-28">
          <p className="px-3 pt-2 pb-1 text-[11px] tracking-[0.18em] uppercase text-[#B89352]">
            Storefront Pages
          </p>
          {PAGE_CONTENT_KEYS.map((key) => {
            const meta = PAGE_META[key];
            const isActive = activePage === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => switchPage(key)}
                className={`w-full text-left px-3.5 py-3 flex items-start gap-3 transition-colors border ${
                  isActive
                    ? 'bg-[#7A2331] text-white border-[#7A2331]'
                    : 'bg-transparent text-[#2C1E18] border-transparent hover:bg-[#F3ECE1]'
                }`}
              >
                <span className="mt-0.5 shrink-0">{meta.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium leading-snug">{meta.label}</span>
                  <span
                    className={`block text-[11px] mt-0.5 leading-snug ${
                      isActive ? 'text-white/80' : 'text-[#6B584C]'
                    }`}
                  >
                    {meta.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </aside>

        {/* Active Editor Area */}
        <div className="lg:col-span-9 space-y-6">
          {/* ============== WHOLESALE ============== */}
          {activePage === 'wholesale' && (
            <>
              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  Wholesale Hero Section
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Small Eyebrow Text</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={draft.eyebrow || ''}
                      onChange={(e) => updateDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Main Heading</label>
                    <input
                      type="text"
                      maxLength={220}
                      value={draft.headline || ''}
                      onChange={(e) => updateDraft((p) => ({ ...p, headline: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Intro Description</label>
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={draft.subheadline || ''}
                    onChange={(e) => updateDraft((p) => ({ ...p, subheadline: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Primary Button Label</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.primaryCtaLabel || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, primaryCtaLabel: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>WhatsApp Button Label</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.secondaryCtaLabel || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, secondaryCtaLabel: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* 4 Key Highlights */}
                <div className="space-y-2.5 pt-2">
                  <div className="flex items-center justify-between">
                    <label className={labelCls}>Key Highlights (up to 6 bullets)</label>
                    {(draft.highlights || []).length < 6 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            highlights: [...(p.highlights || []), 'New highlight'],
                          }))
                        }
                        className="text-xs text-[#7A2331] font-medium inline-flex items-center gap-1 hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Bullet
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(draft.highlights || []).map((hl, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={200}
                          value={hl}
                          onChange={(e) =>
                            updateDraft((p) => {
                              const next = [...(p.highlights || [])];
                              next[idx] = e.target.value;
                              return { ...p, highlights: next };
                            })
                          }
                          className={inputCls}
                        />
                        <button
                          type="button"
                          aria-label="Remove highlight"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              highlights: (p.highlights || []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-2 text-[#6B584C] hover:text-[#7A2331]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hero Images */}
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-medium text-[#2C1E18]">Hero Gallery Images</p>
                  <ImageFieldEditor
                    label="Left Showcase Image"
                    value={draft.images?.[0] || ''}
                    altValue={draft.extras?.image1Alt || ''}
                    onChangeUrl={(url) => setImageAt(0, url)}
                    onChangeAlt={(alt) => setExtra('image1Alt', alt)}
                    onNotify={notify}
                  />
                  <ImageFieldEditor
                    label="Right Showcase Image"
                    value={draft.images?.[1] || ''}
                    altValue={draft.extras?.image2Alt || ''}
                    onChangeUrl={(url) => setImageAt(1, url)}
                    onChangeAlt={(alt) => setExtra('image2Alt', alt)}
                    onNotify={notify}
                  />
                </div>
              </div>

              {/* Wholesale Order Tiers */}
              <div className={sectionCardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCE] pb-3">
                  <h2 className="font-serif text-2xl text-[#2C1E18]">Wholesale Order Tiers</h2>
                  {(draft.tiers || []).length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          tiers: [
                            ...(p.tiers || []),
                            {
                              id: `tier-${Date.now()}`,
                              name: 'New Tier',
                              moq: '50+ Sets',
                              description: 'Describe who this wholesale tier is best suited for.',
                              perks: ['Custom assortment'],
                              ctaLabel: 'Inquire Now',
                              highlight: false,
                            },
                          ],
                        }))
                      }
                      className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1 hover:bg-[#7A2331] hover:text-white transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Tier
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Section Eyebrow</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={draft.extras?.tiersEyebrow || ''}
                      onChange={(e) => setExtra('tiersEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Section Headline</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={draft.extras?.tiersHeadline || ''}
                      onChange={(e) => setExtra('tiersHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  {(draft.tiers || []).map((tier, idx) => (
                    <div key={tier.id} className="bg-white border border-[#E6DCCE] p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-serif text-lg text-[#2C1E18]">
                          Tier {idx + 1}: {tier.name}
                        </span>
                        <div className="flex items-center gap-3">
                          <label className="text-xs text-[#6B584C] inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(tier.highlight)}
                              onChange={(e) =>
                                updateTier(idx, { highlight: e.target.checked })
                              }
                              className="accent-[#7A2331]"
                            />
                            Featured dark card
                          </label>
                          {(draft.tiers || []).length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDraft((p) => ({
                                  ...p,
                                  tiers: (p.tiers || []).filter((_, i) => i !== idx),
                                }))
                              }
                              className="text-xs text-[#7A2331] hover:underline inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className={labelCls}>Tier Name</label>
                          <input
                            type="text"
                            maxLength={100}
                            value={tier.name}
                            onChange={(e) => updateTier(idx, { name: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>MOQ / Quantity Range</label>
                          <input
                            type="text"
                            maxLength={60}
                            value={tier.moq}
                            onChange={(e) => updateTier(idx, { moq: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className={labelCls}>Button Label</label>
                          <input
                            type="text"
                            maxLength={80}
                            value={tier.ctaLabel}
                            onChange={(e) => updateTier(idx, { ctaLabel: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div>
                        <label className={labelCls}>Description</label>
                        <textarea
                          rows={2}
                          maxLength={400}
                          value={tier.description}
                          onChange={(e) => updateTier(idx, { description: e.target.value })}
                          className={inputCls}
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className={labelCls}>Included Benefits (one per line)</label>
                          <span className="text-[11px] text-[#6B584C]">Max 8 lines</span>
                        </div>
                        <textarea
                          rows={4}
                          value={(tier.perks || []).join('\n')}
                          onChange={(e) =>
                            updateTier(idx, {
                              perks: e.target.value.split('\n').slice(0, 8),
                            })
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* How Bulk Ordering Works Steps */}
              <div className={sectionCardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCE] pb-3">
                  <h2 className="font-serif text-2xl text-[#2C1E18]">How Bulk Ordering Works</h2>
                  {(draft.items || []).length < 8 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => {
                          const n = (p.items || []).length + 1;
                          return {
                            ...p,
                            items: [
                              ...(p.items || []),
                              {
                                id: `step-${Date.now()}`,
                                eyebrow: String(n).padStart(2, '0'),
                                title: 'New Step',
                                body: 'Explain what happens at this stage.',
                              },
                            ],
                          };
                        })
                      }
                      className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1 hover:bg-[#7A2331] hover:text-white transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Step
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Section Eyebrow</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={draft.extras?.stepsEyebrow || ''}
                      onChange={(e) => setExtra('stepsEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Section Headline</label>
                    <input
                      type="text"
                      maxLength={160}
                      value={draft.extras?.stepsHeadline || ''}
                      onChange={(e) => setExtra('stepsHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(draft.items || []).map((step) => (
                    <div key={step.id} className="bg-white border border-[#E6DCCE] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          maxLength={20}
                          value={step.eyebrow || ''}
                          onChange={(e) => updateItem(step.id, { eyebrow: e.target.value })}
                          className="w-16 bg-white border border-[#E6DCCE] px-2.5 py-1.5 text-sm font-serif text-[#7A2331]"
                        />
                        {(draft.items || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                items: (p.items || []).filter((i) => i.id !== step.id),
                              }))
                            }
                            className="p-1 text-[#6B584C] hover:text-[#7A2331]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        maxLength={120}
                        value={step.title}
                        onChange={(e) => updateItem(step.id, { title: e.target.value })}
                        placeholder="Step title"
                        className={inputCls}
                      />
                      <textarea
                        rows={2}
                        maxLength={500}
                        value={step.body}
                        onChange={(e) => updateItem(step.id, { body: e.target.value })}
                        placeholder="Step description"
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Inquiry Form & Trade Desk Copy */}
              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  Inquiry Form &amp; Direct Trade Desk Text
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Form Eyebrow</label>
                    <input
                      type="text"
                      value={draft.extras?.inquiryEyebrow || ''}
                      onChange={(e) => setExtra('inquiryEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Form Headline</label>
                    <input
                      type="text"
                      value={draft.extras?.inquiryHeadline || ''}
                      onChange={(e) => setExtra('inquiryHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Form Subheadline</label>
                  <textarea
                    rows={2}
                    value={draft.extras?.inquirySubheadline || ''}
                    onChange={(e) => setExtra('inquirySubheadline', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Submit Button Text</label>
                    <input
                      type="text"
                      value={draft.extras?.submitButtonLabel || ''}
                      onChange={(e) => setExtra('submitButtonLabel', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Privacy Note Under Form</label>
                    <input
                      type="text"
                      value={draft.extras?.privacyNote || ''}
                      onChange={(e) => setExtra('privacyNote', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Thank-You Message After Submission</label>
                  <textarea
                    rows={2}
                    value={draft.extras?.thankYouBody || ''}
                    onChange={(e) => setExtra('thankYouBody', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E6DCCE]">
                  <div>
                    <label className={labelCls}>Trade Desk Eyebrow</label>
                    <input
                      type="text"
                      value={draft.extras?.tradeDeskEyebrow || ''}
                      onChange={(e) => setExtra('tradeDeskEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Trade Desk Headline</label>
                    <input
                      type="text"
                      value={draft.extras?.tradeDeskHeadline || ''}
                      onChange={(e) => setExtra('tradeDeskHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Catalog Card Title</label>
                    <input
                      type="text"
                      value={draft.extras?.catalogCardTitle || ''}
                      onChange={(e) => setExtra('catalogCardTitle', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Catalog Card Description</label>
                    <textarea
                      rows={2}
                      value={draft.extras?.catalogCardBody || ''}
                      onChange={(e) => setExtra('catalogCardBody', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
                <p className="text-xs text-[#6B584C]">
                  Tip: To edit the phone number, email, business hours, and Jaipur address shown on
                  the Wholesale card, switch to <strong>Contact Us</strong> in the left menu.
                </p>
              </div>
            </>
          )}

          {/* ============== ABOUT US ============== */}
          {activePage === 'about' && (
            <>
              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  About Us Hero &amp; Story
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Eyebrow Label</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={draft.eyebrow || ''}
                      onChange={(e) => updateDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>CTA Button Label</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.primaryCtaLabel || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, primaryCtaLabel: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Main Headline</label>
                  <input
                    type="text"
                    maxLength={220}
                    value={draft.headline || ''}
                    onChange={(e) => updateDraft((p) => ({ ...p, headline: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Brand Story (blank line creates a new paragraph)</label>
                  <textarea
                    rows={7}
                    maxLength={4000}
                    value={draft.body || ''}
                    onChange={(e) => updateDraft((p) => ({ ...p, body: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <ImageFieldEditor
                  label="About Us Featured Image"
                  value={draft.images?.[0] || ''}
                  altValue={draft.extras?.heroImageAlt || ''}
                  onChangeUrl={(url) => setImageAt(0, url)}
                  onChangeAlt={(alt) => setExtra('heroImageAlt', alt)}
                  onNotify={notify}
                />
              </div>

              <div className={sectionCardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCE] pb-3">
                  <h2 className="font-serif text-2xl text-[#2C1E18]">Craft &amp; Heritage Pillars</h2>
                  {(draft.items || []).length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          items: [
                            ...(p.items || []),
                            {
                              id: `pillar-${Date.now()}`,
                              title: `0${(p.items || []).length + 1}. New Craft Pillar`,
                              body: 'Describe this craftsmanship detail.',
                            },
                          ],
                        }))
                      }
                      className="px-3 py-1.5 border border-[#7A2331]/40 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1 hover:bg-[#7A2331] hover:text-white transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Pillar
                    </button>
                  )}
                </div>
                <div className="space-y-4">
                  {(draft.items || []).map((pillar) => (
                    <div key={pillar.id} className="bg-white border border-[#E6DCCE] p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          maxLength={160}
                          value={pillar.title}
                          onChange={(e) => updateItem(pillar.id, { title: e.target.value })}
                          className={inputCls}
                        />
                        {(draft.items || []).length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft((p) => ({
                                ...p,
                                items: (p.items || []).filter((i) => i.id !== pillar.id),
                              }))
                            }
                            className="p-2 text-[#6B584C] hover:text-[#7A2331]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        maxLength={800}
                        value={pillar.body}
                        onChange={(e) => updateItem(pillar.id, { body: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ============== CONTACT US ============== */}
          {activePage === 'contact' && (
            <>
              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  Contact Page Headings &amp; Image
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Eyebrow Label</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={draft.eyebrow || ''}
                      onChange={(e) => updateDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Page Heading</label>
                    <input
                      type="text"
                      maxLength={220}
                      value={draft.headline || ''}
                      onChange={(e) => updateDraft((p) => ({ ...p, headline: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Intro Description</label>
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={draft.subheadline || ''}
                    onChange={(e) => updateDraft((p) => ({ ...p, subheadline: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Message Form Heading</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={draft.extras?.formHeadline || ''}
                    onChange={(e) => setExtra('formHeadline', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <ImageFieldEditor
                  label="Contact Side Image"
                  value={draft.images?.[0] || ''}
                  altValue={draft.extras?.sideImageAlt || ''}
                  onChangeUrl={(url) => setImageAt(0, url)}
                  onChangeAlt={(alt) => setExtra('sideImageAlt', alt)}
                  onNotify={notify}
                />
              </div>

              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  Global Contact Details, Address &amp; Hours
                </h2>
                <p className="text-xs text-[#6B584C]">
                  Updates Contact Us, Wholesale Trade Desk, and the website Footer everywhere at once.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Registered Business Name</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={settingsDraft.businessName || ''}
                      onChange={(e) => updateSettingsField('businessName', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Showroom / Atelier Title</label>
                    <input
                      type="text"
                      maxLength={120}
                      value={settingsDraft.storeTitle || ''}
                      onChange={(e) => updateSettingsField('storeTitle', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contact Email</label>
                    <input
                      type="email"
                      maxLength={160}
                      value={settingsDraft.contactEmail || ''}
                      onChange={(e) => updateSettingsField('contactEmail', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Phone / WhatsApp Number</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={settingsDraft.contactPhone || ''}
                      onChange={(e) => updateSettingsField('contactPhone', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Business Hours</label>
                  <input
                    type="text"
                    maxLength={120}
                    value={settingsDraft.businessHours || ''}
                    onChange={(e) => updateSettingsField('businessHours', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Full Studio Address</label>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={settingsDraft.storeAddress || ''}
                    onChange={(e) => updateSettingsField('storeAddress', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </>
          )}

          {/* ============== HOME & ANNOUNCEMENTS ============== */}
          {activePage === 'home' && (
            <>
              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  Top Ticker Bar &amp; Hero Banner
                </h2>
                <div>
                  <label className={labelCls}>Top Announcement Text</label>
                  <input
                    type="text"
                    maxLength={240}
                    value={settingsDraft.announcementText || ''}
                    onChange={(e) => updateSettingsField('announcementText', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Hero Eyebrow</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={settingsDraft.heroEyebrow || ''}
                      onChange={(e) => updateSettingsField('heroEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Hero Primary Button</label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.primaryCtaLabel || ''}
                      onChange={(e) =>
                        updateDraft((p) => ({ ...p, primaryCtaLabel: e.target.value }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Hero Headline</label>
                  <input
                    type="text"
                    maxLength={160}
                    value={settingsDraft.heroHeadline || ''}
                    onChange={(e) => updateSettingsField('heroHeadline', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Hero Subheadline</label>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={settingsDraft.heroSubheadline || ''}
                    onChange={(e) => updateSettingsField('heroSubheadline', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <ImageFieldEditor
                  label="Hero Background Banner Image"
                  value={draft.images?.[0] || ''}
                  altValue={draft.extras?.heroImageAlt || ''}
                  onChangeUrl={(url) => setImageAt(0, url)}
                  onChangeAlt={(alt) => setExtra('heroImageAlt', alt)}
                  onNotify={notify}
                />
              </div>

              <div className={sectionCardCls}>
                <h2 className="font-serif text-2xl text-[#2C1E18] border-b border-[#E6DCCE] pb-3">
                  Homepage Section Headings
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Categories Eyebrow</label>
                    <input
                      type="text"
                      value={draft.extras?.categoriesEyebrow || ''}
                      onChange={(e) => setExtra('categoriesEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Categories Headline</label>
                    <input
                      type="text"
                      value={draft.extras?.categoriesHeadline || ''}
                      onChange={(e) => setExtra('categoriesHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Showcase Eyebrow</label>
                    <input
                      type="text"
                      value={draft.extras?.showcaseEyebrow || ''}
                      onChange={(e) => setExtra('showcaseEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Showcase Headline</label>
                    <input
                      type="text"
                      value={draft.extras?.showcaseHeadline || ''}
                      onChange={(e) => setExtra('showcaseHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Recommendations Eyebrow</label>
                    <input
                      type="text"
                      value={draft.extras?.recsEyebrow || ''}
                      onChange={(e) => setExtra('recsEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Recommendations Headline</label>
                    <input
                      type="text"
                      value={draft.extras?.recsHeadline || ''}
                      onChange={(e) => setExtra('recsHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Newsletter Eyebrow</label>
                    <input
                      type="text"
                      value={draft.extras?.newsletterEyebrow || ''}
                      onChange={(e) => setExtra('newsletterEyebrow', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Newsletter Headline</label>
                    <input
                      type="text"
                      value={draft.extras?.newsletterHeadline || ''}
                      onChange={(e) => setExtra('newsletterHeadline', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Newsletter Subtitle</label>
                  <textarea
                    rows={2}
                    value={draft.extras?.newsletterSubheadline || ''}
                    onChange={(e) => setExtra('newsletterSubheadline', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Footer Brand Tagline</label>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={settingsDraft.footerTagline || ''}
                    onChange={(e) => updateSettingsField('footerTagline', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </>
          )}

          {/* ============== FAQs ============== */}
          {activePage === 'faqs' && (
            <div className={sectionCardCls}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCE] pb-3">
                <h2 className="font-serif text-2xl text-[#2C1E18]">Frequently Asked Questions</h2>
                {(draft.items || []).length < 30 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        items: [
                          ...(p.items || []),
                          {
                            id: `faq-${Date.now()}`,
                            category: 'General',
                            title: 'New question?',
                            body: 'Write a clear, helpful answer for your customers.',
                          },
                        ],
                      }))
                    }
                    className="px-3.5 py-2 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add FAQ
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Eyebrow Label</label>
                  <input
                    type="text"
                    value={draft.eyebrow || ''}
                    onChange={(e) => updateDraft((p) => ({ ...p, eyebrow: e.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Page Heading</label>
                  <input
                    type="text"
                    value={draft.headline || ''}
                    onChange={(e) => updateDraft((p) => ({ ...p, headline: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {(draft.items || []).map((faq, idx) => (
                  <div key={faq.id} className="bg-white border border-[#E6DCCE] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#B89352]">
                        FAQ #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label="Move FAQ up"
                          onClick={() => moveItem(idx, -1)}
                          className="p-1.5 text-[#6B584C] hover:text-[#2C1E18] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === (draft.items || []).length - 1}
                          aria-label="Move FAQ down"
                          onClick={() => moveItem(idx, 1)}
                          className="p-1.5 text-[#6B584C] hover:text-[#2C1E18] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete FAQ"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              items: (p.items || []).filter((i) => i.id !== faq.id),
                            }))
                          }
                          className="p-1.5 text-[#7A2331] hover:bg-[#7A2331]/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Category</label>
                        <input
                          type="text"
                          maxLength={80}
                          value={faq.category || ''}
                          onChange={(e) => updateItem(faq.id, { category: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Question</label>
                        <input
                          type="text"
                          maxLength={240}
                          value={faq.title}
                          onChange={(e) => updateItem(faq.id, { title: e.target.value })}
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Answer</label>
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={faq.body}
                        onChange={(e) => updateItem(faq.id, { body: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============== POLICIES ============== */}
          {activePage === 'policies' && (
            <div className={sectionCardCls}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DCCE] pb-4">
                <h2 className="font-serif text-2xl text-[#2C1E18]">Legal &amp; Store Policies</h2>
                <div className="flex flex-wrap gap-1.5">
                  {POLICY_TABS.map((tab) => (
                    <button
                      key={tab.slug}
                      type="button"
                      onClick={() => setActivePolicySlug(tab.slug)}
                      className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                        activePolicySlug === tab.slug
                          ? 'bg-[#2C1E18] text-[#FAF7F2] border-[#2C1E18]'
                          : 'bg-white text-[#6B584C] border-[#E6DCCE] hover:border-[#7A2331]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Policy Title</label>
                  <input
                    type="text"
                    value={draft.extras?.[`${activePolicySlug}Title`] || ''}
                    onChange={(e) => setExtra(`${activePolicySlug}Title`, e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Effective Date Label</label>
                  <input
                    type="text"
                    value={draft.extras?.[`${activePolicySlug}Updated`] || ''}
                    onChange={(e) => setExtra(`${activePolicySlug}Updated`, e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {policyItemsForActive.map((sec) => (
                  <div key={sec.id} className="bg-white border border-[#E6DCCE] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        maxLength={240}
                        value={sec.title}
                        onChange={(e) => updateItem(sec.id, { title: e.target.value })}
                        placeholder="Section heading"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        aria-label="Remove section"
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            items: (p.items || []).filter((i) => i.id !== sec.id),
                          }))
                        }
                        className="p-2 text-[#7A2331] hover:bg-[#7A2331]/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={sec.body}
                      onChange={(e) => updateItem(sec.id, { body: e.target.value })}
                      placeholder="Policy text..."
                      className={inputCls}
                    />
                  </div>
                ))}

                {(draft.items || []).length < 30 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateDraft((p) => ({
                        ...p,
                        items: [
                          ...(p.items || []),
                          {
                            id: `${activePolicySlug}-${Date.now()}`,
                            category: activePolicySlug,
                            title: `${policyItemsForActive.length + 1}. New Section`,
                            body: 'Enter policy details here.',
                          },
                        ],
                      }))
                    }
                    className="px-4 py-2 border border-dashed border-[#7A2331]/50 text-[#7A2331] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#7A2331]/5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Section to{' '}
                    {POLICY_TABS.find((t) => t.slug === activePolicySlug)?.label} Policy
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bottom Save Bar */}
          <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#6B584C]">
              <CheckCircle2 className="w-4 h-4 text-[#B89352]" />
              <span>
                {hasUnsaved
                  ? 'You have unsaved edits on this page.'
                  : 'All changes saved to your live StylesIndia storefront.'}
              </span>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-6 py-2.5 bg-[#7A2331] text-white text-xs font-medium tracking-wider uppercase inline-flex items-center gap-1.5 hover:bg-[#5F1924] disabled:opacity-60 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
