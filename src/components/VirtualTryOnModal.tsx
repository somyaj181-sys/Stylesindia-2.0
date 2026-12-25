import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Columns2,
  Download,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiUrl } from '../lib/api';
import { Product } from '../types/store';
import { formatINR } from '../utils/recommendations';
import { ATELIER_EASE } from './AtelierMotion';
import { SmartImage } from './SmartImage';

interface TryOnStatusInfo {
  configured: boolean;
  provider: string | null;
  providerLabel: string | null;
  aiStyleAnalysisConfigured: boolean;
  photoTtlMinutes: number;
  requiredEnvOptions: { key: string; provider: string }[];
}

interface PhotoAnalysisResult {
  readinessScore: string;
  framingNotes: string[];
  stylingTips: string[];
  summary: string;
}

interface TryOnResult {
  jobId: string;
  productId: string;
  productTitle: string;
  imageUrl: string;
  mimeType: string;
  provider: string;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const KIDS_SIZES = ['2–3 Years', '4–5 Years', '6–7 Years', '8–9 Years', '10–11 Years', '12–14 Years'];
const LADIES_CUTS = ['Unstitched 3-Piece Set (Standard 2.5m)', 'Unstitched Set + Muslin Gift Wrap'];

async function optimizePhotoFile(file: File | Blob): Promise<{ dataUrl: string; sizeBytes: number; mimeType: string }> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image file.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1280;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width <= 0 || height <= 0) {
      throw new Error('Image dimensions could not be read.');
    }
    if (width > maxDim || height > maxDim) {
      const scale = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to optimize photo in this browser.');
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = 'image/jpeg';
    const dataUrl = canvas.toDataURL(outMime, 0.88);
    const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);
    return { dataUrl, sizeBytes: approxBytes, mimeType: outMime };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export const VirtualTryOnWidget: React.FC = () => {
  const {
    products,
    tryOnOpen,
    setTryOnOpen,
    tryOnProductId,
    setTryOnProductId,
    openTryOn,
    addToCart,
    notify,
  } = useStore();

  // Persistent session photo state (preserved when closing popup or switching products)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoFileInfo, setPhotoFileInfo] = useState<{ label: string; sizeKb: number } | null>(null);
  const [uploadedSession, setUploadedSession] = useState<{
    photoId: string;
    sessionToken: string;
    expiresAt: string;
  } | null>(null);
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Product selection state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'ladies-unstitched-suits' | 'kids-jodhpuri-suits'>('all');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');

  // Server status, analysis & generation job state
  const [statusInfo, setStatusInfo] = useState<TryOnStatusInfo | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<PhotoAnalysisResult | null>(null);

  const [generating, setGenerating] = useState(false);
  const [stageMessage, setStageMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSetupDetails, setShowSetupDetails] = useState(false);
  const [result, setResult] = useState<TryOnResult | null>(null);

  // Comparison slider state
  const [compareMode, setCompareMode] = useState<'slider' | 'side-by-side'>('slider');
  const [sliderPos, setSliderPos] = useState(50);

  const pollTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  const selectedProduct: Product | null = useMemo(() => {
    if (tryOnProductId) {
      const found = products.find((p) => p.id === tryOnProductId);
      if (found) return found;
    }
    return products[0] || null;
  }, [products, tryOnProductId]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catalogFilter !== 'all' && p.categorySlug !== catalogFilter) return false;
      if (q && !`${p.title} ${p.fabric} ${p.colors.join(' ')} ${p.categoryName}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, catalogSearch, catalogFilter]);

  // Sync color & size whenever selected product changes
  useEffect(() => {
    if (!selectedProduct) return;
    setSelectedColor(selectedProduct.colors[0] || 'Ivory');
    setSelectedSize(
      selectedProduct.categorySlug === 'kids-jodhpuri-suits' ? KIDS_SIZES[2] : LADIES_CUTS[0]
    );
    if (!tryOnProductId) {
      setTryOnProductId(selectedProduct.id);
    }
  }, [selectedProduct?.id]);

  // Stop camera helper
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopCamera();
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, [stopCamera]);

  // Stop camera whenever popup closes (but preserve uploaded photo!)
  useEffect(() => {
    if (!tryOnOpen) {
      stopCamera();
      return;
    }
    let cancelled = false;
    fetch(apiUrl('/api/tryon/status'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: TryOnStatusInfo | null) => {
        if (!cancelled && data) setStatusInfo(data);
      })
      .catch(() => {
        // Non-blocking status check
      });
    return () => {
      cancelled = true;
    };
  }, [tryOnOpen, stopCamera]);

  // Start camera stream
  const startCamera = useCallback(
    async (facing: 'user' | 'environment' = cameraFacing) => {
      setCameraError(null);
      setErrorMsg(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera capture is not supported in this browser. Please upload a photo instead.');
        return;
      }
      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: 1080 },
            height: { ideal: 1440 },
          },
          audio: false,
        });
        if (!isMountedRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setCameraFacing(facing);
        setCameraActive(true);
        window.requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        });
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError('Camera permission was denied. Please allow camera access or upload a photo.');
        } else {
          setCameraError('No camera found or camera is busy. You can upload a photo from your device instead.');
        }
      }
    },
    [cameraFacing, stopCamera]
  );

  // Handle file selection
  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setCameraError(null);

    const lowerType = file.type.toLowerCase();
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!ALLOWED_TYPES.includes(lowerType) && !extOk) {
      setErrorMsg('Please upload a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('Photo must be smaller than 5 MB. Please choose a smaller photograph.');
      return;
    }

    try {
      stopCamera();
      const optimized = await optimizePhotoFile(file);
      // Clear previous server photo if replaced
      if (uploadedSession) {
        void fetch(apiUrl(`/api/tryon/photo/${encodeURIComponent(uploadedSession.photoId)}`), {
          method: 'DELETE',
          headers: { 'X-TryOn-Token': uploadedSession.sessionToken },
        }).catch(() => {});
      }
      setPhotoPreviewUrl(optimized.dataUrl);
      setPhotoFileInfo({
        label: file.name,
        sizeKb: Math.max(1, Math.round(optimized.sizeBytes / 1024)),
      });
      setUploadedSession(null);
      setAnalysisResult(null);
      setResult(null);
      setShowSetupDetails(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to read this photo file.');
    }
  };

  // Capture photo frame from live camera
  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    const maxDim = 1280;
    let w = video.videoWidth;
    let h = video.videoHeight;
    if (w > maxDim || h > maxDim) {
      const s = Math.min(maxDim / w, maxDim / h);
      w = Math.round(w * s);
      h = Math.round(h * s);
    }
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (cameraFacing === 'user') {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const approxBytes = Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 3) / 4);

    if (uploadedSession) {
      void fetch(apiUrl(`/api/tryon/photo/${encodeURIComponent(uploadedSession.photoId)}`), {
        method: 'DELETE',
        headers: { 'X-TryOn-Token': uploadedSession.sessionToken },
      }).catch(() => {});
    }

    stopCamera();
    setPhotoPreviewUrl(dataUrl);
    setPhotoFileInfo({
      label: 'Camera Snapshot',
      sizeKb: Math.max(1, Math.round(approxBytes / 1024)),
    });
    setUploadedSession(null);
    setAnalysisResult(null);
    setResult(null);
    setShowSetupDetails(false);
    setErrorMsg(null);
  };

  // Permanently delete uploaded photo from server & browser state
  const handleRemovePhoto = async () => {
    stopCamera();
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    const prevSession = uploadedSession;
    setPhotoPreviewUrl(null);
    setPhotoFileInfo(null);
    setUploadedSession(null);
    setAnalysisResult(null);
    setResult(null);
    setErrorMsg(null);
    setGenerating(false);
    setShowSetupDetails(false);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (prevSession) {
      try {
        await fetch(apiUrl(`/api/tryon/photo/${encodeURIComponent(prevSession.photoId)}`), {
          method: 'DELETE',
          headers: { 'X-TryOn-Token': prevSession.sessionToken },
        });
        notify('Your photo has been permanently deleted from this session.', 'info');
      } catch {
        // Already cleared client-side
      }
    }
  };

  // Ensure customer photo is uploaded to the private temporary session vault
  const ensureUploadedSession = async (): Promise<{ photoId: string; sessionToken: string }> => {
    if (uploadedSession && new Date(uploadedSession.expiresAt).getTime() > Date.now() + 15_000) {
      return uploadedSession;
    }
    if (!photoPreviewUrl) {
      throw new Error('Please upload or capture your photo first.');
    }
    setUploadingPhoto(true);
    try {
      const resp = await fetch(apiUrl('/api/tryon/upload'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl: photoPreviewUrl,
          consentAccepted,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        photoId?: string;
        sessionToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!resp.ok || !data.photoId || !data.sessionToken || !data.expiresAt) {
        throw new Error(data.error || 'Could not securely upload your photo.');
      }
      const nextSession = {
        photoId: data.photoId,
        sessionToken: data.sessionToken,
        expiresAt: data.expiresAt,
      };
      setUploadedSession(nextSession);
      return nextSession;
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Free-tier Gemini Photo Readiness & Styling Check
  const handleAnalyzePhoto = async () => {
    if (!selectedProduct) return;
    if (!photoPreviewUrl) {
      setErrorMsg('Please upload or capture a photograph first.');
      return;
    }
    if (!consentAccepted) {
      setErrorMsg('Please confirm the privacy consent checkbox before analyzing your photo.');
      return;
    }

    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const session = await ensureUploadedSession();
      const resp = await fetch(apiUrl('/api/tryon/analyze'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-TryOn-Token': session.sessionToken,
        },
        body: JSON.stringify({
          photoId: session.photoId,
          consentAccepted: true,
          productTitle: selectedProduct.title,
          productColor: selectedColor,
          productFabric: selectedProduct.fabric,
          categoryName: selectedProduct.categoryName,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as PhotoAnalysisResult & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Unable to run AI photo check right now.');
      }
      setAnalysisResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze your photo.');
    } finally {
      setAnalyzing(false);
    }
  };

  // Poll async try-on job
  const pollTryOnJob = useCallback(
    (jobId: string, sessionToken: string, startedAt: number) => {
      if (!isMountedRef.current) return;
      if (Date.now() - startedAt > 135_000) {
        setGenerating(false);
        setErrorMsg('Virtual try-on timed out. Please try again with a clearer photo.');
        return;
      }

      pollTimerRef.current = window.setTimeout(async () => {
        try {
          const resp = await fetch(apiUrl(`/api/tryon/jobs/${encodeURIComponent(jobId)}`), {
            headers: { 'X-TryOn-Token': sessionToken },
          });
          const data = (await resp.json().catch(() => ({}))) as {
            status?: 'queued' | 'processing' | 'completed' | 'failed';
            stageMessage?: string;
            resultDataUrl?: string;
            resultMimeType?: string;
            productId?: string;
            productTitle?: string;
            provider?: string;
            error?: string;
          };

          if (!resp.ok) {
            throw new Error(data.error || 'Lost connection to try-on status.');
          }
          if (data.stageMessage) setStageMessage(data.stageMessage);

          if (data.status === 'completed' && data.resultDataUrl) {
            setGenerating(false);
            setResult({
              jobId,
              productId: data.productId || '',
              productTitle: data.productTitle || 'StylesIndia Ensemble',
              imageUrl: data.resultDataUrl,
              mimeType: data.resultMimeType || 'image/png',
              provider: data.provider || 'AI Try-On',
            });
            setSliderPos(50);
            notify('Your AI Virtual Try-On preview is ready!', 'success');
            return;
          }
          if (data.status === 'failed') {
            setGenerating(false);
            setErrorMsg(data.error || 'Virtual try-on failed. Please try again.');
            return;
          }

          pollTryOnJob(jobId, sessionToken, startedAt);
        } catch (err) {
          setGenerating(false);
          setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch try-on progress.');
        }
      }, 1800);
    },
    [notify]
  );

  // Start real AI Virtual Try-On generation
  const handleGenerateTryOn = async () => {
    if (generating || uploadingPhoto) return;
    if (!selectedProduct) {
      setErrorMsg('Please select a StylesIndia product to try on.');
      return;
    }
    if (!photoPreviewUrl) {
      setErrorMsg('Please upload or capture your photo before generating.');
      return;
    }
    if (!consentAccepted) {
      setErrorMsg('Please tick the privacy consent box before processing your photo.');
      return;
    }

    setErrorMsg(null);
    setShowSetupDetails(false);

    if (statusInfo && !statusInfo.configured) {
      setShowSetupDetails(true);
      setErrorMsg(
        'Photorealistic Virtual Try-On requires connecting a server-side try-on API key (FASHN_API_KEY, FAL_KEY, or REPLICATE_API_TOKEN). You can still run the live AI Photo & Styling Check below right now.'
      );
      return;
    }

    setGenerating(true);
    setStageMessage('Uploading your photo to our private encrypted session...');
    try {
      const session = await ensureUploadedSession();
      setStageMessage('Sending photo and garment to AI virtual try-on engine...');
      const resp = await fetch(apiUrl('/api/tryon/generate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-TryOn-Token': session.sessionToken,
        },
        body: JSON.stringify({
          photoId: session.photoId,
          consentAccepted: true,
          productId: selectedProduct.id,
          productTitle: selectedProduct.title,
          productImage: selectedProduct.images[0] || '',
          categorySlug: selectedProduct.categorySlug,
          productDescription: `${selectedProduct.title}. ${selectedProduct.fabric}. ${selectedProduct.embroideryDetails}`,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        jobId?: string;
        stageMessage?: string;
        configured?: boolean;
        error?: string;
      };

      if (resp.status === 503 && data.configured === false) {
        setGenerating(false);
        setShowSetupDetails(true);
        setErrorMsg(
          data.error ||
            'Add FASHN_API_KEY, FAL_KEY, or REPLICATE_API_TOKEN on the server to enable real AI try-on generation.'
        );
        return;
      }

      if (!resp.ok || !data.jobId) {
        throw new Error(data.error || 'Could not start Virtual Try-On generation.');
      }

      setStageMessage(data.stageMessage || 'Analyzing body proportions & fitting garment...');
      pollTryOnJob(data.jobId, session.sessionToken, Date.now());
    } catch (err) {
      setGenerating(false);
      setErrorMsg(err instanceof Error ? err.message : 'Virtual Try-On request failed.');
    }
  };

  const handleDownloadResult = () => {
    if (!result) return;
    const link = document.createElement('a');
    const safeSlug = (selectedProduct?.slug || 'stylesindia-tryon').replace(/[^a-z0-9-_]/gi, '-');
    const ext = result.mimeType.includes('jpeg') ? 'jpg' : result.mimeType.includes('webp') ? 'webp' : 'png';
    link.href = result.imageUrl;
    link.download = `${safeSlug}-virtual-tryon.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleAddToBag = async () => {
    if (!selectedProduct) return;
    const defaultSize =
      selectedProduct.categorySlug === 'kids-jodhpuri-suits' ? KIDS_SIZES[2] : LADIES_CUTS[0];
    await addToCart(
      selectedProduct,
      selectedColor || selectedProduct.colors[0] || 'Ivory',
      selectedSize || defaultSize,
      1
    );
  };

  const sizeOptions =
    selectedProduct?.categorySlug === 'kids-jodhpuri-suits' ? KIDS_SIZES : LADIES_CUTS;

  return (
    <>
      {/* Persistent Floating "Virtual Try-On" Button (bottom-right above assistant dock) */}
      <motion.button
        type="button"
        onClick={() => openTryOn(tryOnProductId || undefined)}
        initial={{ opacity: 0, y: 18, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        whileHover={{ y: -2, scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        transition={{ duration: 0.35, ease: ATELIER_EASE }}
        aria-label="Open AI Virtual Try-On"
        className="atelier-cta-sheen fixed bottom-[68px] right-4 z-40 h-11 px-4 rounded-full bg-gradient-to-r from-[#2C1E18] via-[#412A22] to-[#2C1E18] text-[#FAF7F2] border border-[#B89352] shadow-[0_10px_28px_-8px_rgba(44,30,24,0.55)] hover:shadow-[0_14px_32px_-8px_rgba(122,35,49,0.55)] hover:border-[#E6DCCE] transition-all flex items-center gap-2 text-xs font-medium tracking-wide whitespace-nowrap"
      >
        <span className="relative flex items-center justify-center w-6 h-6 rounded-full bg-[#B89352]/20 border border-[#B89352]/60 text-[#E6DCCE]">
          <Shirt className="w-3.5 h-3.5" />
          <Sparkles className="w-2.5 h-2.5 text-[#B89352] absolute -top-1 -right-1" />
        </span>
        <span>Virtual Try-On</span>
      </motion.button>

      {/* Slide-Over Virtual Try-On Modal / Drawer */}
      <AnimatePresence>
        {tryOnOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="StylesIndia AI Virtual Try-On Studio"
          >
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setTryOnOpen(false)}
              className="fixed inset-0 bg-[#2C1E18]/55 backdrop-blur-[2px]"
            />

            {/* Side Panel */}
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.36, ease: ATELIER_EASE }}
              className="relative z-10 w-full max-w-[560px] h-full bg-[#FAF7F2] shadow-2xl border-l border-[#E6DCCE] flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="px-5 sm:px-6 py-4 bg-[#2C1E18] text-[#FAF7F2] flex items-center justify-between gap-3 shrink-0 border-b border-[#B89352]/40">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#B89352]/20 border border-[#B89352]/60 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#E6DCCE]" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-serif text-xl sm:text-2xl leading-none truncate">
                      Virtual Try-On Studio
                    </h2>
                    <p className="text-[11px] text-[#E6DCCE]/80 mt-1 truncate">
                      Private AI fitting room · StylesIndia Couture
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTryOnOpen(false)}
                  aria-label="Close Virtual Try-On"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[#E6DCCE] hover:text-white hover:bg-white/10 transition-colors shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
                {/* RESULT VIEW */}
                {result && photoPreviewUrl ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-[#B89352] font-medium">
                          AI Try-On Preview
                        </p>
                        <h3 className="font-serif text-xl text-[#2C1E18] leading-snug">
                          {result.productTitle}
                        </h3>
                      </div>
                      <div className="inline-flex rounded-full border border-[#E6DCCE] bg-white p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setCompareMode('slider')}
                          className={`px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors ${
                            compareMode === 'slider'
                              ? 'bg-[#2C1E18] text-white'
                              : 'text-[#6B584C] hover:text-[#2C1E18]'
                          }`}
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          <span>Slider</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCompareMode('side-by-side')}
                          className={`px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors ${
                            compareMode === 'side-by-side'
                              ? 'bg-[#2C1E18] text-white'
                              : 'text-[#6B584C] hover:text-[#2C1E18]'
                          }`}
                        >
                          <Columns2 className="w-3 h-3" />
                          <span>Split</span>
                        </button>
                      </div>
                    </div>

                    {compareMode === 'slider' ? (
                      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#E6DCCE] bg-[#F3ECE1] select-none">
                        {/* Generated Result Base */}
                        <img
                          src={result.imageUrl}
                          alt={`AI Virtual Try-On wearing ${result.productTitle}`}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        {/* Original Clipped Overlay */}
                        <div
                          className="absolute inset-0 overflow-hidden"
                          style={{ width: `${sliderPos}%` }}
                        >
                          <img
                            src={photoPreviewUrl}
                            alt="Your original uploaded photo"
                            className="absolute inset-0 h-full w-full object-cover max-w-none"
                            style={{ width: `${sliderPos > 0 ? (100 / sliderPos) * 100 : 100}%` }}
                          />
                        </div>
                        {/* Labels */}
                        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#2C1E18]/75 text-white text-[10px] tracking-wide uppercase">
                          Original
                        </span>
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#7A2331]/85 text-white text-[10px] tracking-wide uppercase">
                          Try-On
                        </span>
                        {/* Divider Line */}
                        <div
                          className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)] pointer-events-none"
                          style={{ left: `${sliderPos}%` }}
                        >
                          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white text-[#2C1E18] shadow-md flex items-center justify-center text-xs font-semibold">
                            ↔
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sliderPos}
                          onChange={(e) => setSliderPos(Number(e.target.value))}
                          aria-label="Compare original photo and AI try-on result"
                          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                        />
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#E6DCCE] bg-[#F3ECE1]">
                            <img
                              src={photoPreviewUrl}
                              alt="Original photo"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[11px] text-center text-[#6B584C]">Original Photo</p>
                        </div>
                        <div className="space-y-1.5">
                          <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#B89352] bg-[#F3ECE1]">
                            <img
                              src={result.imageUrl}
                              alt={`Try-on wearing ${result.productTitle}`}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[11px] text-center text-[#7A2331] font-medium">
                            AI Try-On
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Result Actions */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={handleDownloadResult}
                        className="h-10 rounded-full border border-[#2C1E18] text-[#2C1E18] text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#2C1E18] hover:text-white transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Image</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleGenerateTryOn()}
                        className="h-10 rounded-full border border-[#E6DCCE] bg-white text-[#2C1E18] text-xs font-medium flex items-center justify-center gap-1.5 hover:border-[#7A2331] hover:text-[#7A2331] transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Generate Again</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleAddToBag()}
                      className="atelier-cta-sheen w-full h-11 rounded-full bg-[#7A2331] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#5F1924] transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>
                        Add to Cart — {selectedProduct ? formatINR(selectedProduct.sellingPrice) : ''}
                      </span>
                    </button>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setResult(null)}
                        className="flex-1 h-10 rounded-full bg-[#F3ECE1] text-[#2C1E18] text-xs font-medium hover:bg-[#E6DCCE] transition-colors"
                      >
                        Try Another Outfit
                      </button>
                      <button
                        type="button"
                        onClick={() => setTryOnOpen(false)}
                        className="flex-1 h-10 rounded-full border border-[#E6DCCE] text-[#6B584C] text-xs font-medium hover:text-[#2C1E18] hover:border-[#2C1E18] transition-colors"
                      >
                        Continue Shopping
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* STEP 1: PHOTO UPLOAD / CAMERA */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] uppercase tracking-[0.18em] text-[#B89352] font-medium">
                            Step 1
                          </p>
                          <h3 className="font-serif text-xl text-[#2C1E18]">Your Photograph</h3>
                        </div>
                        {photoPreviewUrl && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="px-3 py-1.5 rounded-full border border-[#E6DCCE] bg-white text-[11px] font-medium text-[#2C1E18] hover:border-[#7A2331] hover:text-[#7A2331] transition-colors flex items-center gap-1"
                            >
                              <Upload className="w-3 h-3" />
                              <span>Replace</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemovePhoto()}
                              className="px-3 py-1.5 rounded-full border border-[#7A2331]/30 bg-white text-[11px] font-medium text-[#7A2331] hover:bg-[#7A2331] hover:text-white transition-colors flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => void handleFileChange(e.target.files?.[0])}
                      />

                      {cameraActive ? (
                        <div className="space-y-2.5">
                          <div className="relative aspect-[3/4] max-h-[360px] w-full mx-auto rounded-xl overflow-hidden bg-[#2C1E18] border border-[#B89352]/60">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className={`w-full h-full object-cover ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''}`}
                            />
                            <div className="absolute inset-x-4 bottom-3 flex items-center justify-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  void startCamera(cameraFacing === 'user' ? 'environment' : 'user')
                                }
                                aria-label="Switch camera"
                                className="w-10 h-10 rounded-full bg-white/90 text-[#2C1E18] flex items-center justify-center shadow"
                              >
                                <SwitchCamera className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleCaptureFrame()}
                                className="px-5 h-10 rounded-full bg-[#7A2331] text-white text-xs font-medium shadow-lg hover:bg-[#5F1924]"
                              >
                                Capture Photo
                              </button>
                              <button
                                type="button"
                                onClick={stopCamera}
                                aria-label="Cancel camera"
                                className="w-10 h-10 rounded-full bg-white/90 text-[#2C1E18] flex items-center justify-center shadow"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : photoPreviewUrl ? (
                        <div className="flex gap-4 items-start bg-white border border-[#E6DCCE] rounded-xl p-3">
                          <div className="w-24 sm:w-28 aspect-[3/4] rounded-lg overflow-hidden bg-[#F3ECE1] border border-[#E6DCCE] shrink-0">
                            <img
                              src={photoPreviewUrl}
                              alt="Uploaded try-on preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-2 py-1">
                            <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-medium">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>Photo ready for session</span>
                            </div>
                            {photoFileInfo && (
                              <p className="text-[11px] text-[#6B584C] truncate">
                                {photoFileInfo.label} · {photoFileInfo.sizeKb} KB (optimized)
                              </p>
                            )}
                            <p className="text-[11px] text-[#6B584C] leading-relaxed">
                              Switch outfits below anytime without re-uploading your photograph.
                            </p>
                            <button
                              type="button"
                              onClick={() => void startCamera(cameraFacing)}
                              className="text-[11px] text-[#7A2331] font-medium hover:underline inline-flex items-center gap-1"
                            >
                              <Camera className="w-3 h-3" />
                              <span>Retake with Camera</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            void handleFileChange(e.dataTransfer.files?.[0]);
                          }}
                          className="border-2 border-dashed border-[#B89352]/55 bg-white/80 rounded-xl p-5 text-center space-y-3"
                        >
                          <div className="w-12 h-12 rounded-full bg-[#F3ECE1] text-[#7A2331] mx-auto flex items-center justify-center">
                            <ImagePlus className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[#2C1E18]">
                              Upload a clear full-body photograph
                            </p>
                            <p className="text-[11px] text-[#6B584C] mt-1">
                              JPG, JPEG, PNG or WEBP · Max 5 MB · Drag &amp; drop supported
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              className="px-4 h-9 rounded-full bg-[#7A2331] text-white text-xs font-medium hover:bg-[#5F1924] transition-colors inline-flex items-center gap-1.5"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>Upload Photo</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void startCamera('user')}
                              className="px-4 h-9 rounded-full border border-[#2C1E18] text-[#2C1E18] text-xs font-medium hover:bg-[#2C1E18] hover:text-white transition-colors inline-flex items-center gap-1.5"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>Use Camera</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {cameraError && (
                        <p className="text-xs text-[#7A2331] bg-[#7A2331]/8 border border-[#7A2331]/25 rounded-lg px-3 py-2">
                          {cameraError}
                        </p>
                      )}

                      {/* Photo Guidelines */}
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-[#6B584C]">
                        <div className="bg-[#F3ECE1]/65 rounded-lg px-2.5 py-1.5">
                          ✓ Stand straight facing camera
                        </div>
                        <div className="bg-[#F3ECE1]/65 rounded-lg px-2.5 py-1.5">
                          ✓ Good, even natural lighting
                        </div>
                        <div className="bg-[#F3ECE1]/65 rounded-lg px-2.5 py-1.5">
                          ✓ Full-body or 3/4 view works best
                        </div>
                        <div className="bg-[#F3ECE1]/65 rounded-lg px-2.5 py-1.5">
                          ✓ Plain background, no obstructions
                        </div>
                      </div>

                      {/* Privacy Consent Checkbox */}
                      <label className="flex items-start gap-2.5 bg-[#FBF9F5] border border-[#E6DCCE] rounded-xl p-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consentAccepted}
                          onChange={(e) => setConsentAccepted(e.target.checked)}
                          className="mt-0.5 accent-[#7A2331]"
                        />
                        <span className="text-[11px] text-[#6B584C] leading-relaxed">
                          <span className="font-medium text-[#2C1E18] inline-flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#7A2331]" />
                            Private &amp; Temporary Processing:
                          </span>{' '}
                          I consent to temporarily processing my photo for StylesIndia Virtual Try-On.
                          My photo is never public, never saved to my account, and auto-deletes within{' '}
                          {statusInfo?.photoTtlMinutes || 20} minutes (or immediately via Delete).
                        </span>
                      </label>
                    </section>

                    {/* STEP 2: PRODUCT SELECTION */}
                    <section className="space-y-3 border-t border-[#E6DCCE] pt-5">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.18em] text-[#B89352] font-medium">
                          Step 2
                        </p>
                        <h3 className="font-serif text-xl text-[#2C1E18]">Select StylesIndia Outfit</h3>
                      </div>

                      {/* Active Selected Product Card */}
                      {selectedProduct && (
                        <div className="bg-white border border-[#B89352]/70 rounded-xl p-3 flex gap-3.5 items-start">
                          <div className="w-18 sm:w-20 aspect-[3/4] rounded-lg overflow-hidden bg-[#F3ECE1] shrink-0">
                            <SmartImage
                              src={selectedProduct.images[0]}
                              alt={selectedProduct.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-2">
                            <div>
                              <p className="text-[10px] uppercase tracking-wider text-[#B89352]">
                                {selectedProduct.categorySlug === 'kids-jodhpuri-suits'
                                  ? "Kids' Jodhpuri"
                                  : "Ladies' Unstitched"}
                              </p>
                              <h4 className="font-serif text-base text-[#2C1E18] leading-snug line-clamp-2">
                                {selectedProduct.title}
                              </h4>
                              <p className="text-xs font-semibold text-[#2C1E18] mt-0.5 tabular-nums">
                                {formatINR(selectedProduct.sellingPrice)}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {selectedProduct.colors.slice(0, 3).map((color) => (
                                <button
                                  key={color}
                                  type="button"
                                  onClick={() => setSelectedColor(color)}
                                  className={`px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                                    selectedColor === color
                                      ? 'border-[#7A2331] bg-[#7A2331]/10 text-[#2C1E18] font-medium'
                                      : 'border-[#E6DCCE] text-[#6B584C]'
                                  }`}
                                >
                                  {color}
                                </button>
                              ))}
                            </div>
                            <select
                              value={selectedSize}
                              onChange={(e) => setSelectedSize(e.target.value)}
                              aria-label="Select size or cut"
                              className="w-full bg-[#FAF7F2] border border-[#E6DCCE] rounded-lg px-2 py-1 text-[11px] text-[#2C1E18]"
                            >
                              {sizeOptions.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      {/* Search & Filter Catalogue Switcher */}
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-[#6B584C] absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={catalogSearch}
                            onChange={(e) => setCatalogSearch(e.target.value)}
                            placeholder="Search suits, colors, fabrics..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white border border-[#E6DCCE] text-xs text-[#2C1E18]"
                          />
                        </div>
                        <select
                          value={catalogFilter}
                          onChange={(e) => setCatalogFilter(e.target.value as typeof catalogFilter)}
                          aria-label="Filter outfits by category"
                          className="rounded-full bg-white border border-[#E6DCCE] px-3 py-1.5 text-[11px] text-[#2C1E18]"
                        >
                          <option value="all">All</option>
                          <option value="ladies-unstitched-suits">Ladies</option>
                          <option value="kids-jodhpuri-suits">Kids</option>
                        </select>
                      </div>

                      <div className="flex gap-2.5 overflow-x-auto pb-1.5 -mx-1 px-1">
                        {filteredProducts.map((p) => {
                          const isSelected = selectedProduct?.id === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setTryOnProductId(p.id);
                                setResult(null);
                                setAnalysisResult(null);
                                setErrorMsg(null);
                              }}
                              className={`shrink-0 w-[92px] text-left rounded-lg overflow-hidden border transition-all bg-white ${
                                isSelected
                                  ? 'border-[#7A2331] ring-2 ring-[#7A2331]/25'
                                  : 'border-[#E6DCCE] hover:border-[#B89352]'
                              }`}
                            >
                              <div className="aspect-[3/4] bg-[#F3ECE1] overflow-hidden">
                                <SmartImage
                                  src={p.images[0]}
                                  alt={p.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <p className="p-1.5 text-[10px] leading-tight text-[#2C1E18] line-clamp-2">
                                {p.title}
                              </p>
                            </button>
                          );
                        })}
                        {filteredProducts.length === 0 && (
                          <p className="text-xs text-[#6B584C] py-4">No matching products found.</p>
                        )}
                      </div>
                    </section>

                    {/* PROCESSING ANIMATION */}
                    {generating && (
                      <div className="bg-[#2C1E18] text-[#FAF7F2] rounded-xl p-5 space-y-3 border border-[#B89352]/50">
                        <div className="flex items-center gap-3">
                          <Loader2 className="w-5 h-5 animate-spin text-[#B89352] shrink-0" />
                          <div>
                            <p className="font-serif text-lg leading-none">
                              Crafting Your Virtual Try-On...
                            </p>
                            <p className="text-xs text-[#E6DCCE]/85 mt-1">{stageMessage}</p>
                          </div>
                        </div>
                        <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-gradient-to-r from-[#B89352] via-[#E6DCCE] to-[#B89352]"
                            initial={{ x: '-100%' }}
                            animate={{ x: '100%' }}
                            transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
                            style={{ width: '55%' }}
                          />
                        </div>
                        <p className="text-[11px] text-[#E6DCCE]/70">
                          Usually completes in 15–35 seconds. You can safely browse while it renders.
                        </p>
                      </div>
                    )}

                    {/* ERROR / SETUP NOTICE */}
                    {errorMsg && (
                      <div className="rounded-xl border border-[#7A2331]/35 bg-[#7A2331]/6 p-4 space-y-2">
                        <div className="flex items-start gap-2 text-xs text-[#7A2331]">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{errorMsg}</span>
                        </div>
                        {showSetupDetails && (
                          <div className="bg-white border border-[#E6DCCE] rounded-lg p-3 space-y-1.5 text-[11px] text-[#2C1E18]">
                            <p className="font-semibold">
                              Backend Try-On API Credentials (set any one on your server):
                            </p>
                            <ul className="space-y-1 text-[#6B584C] list-disc list-inside">
                              <li>
                                <code className="font-mono text-[#7A2331]">FASHN_API_KEY</code> — FASHN AI
                                tryon-v1.6 (recommended)
                              </li>
                              <li>
                                <code className="font-mono text-[#7A2331]">FAL_KEY</code> — fal.ai FASHN
                                tryon-v1.6
                              </li>
                              <li>
                                <code className="font-mono text-[#7A2331]">REPLICATE_API_TOKEN</code> —
                                Replicate IDM-VTON
                              </li>
                            </ul>
                            <p className="text-[10px] text-[#6B584C] pt-1">
                              Add your key to Settings → Secrets (or Hostinger <code className="font-mono">.env</code>)
                              and restart the server. No frontend changes needed.
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* LIVE AI PHOTO READINESS & STYLING CHECK RESULT */}
                    {analysisResult && (
                      <div className="bg-white border border-[#B89352]/60 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] uppercase tracking-[0.16em] text-[#B89352] font-medium inline-flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>AI Photo &amp; Styling Check</span>
                          </p>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#F3ECE1] text-[#2C1E18] border border-[#E6DCCE]">
                            {analysisResult.readinessScore}
                          </span>
                        </div>
                        <p className="text-xs text-[#2C1E18] leading-relaxed">
                          {analysisResult.summary}
                        </p>
                        {analysisResult.framingNotes.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-[#2C1E18]">Photo Framing Notes:</p>
                            <ul className="text-[11px] text-[#6B584C] space-y-1 list-disc list-inside">
                              {analysisResult.framingNotes.map((n, i) => (
                                <li key={i}>{n}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {analysisResult.stylingTips.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-[#2C1E18]">
                              Styling Notes for This Outfit:
                            </p>
                            <ul className="text-[11px] text-[#6B584C] space-y-1 list-disc list-inside">
                              {analysisResult.stylingTips.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Sticky Footer Actions (only on setup view) */}
              {!result && (
                <div className="px-5 sm:px-6 py-4 bg-[#FBF9F5] border-t border-[#E6DCCE] space-y-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={generating || uploadingPhoto}
                    onClick={() => void handleGenerateTryOn()}
                    className="atelier-cta-sheen w-full h-11 rounded-full bg-[#7A2331] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#5F1924] transition-colors disabled:opacity-60"
                  >
                    {generating || uploadingPhoto ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{uploadingPhoto ? 'Securing Photo...' : 'Generating Try-On...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Try-On</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={analyzing || uploadingPhoto || generating}
                      onClick={() => void handleAnalyzePhoto()}
                      className="flex-1 h-9 rounded-full border border-[#2C1E18]/30 bg-white text-[#2C1E18] text-[11px] font-medium hover:border-[#7A2331] hover:text-[#7A2331] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Analyzing...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#B89352]" />
                          <span>AI Photo &amp; Styling Check</span>
                        </>
                      )}
                    </button>
                    {selectedProduct && (
                      <button
                        type="button"
                        onClick={() => void handleAddToBag()}
                        className="h-9 px-4 rounded-full bg-[#F3ECE1] text-[#2C1E18] text-[11px] font-medium hover:bg-[#E6DCCE] transition-colors inline-flex items-center gap-1.5 shrink-0"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Add to Bag</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
