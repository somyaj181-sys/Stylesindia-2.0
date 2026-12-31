import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Eye,
  ImagePlus,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { uploadProductImageFile } from '../lib/imageUpload';
import { PromoPopupConfig } from '../types/store';
import {
  DEFAULT_PROMO_POPUP,
  DEFAULT_PROMO_POPUP_IMAGE,
  getPromoScheduleStatus,
} from '../data/defaultPromoPopup';
import { PromoDiscountPopup } from './PromoDiscountPopup';
import { SmartImage } from './SmartImage';

interface AdminPromoPopupTabProps {
  onNavigate: (path: string) => void;
}

const ROUTE_PRESETS: { label: string; path: string }[] = [
  { label: 'Shop All', path: '/shop' },
  { label: 'Women', path: '/women' },
  { label: 'Kids', path: '/kids' },
  { label: 'New Arrivals', path: '/new-arrivals' },
  { label: 'Journal / Blog', path: '/blog' },
  { label: 'Wholesale', path: '/wholesale' },
];

const STATUS_LABELS: Record<
  ReturnType<typeof getPromoScheduleStatus>,
  { label: string; cls: string }
> = {
  active: { label: 'Live on Homepage', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  scheduled: { label: 'Scheduled', cls: 'text-amber-700 bg-amber-50 border-amber-200' },
  ended: { label: 'Campaign Ended', cls: 'text-[#6B584C] bg-[#F3ECE1] border-[#E6DCCE]' },
  disabled: { label: 'Disabled', cls: 'text-[#7A2331] bg-[#7A2331]/5 border-[#7A2331]/20' },
};

export const AdminPromoPopupTab: React.FC<AdminPromoPopupTabProps> = ({ onNavigate }) => {
  const { promoPopup, adminSavePromoPopup, adminResetPromoPopup, notify } = useStore();

  const [draft, setDraft] = useState<PromoPopupConfig>(promoPopup);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    setDraft(promoPopup);
  }, [promoPopup]);

  const scheduleStatus = getPromoScheduleStatus(draft);
  const badge = STATUS_LABELS[scheduleStatus];

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImageFile(file);
      setDraft((prev) => ({ ...prev, imageUrl: url }));
      notify('Popup background image uploaded. Click Save to publish.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
      notify('End date cannot be earlier than start date.', 'error');
      return;
    }
    setSaving(true);
    try {
      await adminSavePromoPopup(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E6DCCE] pb-5">
          <div>
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#B89352] font-medium">
              Homepage Campaign
            </p>
            <h2 className="font-serif text-3xl text-[#2C1E18] mt-1">
              Promotional Discount Popup
            </h2>
            <p className="text-xs text-[#6B584C] mt-1">
              Appears only on the homepage once per browsing session after the configured delay.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`px-3 py-1 text-[11px] font-medium border ${badge.cls}`}>
              {badge.label}
            </span>
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="px-4 py-2 border border-[#2C1E18] bg-white text-[#2C1E18] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#2C1E18] hover:text-white transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Popup</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#7A2331] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#5F1924] transition-colors disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Save Changes</span>
            </button>
          </div>
        </div>

        {/* Enable/Disable & Timing */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-white border border-[#E6DCCE] p-4">
          <label className="md:col-span-4 flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#7A2331]"
            />
            <div>
              <p className="text-xs font-semibold text-[#2C1E18]">Enable Promotional Popup</p>
              <p className="text-[11px] text-[#6B584C]">
                Turn off anytime to hide it on the homepage immediately.
              </p>
            </div>
          </label>
          <label className="md:col-span-2 block space-y-1">
            <span className="text-[11px] font-medium text-[#2C1E18]">Delay (sec)</span>
            <input
              type="number"
              min={0}
              max={30}
              value={draft.delaySeconds}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  delaySeconds: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                })
              }
              className="w-full bg-[#FAF7F2] border border-[#E6DCCE] px-2.5 py-1.5 text-xs tabular-nums"
            />
          </label>
          <label className="md:col-span-3 block space-y-1">
            <span className="text-[11px] font-medium text-[#2C1E18] inline-flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#B89352]" /> Start Date
            </span>
            <input
              type="date"
              value={draft.startDate}
              onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
              className="w-full bg-[#FAF7F2] border border-[#E6DCCE] px-2.5 py-1.5 text-xs"
            />
          </label>
          <label className="md:col-span-3 block space-y-1">
            <span className="text-[11px] font-medium text-[#2C1E18] inline-flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#B89352]" /> End Date
            </span>
            <input
              type="date"
              value={draft.endDate}
              onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
              className="w-full bg-[#FAF7F2] border border-[#E6DCCE] px-2.5 py-1.5 text-xs"
            />
          </label>
        </div>

        {/* Copy & CTA Fields + Live Inline Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#2C1E18]">Small Heading</span>
                <input
                  type="text"
                  required
                  value={draft.eyebrow}
                  onChange={(e) => setDraft({ ...draft, eyebrow: e.target.value.slice(0, 80) })}
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#2C1E18]">Discount Highlight</span>
                <input
                  type="text"
                  required
                  value={draft.discountText}
                  onChange={(e) =>
                    setDraft({ ...draft, discountText: e.target.value.slice(0, 80) })
                  }
                  placeholder="GET UP TO 50% OFF"
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-semibold text-[#7A2331]"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#2C1E18]">Promotional Heading</span>
              <input
                type="text"
                required
                value={draft.heading}
                onChange={(e) => setDraft({ ...draft, heading: e.target.value.slice(0, 140) })}
                className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#2C1E18]">Promotional Description</span>
              <textarea
                rows={3}
                required
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value.slice(0, 400) })
                }
                className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#2C1E18]">CTA Button Text</span>
                <input
                  type="text"
                  required
                  value={draft.ctaLabel}
                  onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value.slice(0, 60) })}
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#2C1E18]">Small Footnote Text</span>
                <input
                  type="text"
                  value={draft.footnote}
                  onChange={(e) => setDraft({ ...draft, footnote: e.target.value.slice(0, 120) })}
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#2C1E18]">
                  CTA Destination URL (existing route or full link)
                </span>
                <input
                  type="text"
                  required
                  value={draft.ctaUrl}
                  onChange={(e) => setDraft({ ...draft, ctaUrl: e.target.value.slice(0, 300) })}
                  placeholder="/shop"
                  className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
                />
              </label>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ROUTE_PRESETS.map((r) => (
                  <button
                    key={r.path}
                    type="button"
                    onClick={() => setDraft({ ...draft, ctaUrl: r.path })}
                    className={`px-2.5 py-1 text-[11px] border transition-colors ${
                      draft.ctaUrl === r.path
                        ? 'bg-[#2C1E18] text-[#FAF7F2] border-[#2C1E18]'
                        : 'bg-white text-[#6B584C] border-[#E6DCCE] hover:border-[#B89352]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Image Upload */}
            <div className="space-y-2 pt-2 border-t border-[#E6DCCE]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#2C1E18]">
                  Campaign Background Image
                </span>
                <div className="flex items-center gap-2">
                  <label className="px-3 py-1.5 bg-[#2C1E18] text-[#FAF7F2] text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#7A2331] transition-colors">
                    {uploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" />
                    )}
                    <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadImage(e)}
                      className="sr-only"
                      disabled={uploading}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, imageUrl: DEFAULT_PROMO_POPUP_IMAGE })}
                    className="px-3 py-1.5 border border-[#E6DCCE] bg-white text-[11px] text-[#6B584C] hover:border-[#B89352]"
                  >
                    Use Default Photo
                  </button>
                </div>
              </div>
              <input
                type="text"
                value={draft.imageUrl}
                onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value.slice(0, 500) })}
                placeholder="/src/assets/images/..."
                className="w-full bg-white border border-[#E6DCCE] px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => void adminResetPromoPopup()}
                className="text-xs text-[#6B584C] hover:text-[#7A2331] inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset to Default Campaign</span>
              </button>
              <span className="text-[11px] text-[#6B584C]">
                Leave dates blank to run continuously.
              </span>
            </div>
          </div>

          {/* Live Inline Card Preview */}
          <div className="xl:col-span-5 space-y-2.5">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#6B584C]">
              Live Card Preview
            </p>
            <div className="rounded-xl overflow-hidden border border-[#B89352]/45 bg-[#FAF7F2] shadow-lg grid grid-cols-1 sm:grid-cols-12">
              <div className="sm:col-span-5 h-44 sm:h-auto min-h-[220px] bg-[#2C1E18]">
                <SmartImage
                  src={draft.imageUrl || DEFAULT_PROMO_POPUP.imageUrl}
                  alt="Preview campaign banner"
                  fallbackTitle="Campaign Image"
                  className="w-full h-full object-cover object-[50%_18%]"
                />
              </div>
              <div className="sm:col-span-7 p-5 flex flex-col justify-center items-center text-center bg-gradient-to-b from-[#FAF7F2] to-[#EFE6D8]">
                <p className="text-[9px] tracking-[0.22em] uppercase text-[#8C6A2E] font-medium">
                  {draft.eyebrow}
                </p>
                <span className="w-8 h-px bg-[#B89352]/60 my-2.5" />
                <p className="font-serif text-xl leading-tight text-[#1A1310]">
                  {draft.heading}
                </p>
                <div className="my-3 px-3 py-1.5 bg-[#1B1411] text-[#E8C98A] border-y border-[#B89352]/50 w-full">
                  <p className="font-serif text-sm tracking-wide font-semibold">
                    {draft.discountText}
                  </p>
                </div>
                <p className="text-[11px] text-[#4F4037] leading-relaxed line-clamp-3">
                  {draft.description}
                </p>
                <span className="mt-3.5 px-4 py-2 rounded-full bg-[#1B1411] text-[#FAF7F2] text-[10px] tracking-[0.16em] font-semibold uppercase inline-flex items-center gap-1.5">
                  <span>{draft.ctaLabel}</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
                {draft.footnote && (
                  <p className="mt-2.5 text-[10px] text-[#6B584C]">{draft.footnote}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>

      <PromoDiscountPopup
        config={draft}
        onNavigate={onNavigate}
        forceOpen={previewOpen}
        onForceClose={() => setPreviewOpen(false)}
      />
    </div>
  );
};
