import React, { useEffect, useMemo, useState } from 'react';
import { Check, Lock, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getPersonalizedRecommendations } from '../utils/recommendations';
import { ProductCard } from '../components/ProductCard';

interface StyleProfilePageProps {
  onNavigate: (path: string) => void;
}

const CATEGORY_OPTIONS = [
  "Ladies' Unstitched Embroidered Suits",
  "Kids' Jodhpuri Suits",
  'Both Collections',
];

const COLOR_OPTIONS = [
  'Ivory',
  'Champagne Gold',
  'Royal Maroon',
  'Sand Beige',
  'Muted Sage',
  'Antique Gold',
];

const STYLE_OPTIONS = [
  'Regal',
  'Classic',
  'Minimal Luxury',
  'Hand-Embroidered',
  'Heirloom',
  'Pastel',
  'Lightweight',
  'Statement',
];

const OCCASION_OPTIONS = ['Wedding', 'Reception', 'Festival', 'Sangeet', 'Puja', 'Party', 'Mehendi'];

const BUDGET_OPTIONS = [
  'Under ₹5,000',
  '₹5,000 – ₹8,000',
  '₹8,000 – ₹12,000',
  'Above ₹12,000',
];

const FIT_OPTIONS = [
  'Custom Tailored',
  'Relaxed Drape',
  'Structured',
  'Flowy',
  'Tailored Regular',
];

export const StyleProfilePage: React.FC<StyleProfilePageProps> = ({ onNavigate }) => {
  const {
    user,
    styleProfile,
    products,
    cart,
    wishlist,
    recentlyViewedIds,
    siteSettings,
    signInWithGoogle,
    saveStyleProfile,
    deleteMeasurements,
  } = useStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [measurementConsent, setMeasurementConsent] = useState(false);
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [preferredCategory, setPreferredCategory] = useState(CATEGORY_OPTIONS[2]);
  const [preferredColors, setPreferredColors] = useState<string[]>(['Ivory', 'Royal Maroon']);
  const [preferredStyles, setPreferredStyles] = useState<string[]>(['Regal', 'Minimal Luxury']);
  const [occasionPreferences, setOccasionPreferences] = useState<string[]>(['Wedding', 'Festival']);
  const [budgetRange, setBudgetRange] = useState(BUDGET_OPTIONS[1]);
  const [fitPreference, setFitPreference] = useState(FIT_OPTIONS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (styleProfile) {
      setFullName(styleProfile.fullName || user?.displayName || '');
      setEmail(styleProfile.email || user?.email || '');
      setPhone(styleProfile.phone || '');
      setMeasurementConsent(Boolean(styleProfile.measurementConsent));
      setHeightCm(styleProfile.heightCm ? String(styleProfile.heightCm) : '');
      setWeightKg(styleProfile.weightKg ? String(styleProfile.weightKg) : '');
      setPreferredCategory(styleProfile.preferredCategory || CATEGORY_OPTIONS[2]);
      setPreferredColors(styleProfile.preferredColors || []);
      setPreferredStyles(styleProfile.preferredStyles || []);
      setOccasionPreferences(styleProfile.occasionPreferences || []);
      setBudgetRange(styleProfile.budgetRange || BUDGET_OPTIONS[1]);
      setFitPreference(styleProfile.fitPreference || FIT_OPTIONS[0]);
    } else if (user) {
      setFullName(user.displayName || '');
      setEmail(user.email || '');
    }
  }, [styleProfile, user]);

  const toggleMulti = (list: string[], value: string, setter: (next: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((v) => v !== value));
    } else if (list.length < 6) {
      setter([...list, value]);
    }
  };

  const liveDraftProfile = useMemo(
    () => ({
      uid: user?.uid || 'preview',
      fullName: fullName || 'Guest',
      email: email || '',
      phone,
      heightCm: measurementConsent && heightCm ? Number(heightCm) : null,
      weightKg: measurementConsent && weightKg ? Number(weightKg) : null,
      measurementConsent,
      consentTimestamp: measurementConsent ? new Date().toISOString() : '',
      preferredCategory,
      preferredColors,
      preferredStyles,
      occasionPreferences,
      budgetRange,
      fitPreference,
      quizCompleted: true,
    }),
    [
      user,
      fullName,
      email,
      phone,
      measurementConsent,
      heightCm,
      weightKg,
      preferredCategory,
      preferredColors,
      preferredStyles,
      occasionPreferences,
      budgetRange,
      fitPreference,
    ]
  );

  const personalizedPicks = useMemo(
    () =>
      getPersonalizedRecommendations({
        products,
        profile: liveDraftProfile,
        cartItems: cart,
        wishlistItems: wishlist,
        recentlyViewedIds,
        boostCategorySlug: siteSettings.recommendationBoostCategory,
        limit: 4,
      }),
    [products, liveDraftProfile, cart, wishlist, recentlyViewedIds, siteSettings.recommendationBoostCategory]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    setSaving(true);
    try {
      await saveStyleProfile({
        fullName: fullName.trim() || user.displayName || 'StylesIndia Member',
        email: email.trim() || user.email || '',
        phone: phone.trim(),
        heightCm: measurementConsent && heightCm ? Number(heightCm) : null,
        weightKg: measurementConsent && weightKg ? Number(weightKg) : null,
        measurementConsent,
        consentTimestamp: measurementConsent ? new Date().toISOString() : '',
        preferredCategory,
        preferredColors,
        preferredStyles,
        occasionPreferences,
        budgetRange,
        fitPreference,
        quizCompleted: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="max-w-3xl mb-10">
        <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Bespoke Curation</p>
        <h1 className="font-serif text-4xl sm:text-5xl text-[#2C1E18] mb-3">
          My Style Profile &amp; Style Quiz
        </h1>
        <p className="text-sm sm:text-base text-[#6B584C] leading-relaxed">
          Share your preferred ethnic collections, palette, occasions, and optional measurements so
          StylesIndia can curate suits and family pairings tailored to your taste.
        </p>
      </div>

      {!user && (
        <div className="bg-[#F3ECE1] border border-[#E6DCCE] p-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl text-[#2C1E18]">Sign in to save your Style Profile</h2>
            <p className="text-xs text-[#6B584C] mt-1">
              You can preview recommendations below right away, or sign in with Google to persist
              your preferences across visits.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] whitespace-nowrap"
          >
            Sign In with Google
          </button>
        </div>
      )}

      {/* Multi-step Quiz Form */}
      <form onSubmit={handleSave} className="bg-[#FBF9F5] border border-[#E6DCCE] p-6 sm:p-10 space-y-8">
        {/* Stepper */}
        <div className="flex flex-wrap items-center gap-3 border-b border-[#E6DCCE] pb-5">
          {[
            { num: 1 as const, label: '01. Details & Optional Fit' },
            { num: 2 as const, label: '02. Collections & Palette' },
            { num: 3 as const, label: '03. Occasions & Budget' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap ${
                step === s.num
                  ? 'bg-[#7A2331] text-white border-[#7A2331]'
                  : 'bg-white text-[#6B584C] border-[#E6DCCE] hover:text-[#2C1E18]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Step 1: Contact & Consent-Based Optional Measurements */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1.5">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#2C1E18] mb-1.5">Phone Number (Optional)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {/* Consent-Based Optional Measurements */}
            <div className="bg-[#FAF7F2] border border-[#E6DCCE] p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-[#B89352] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-serif text-lg text-[#2C1E18]">
                      Optional Personal Measurements (Consent Required)
                    </h3>
                    <p className="text-xs text-[#6B584C] leading-relaxed mt-1">
                      Height and weight are entirely optional. If you choose to share them, StylesIndia
                      uses them strictly to suggest flattering fabric drapes, unstitched kurta cut
                      lengths, and motif proportions. They are stored privately in your isolated
                      profile and may be deleted at any time.
                    </p>
                  </div>
                </div>
                {styleProfile?.measurementConsent && (
                  <button
                    type="button"
                    onClick={() => void deleteMeasurements()}
                    className="text-xs text-[#7A2331] hover:underline inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Erase</span>
                  </button>
                )}
              </div>

              <label className="flex items-start gap-3 cursor-pointer text-xs text-[#2C1E18]">
                <input
                  type="checkbox"
                  checked={measurementConsent}
                  onChange={(e) => setMeasurementConsent(e.target.checked)}
                  className="mt-0.5 accent-[#7A2331]"
                />
                <span>
                  I consent to StylesIndia storing my optional height and weight solely for
                  personalized ethnic wear drape and fit recommendations.
                </span>
              </label>

              {measurementConsent && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Height in cm (Optional)
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={250}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      placeholder="e.g., 164"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2C1E18] mb-1">
                      Weight in kg (Optional)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={250}
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="e.g., 58"
                      className="w-full bg-white border border-[#E6DCCE] px-3.5 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 2: Category, Colors, Styles */}
        {step === 2 && (
          <div className="space-y-7">
            <div>
              <p className="text-xs font-medium text-[#2C1E18] mb-2.5">Preferred Clothing Category</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CATEGORY_OPTIONS.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPreferredCategory(cat)}
                    className={`p-4 text-left border text-sm transition-colors ${
                      preferredCategory === cat
                        ? 'border-[#7A2331] bg-[#7A2331]/10 text-[#2C1E18] font-medium'
                        : 'border-[#E6DCCE] bg-white text-[#6B584C] hover:border-[#2C1E18]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#2C1E18] mb-2.5">
                Preferred Color Palettes (Select up to 6)
              </p>
              <div className="flex flex-wrap gap-2.5">
                {COLOR_OPTIONS.map((col) => {
                  const active = preferredColors.includes(col);
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => toggleMulti(preferredColors, col, setPreferredColors)}
                      className={`px-4 py-2 text-xs border transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#7A2331] text-white border-[#7A2331]'
                          : 'bg-white text-[#2C1E18] border-[#E6DCCE] hover:border-[#7A2331]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{col}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[#2C1E18] mb-2.5">
                Preferred Design Aesthetics (Select up to 6)
              </p>
              <div className="flex flex-wrap gap-2.5">
                {STYLE_OPTIONS.map((st) => {
                  const active = preferredStyles.includes(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleMulti(preferredStyles, st, setPreferredStyles)}
                      className={`px-4 py-2 text-xs border transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#7A2331] text-white border-[#7A2331]'
                          : 'bg-white text-[#2C1E18] border-[#E6DCCE] hover:border-[#7A2331]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{st}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Occasions, Budget, Fit */}
        {step === 3 && (
          <div className="space-y-7">
            <div>
              <p className="text-xs font-medium text-[#2C1E18] mb-2.5">
                Occasion Preferences (Select up to 6)
              </p>
              <div className="flex flex-wrap gap-2.5">
                {OCCASION_OPTIONS.map((occ) => {
                  const active = occasionPreferences.includes(occ);
                  return (
                    <button
                      key={occ}
                      type="button"
                      onClick={() => toggleMulti(occasionPreferences, occ, setOccasionPreferences)}
                      className={`px-4 py-2 text-xs border transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#7A2331] text-white border-[#7A2331]'
                          : 'bg-white text-[#2C1E18] border-[#E6DCCE] hover:border-[#7A2331]'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{occ}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-medium text-[#2C1E18] mb-2.5">Budget Range</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {BUDGET_OPTIONS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBudgetRange(b)}
                      className={`px-3.5 py-2.5 text-xs border text-left transition-colors ${
                        budgetRange === b
                          ? 'border-[#7A2331] bg-[#7A2331]/10 text-[#2C1E18] font-medium'
                          : 'border-[#E6DCCE] bg-white text-[#6B584C]'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-[#2C1E18] mb-2.5">Fit &amp; Drape Preference</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {FIT_OPTIONS.map((fit) => (
                    <button
                      key={fit}
                      type="button"
                      onClick={() => setFitPreference(fit)}
                      className={`px-3.5 py-2.5 text-xs border text-left transition-colors ${
                        fitPreference === fit
                          ? 'border-[#7A2331] bg-[#7A2331]/10 text-[#2C1E18] font-medium'
                          : 'border-[#E6DCCE] bg-white text-[#6B584C]'
                      }`}
                    >
                      {fit}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation & Save Footer */}
        <div className="pt-6 border-t border-[#E6DCCE] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="px-5 py-2.5 border border-[#E6DCCE] bg-white text-xs font-medium text-[#2C1E18]"
              >
                Previous Step
              </button>
            )}
            {step < 3 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="px-5 py-2.5 border border-[#2C1E18] text-xs font-medium text-[#2C1E18] hover:bg-[#2C1E18] hover:text-white transition-colors"
              >
                Next Step
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-7 py-2.5 bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving Profile...' : user ? 'Save My Style Profile' : 'Sign In & Save Profile'}
          </button>
        </div>
      </form>

      {/* Live Personalized Preview */}
      <section className="mt-16">
        <div className="mb-8">
          <p className="text-xs tracking-[0.2em] text-[#B89352] mb-2">Live Recommendation Preview</p>
          <h2 className="font-serif text-3xl text-[#2C1E18]">Picked for Your Style</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {personalizedPicks.map((rec) => (
            <ProductCard
              key={rec.product.id}
              product={rec.product}
              onNavigate={onNavigate}
              recommendationReason={rec.reason}
              isComplementary={rec.isComplementary}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
