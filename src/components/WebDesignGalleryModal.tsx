import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FolderOpen,
  LayoutTemplate,
  Monitor,
  RotateCcw,
  Smartphone,
  X,
} from 'lucide-react';
import type { WebCarouselPage, WebPageDesignStyleId } from '../types/webCarousel';
import {
  DEFAULT_WEB_DESIGN_THEME,
  WEB_PAGE_DESIGN_STYLES,
  buildSampleShowcasePreviewPage,
  getWebPageDesignTheme,
  type WebPageDesignTheme,
} from '../utils/webDesignStyles';
import WebCarouselPageView from './WebCarouselPageView';

interface WebDesignGalleryModalProps {
  isOpen: boolean;
  page: WebCarouselPage;
  isApplying?: boolean;
  onClose: () => void;
  onApplyDesign: (styleId: WebPageDesignStyleId) => Promise<void> | void;
  onRestorePreviousDesign: () => Promise<void> | void;
}

/* ============================================================================
 * 10 INDEPENDENT MINIATURE LAYOUT THUMBNAILS (Each Matches Its Real Structure)
 * ============================================================================ */

function ModernMinimalThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="centered_minimal"
      style={{ backgroundColor: '#FFFFFF', color: theme.inkColor, fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-zinc-200 flex flex-col items-center px-3 pt-1.5 pb-1 select-none"
    >
      <div className="w-full border-b border-zinc-100 pb-1 flex items-center justify-between text-[4.5px] uppercase tracking-[0.2em] text-zinc-500">
        <span>Minimal</span>
        <span>Overview · Film · Craft</span>
      </div>
      <div style={{ fontFamily: theme.headingFont }} className="text-[10px] font-semibold tracking-tight text-center mt-1">
        Form &amp; Pure Whitespace
      </div>
      <div className="flex gap-1 mt-1">
        <span className="px-1.5 py-0.5 bg-zinc-900 text-white text-[4.5px] font-bold rounded-[3px]">BUY NOW</span>
        <span className="px-1.5 py-0.5 border border-zinc-300 text-zinc-800 text-[4.5px] font-bold rounded-[3px]">MODELS</span>
      </div>
      <div className="w-[82%] flex-1 mt-1 rounded-[4px] overflow-hidden border border-zinc-200">
        <img src={theme.sampleHeroImage} alt="Modern Minimal layout preview" className="w-full h-full object-cover" />
      </div>
      <div className="w-full border-t border-zinc-100 mt-1 pt-0.5 text-center text-[4px] tracking-widest text-zinc-400">
        MINIMAL ATELIER FOOTER
      </div>
    </div>
  );
}

function PremiumLuxuryThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="obsidian_atelier_split"
      style={{ backgroundColor: '#FAF7F2', color: '#1C1917', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-[#D6C9B3] flex flex-col select-none"
    >
      <div className="bg-[#161310] text-[#D4A762] px-2.5 py-1 border-b border-[#8C6226]/30 flex items-center justify-between text-[4.5px] uppercase tracking-[0.2em]">
        <span>Atelier</span>
        <span>Models</span>
      </div>
      <div className="grid grid-cols-12 h-[56%] bg-[#161310] text-[#FAF7F2]">
        <div className="col-span-5 p-2 flex flex-col justify-between">
          <div>
            <div style={{ fontFamily: theme.headingFont }} className="text-[9.5px] font-bold leading-tight">
              Obsidian Heritage
            </div>
          </div>
          <span className="px-1.5 py-0.5 bg-[#8C6226] text-white text-[4.5px] font-bold w-fit">BUY NOW</span>
        </div>
        <div className="col-span-7 relative overflow-hidden">
          <img src={theme.sampleHeroImage} alt="Premium Luxury layout preview" className="w-full h-full object-cover" />
        </div>
      </div>
      <div className="flex-1 px-2.5 py-1 grid grid-cols-12 gap-2 items-center bg-[#FAF7F2]">
        <div style={{ fontFamily: theme.headingFont }} className="col-span-5 text-[7.5px] font-bold">
          Crafted Tone
        </div>
        <div className="col-span-7 h-1 bg-stone-400/40 w-full" />
      </div>
      <div className="bg-[#161310] text-[#D4A762] px-2.5 py-0.5 text-[4px] uppercase tracking-[0.22em] flex justify-between">
        <span>Maison Footer</span>
        <span>Acquire</span>
      </div>
    </div>
  );
}

function EditorialMagazineThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="editorial_broadsheet"
      style={{ backgroundColor: '#FBF9F5', color: '#111827', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-[#D6CFC2] px-2.5 py-1 flex flex-col select-none"
    >
      <div className="border-y border-[#111827] py-0.5 flex items-center justify-between text-[5px] uppercase tracking-widest mb-1">
        <span className="text-[#991B1B] font-bold">Issue</span>
        <span style={{ fontFamily: theme.headingFont }} className="italic font-bold normal-case text-[7px]">
          Broadsheet
        </span>
        <span>01</span>
      </div>
      <div className="grid grid-cols-12 gap-2 flex-1 min-h-0">
        <div className="col-span-4 border-r border-[#D6CFC2] pr-1.5 flex flex-col justify-between">
          <div>
            <div style={{ fontFamily: theme.headingFont }} className="text-[9.5px] font-bold leading-none">
              The New Silhouette
            </div>
            <div className="w-5 border-t border-[#991B1B] my-1" />
            <div className="h-1 bg-slate-500/40 w-full mb-0.5" />
          </div>
          <span className="px-1 py-0.5 bg-[#991B1B] text-white text-[4.5px] font-bold w-fit">BUY NOW</span>
        </div>
        <div className="col-span-8 flex flex-col gap-1 min-h-0">
          <div className="flex-1 overflow-hidden border border-[#D6CFC2]">
            <img src={theme.sampleHeroImage} alt="Editorial Magazine layout preview" className="w-full h-full object-cover object-top" />
          </div>
        </div>
      </div>
      <div className="border-t-2 border-[#111827] mt-1 pt-0.5 flex justify-between text-[4px] uppercase tracking-wider text-slate-600">
        <span>Colophon</span>
        <span>Index · Lineup</span>
      </div>
    </div>
  );
}

function ModernTechnologyThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="tech_command_bento"
      style={{ backgroundColor: '#090D16', color: '#F8FAFC', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-slate-800 p-2 flex flex-col justify-between gap-1 select-none"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-1 text-[4.5px] font-mono text-sky-400">
        <span>SYS · NAVIGATION</span>
        <span>LINEUP</span>
      </div>
      <div className="grid grid-cols-12 gap-2 items-center flex-1 min-h-0">
        <div className="col-span-6 space-y-1">
          <span style={{ fontFamily: theme.monoFont }} className="inline-block px-1 py-0.5 text-[4.5px] text-sky-300 border border-sky-400/30 bg-sky-500/10 rounded">
            01 · SYSTEM
          </span>
          <div style={{ fontFamily: theme.headingFont }} className="text-[9.5px] font-bold leading-tight">
            Acoustic Horizon
          </div>
          <div className="flex gap-1 pt-0.5">
            <span className="px-1.5 py-0.5 rounded bg-[#0284C7] text-white text-[4.5px] font-bold">BUY NOW</span>
            <span className="px-1 py-0.5 rounded border border-slate-700 text-slate-300 text-[4.5px]">MODELS</span>
          </div>
        </div>
        <div className="col-span-6 h-full rounded-md border border-slate-700 bg-slate-900 p-1 overflow-hidden">
          <img src={theme.sampleHeroImage} alt="Modern Technology layout preview" className="w-full h-full object-cover rounded-[3px]" />
        </div>
      </div>
      <div className="grid grid-cols-12 gap-1.5 h-[22%]">
        <div className="col-span-8 rounded border border-slate-800 bg-slate-900/90 px-1.5 flex items-center text-[4.5px] font-mono text-sky-400">
          BENTO SPEC &amp; FILM FOOTER
        </div>
        <div className="col-span-4 rounded border border-slate-800 bg-slate-900/90 overflow-hidden">
          <img src={theme.sampleSecondaryImage} alt="Tech detail" className="w-full h-full object-cover opacity-80" />
        </div>
      </div>
    </div>
  );
}

function BoldCreativeThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="brutalist_offset"
      style={{ backgroundColor: '#FAFAFA', color: '#09090B', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-zinc-900 p-2 flex flex-col justify-between select-none"
    >
      <div className="flex items-center justify-between border-b border-zinc-900 pb-0.5">
        <span className="bg-zinc-900 text-white px-1 py-0.5 text-[4.5px] font-black uppercase">Studio</span>
        <span className="bg-[#C2410C] text-white px-1 py-0.5 text-[4.5px] font-black">MODELS</span>
      </div>
      <div style={{ fontFamily: theme.headingFont }} className="text-[12px] font-extrabold leading-none tracking-tighter mt-0.5">
        NEXT DROP EDITION
      </div>
      <div className="grid grid-cols-12 gap-2 flex-1 min-h-0 mt-1 items-stretch">
        <div className="col-span-5 flex flex-col justify-between gap-1">
          <div className="bg-[#C2410C] text-white p-1 border border-zinc-900 shadow-[2px_2px_0_#09090B] text-[5.5px] font-bold leading-tight">
            Staggered Poster Flow
          </div>
          <div className="border border-zinc-900 bg-white px-1 py-0.5 text-[4.5px] font-black shadow-[2px_2px_0_#09090B]">
            <span className="text-[#C2410C]">BUY NOW</span>
          </div>
        </div>
        <div className="col-span-7 border-2 border-zinc-900 shadow-[2px_2px_0_#09090B] overflow-hidden">
          <img src={theme.sampleHeroImage} alt="Bold Creative layout preview" className="w-full h-full object-cover" />
        </div>
      </div>
    </div>
  );
}

function CleanBusinessThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="corporate_split"
      style={{ backgroundColor: '#FFFFFF', color: '#0F172A', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-slate-200 flex flex-col select-none"
    >
      <div className="bg-white border-b border-slate-200 px-2.5 py-0.5 flex items-center justify-between text-[4.5px] font-bold text-slate-700">
        <span className="text-[#1E40AF]">ENTERPRISE</span>
        <span>Overview · Briefing</span>
      </div>
      <div className="bg-[#F1F5F9] border-b border-slate-200 px-2.5 py-1.5 grid grid-cols-2 gap-2 items-center flex-1 min-h-0">
        <div className="space-y-1">
          <div style={{ fontFamily: theme.headingFont }} className="text-[9px] font-extrabold leading-tight">
            Precision Tools
          </div>
          <div className="flex gap-1">
            <span className="px-1.5 py-0.5 rounded bg-[#1E40AF] text-white text-[4.5px] font-bold">BUY NOW</span>
            <span className="px-1 py-0.5 rounded bg-white border border-slate-300 text-[4.5px] font-bold">MODELS</span>
          </div>
        </div>
        <div className="h-full rounded-md overflow-hidden border border-slate-300">
          <img src={theme.sampleHeroImage} alt="Clean Business layout preview" className="w-full h-full object-cover" />
        </div>
      </div>
      <div className="bg-[#0F172A] text-white px-2.5 py-0.5 flex justify-between text-[4px] uppercase tracking-wider">
        <span>Corporate Navigation</span>
        <span>Top</span>
      </div>
    </div>
  );
}

function FashionShowcaseThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="runway_lookbook"
      style={{ backgroundColor: '#F6F5F3', color: '#171717', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-neutral-300 flex flex-col select-none"
    >
      <div className="bg-[#F6F5F3] border-b border-neutral-300 px-2 py-0.5 flex justify-between text-[4.5px] uppercase tracking-[0.2em]">
        <span>Atelier</span>
        <span>Lookbook</span>
      </div>
      <div className="relative flex-1 overflow-hidden bg-neutral-900 text-white flex flex-col justify-end p-2">
        <img src={theme.sampleHeroImage} alt="Fashion Showcase layout preview" className="absolute inset-0 w-full h-full object-cover object-top" />
        <div className="relative z-10 flex items-end justify-between gap-2">
          <div style={{ fontFamily: theme.headingFont }} className="text-[10.5px] font-bold leading-none">
            Autumn Lookbook
          </div>
          <span className="px-1.5 py-0.5 bg-white text-black text-[4.5px] font-bold">EXPLORE</span>
        </div>
      </div>
      <div className="bg-[#171717] text-neutral-300 px-2 py-1 flex items-center justify-between text-[4.5px] uppercase tracking-widest">
        <span>Runway Colophon</span>
        <span>BUY NOW</span>
      </div>
    </div>
  );
}

function ProductShowcaseThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="product_spotlight"
      style={{ backgroundColor: '#0B0C14', color: '#F8FAFC', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-indigo-500/30 flex flex-col select-none"
    >
      <div className="bg-[#0B0C14] border-b border-indigo-500/25 px-2.5 py-0.5 flex justify-between text-[4.5px] font-bold text-slate-300">
        <span className="text-indigo-300">THEATER</span>
        <span>Models</span>
      </div>
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <img src={theme.sampleHeroImage} alt="Product Showcase theater hero preview" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C14] via-[#0B0C14]/35 to-black/20" />
        <div className="absolute bottom-1.5 left-2 right-2 flex items-end justify-between gap-2">
          <div style={{ fontFamily: theme.headingFont }} className="text-[9px] font-bold leading-tight text-white">
            Studio Pro X
          </div>
          <span className="px-1.5 py-0.5 rounded bg-[#4F46E5] text-white text-[4.5px] font-bold shrink-0">BUY NOW</span>
        </div>
      </div>
      <div className="bg-[#141627] border-t border-indigo-500/30 px-2 py-1 grid grid-cols-3 gap-1 h-[24%]">
        {[theme.sampleHeroImage, theme.sampleSecondaryImage, theme.samplePortraitImage].map((src, i) => (
          <div key={i} className="bg-black rounded border border-indigo-500/25 overflow-hidden">
            <img src={src} alt="Theater reel card" className="w-full h-full object-cover" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ModernMagazineThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="magazine_mosaic"
      style={{ backgroundColor: '#F9F8F6', color: '#1C1917', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-stone-300 p-1.5 flex flex-col gap-1 select-none"
    >
      <div className="border-b border-stone-300 pb-0.5 flex justify-between text-[4.5px] font-bold text-stone-700">
        <span className="text-[#B45309]">JOURNAL</span>
        <span>EDITIONS</span>
      </div>
      <div className="grid grid-cols-12 gap-1.5 flex-1 min-h-0">
        <div className="col-span-7 rounded overflow-hidden border border-stone-300">
          <img src={theme.sampleHeroImage} alt="Modern Magazine hero" className="w-full h-full object-cover" />
        </div>
        <div className="col-span-5 flex flex-col gap-1 min-h-0">
          <div className="flex-1 rounded bg-[#292524] text-[#FAFAF9] p-1 flex flex-col justify-between">
            <span className="text-[4.5px] uppercase text-amber-400 font-bold">Cover</span>
            <div style={{ fontFamily: theme.headingFont }} className="text-[7.5px] font-semibold leading-tight">
              Living Objects
            </div>
          </div>
          <div className="h-[34%] rounded bg-white border border-stone-300 p-0.5 grid grid-cols-12 gap-1 items-center">
            <img src={theme.sampleSecondaryImage} alt="Mosaic tile" className="col-span-4 h-full w-full object-cover rounded-[2px]" />
            <span className="col-span-8 px-1 py-0.5 rounded bg-[#B45309] text-white text-[4.5px] font-bold text-center">
              BUY NOW
            </span>
          </div>
        </div>
      </div>
      <div className="bg-[#292524] text-stone-200 px-1.5 py-0.5 rounded-[2px] flex justify-between text-[4px] uppercase">
        <span>Magazine Mosaic Grid</span>
        <span>Footer</span>
      </div>
    </div>
  );
}

function ElegantBrandThumb({ theme }: { theme: WebPageDesignTheme }) {
  return (
    <div
      data-design-thumbnail={theme.id}
      data-thumb-layout="pearl_arch_atelier"
      style={{ backgroundColor: '#FDFCFB', color: '#1E293B', fontFamily: theme.bodyFont }}
      className="w-full aspect-[16/10] overflow-hidden border border-[#DDE3E0] flex flex-col select-none"
    >
      <div className="border-b border-[#DDE3E0] px-2.5 py-0.5 flex justify-between text-[4.5px] font-bold text-[#0F766E]">
        <span>SIGNATURE</span>
        <span>CATALOG</span>
      </div>
      <div className="p-1.5 flex-1 min-h-0 flex flex-col items-center">
        <div className="w-full h-[54%] rounded overflow-hidden border border-[#DDE3E0]">
          <img src={theme.sampleHeroImage} alt="Elegant Brand layout preview" className="w-full h-full object-cover" />
        </div>
        <div className="-mt-3 relative z-10 w-[84%] rounded bg-[#FDFCFB] border border-[#DDE3E0] px-2 py-1 text-center space-y-0.5">
          <div style={{ fontFamily: theme.headingFont }} className="text-[8.5px] font-bold leading-tight">
            Timeless Presence
          </div>
          <div className="flex justify-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-[#0F766E] text-white text-[4.5px] font-bold">BUY NOW</span>
            <span className="px-1 py-0.5 rounded border border-slate-300 text-[4.5px] font-bold">MODELS</span>
          </div>
        </div>
      </div>
      <div className="bg-[#132A2E] text-emerald-200 px-2.5 py-0.5 text-[4px] uppercase tracking-widest text-center">
        Signature House Footer
      </div>
    </div>
  );
}

export function WebDesignStyleThumbnail({ theme }: { theme: WebPageDesignTheme }) {
  switch (theme.id) {
    case 'modern_minimal':
      return <ModernMinimalThumb theme={theme} />;
    case 'premium_luxury':
      return <PremiumLuxuryThumb theme={theme} />;
    case 'editorial_magazine':
      return <EditorialMagazineThumb theme={theme} />;
    case 'modern_technology':
      return <ModernTechnologyThumb theme={theme} />;
    case 'bold_creative':
      return <BoldCreativeThumb theme={theme} />;
    case 'clean_business':
      return <CleanBusinessThumb theme={theme} />;
    case 'fashion_showcase':
      return <FashionShowcaseThumb theme={theme} />;
    case 'product_showcase':
      return <ProductShowcaseThumb theme={theme} />;
    case 'modern_magazine':
      return <ModernMagazineThumb theme={theme} />;
    case 'elegant_brand':
      return <ElegantBrandThumb theme={theme} />;
    default:
      return <ModernMinimalThumb theme={theme} />;
  }
}

export default function WebDesignGalleryModal({
  isOpen,
  page,
  isApplying = false,
  onClose,
  onApplyDesign,
  onRestorePreviousDesign,
}: WebDesignGalleryModalProps) {
  const currentStyleId = page.designStyle || 'default';
  const currentTheme = useMemo(() => getWebPageDesignTheme(currentStyleId), [currentStyleId]);
  const previousStyleId = page.previousDesignStyle;
  const previousTheme = useMemo(
    () => (previousStyleId ? getWebPageDesignTheme(previousStyleId) : null),
    [previousStyleId]
  );

  const [focusedStyleId, setFocusedStyleId] = useState<WebPageDesignStyleId | null>(null);
  const [confirmPendingStyleId, setConfirmPendingStyleId] =
    useState<WebPageDesignStyleId | null>(null);
  const [confirmRestorePending, setConfirmRestorePending] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [previewContentMode, setPreviewContentMode] = useState<'page' | 'sample'>('sample');

  useEffect(() => {
    if (!isOpen) {
      setFocusedStyleId(null);
      setConfirmPendingStyleId(null);
      setConfirmRestorePending(false);
    } else {
      // Default to full-length identical demo content so all 10 architectures can be compared fairly top-to-bottom
      setPreviewContentMode('sample');
    }
  }, [isOpen, page.id]);

  const focusedTheme = focusedStyleId ? getWebPageDesignTheme(focusedStyleId) : null;
  const previewPageData = useMemo(() => {
    if (!focusedTheme) return page;
    return previewContentMode === 'sample'
      ? buildSampleShowcasePreviewPage(page, focusedTheme)
      : page;
  }, [focusedTheme, page, previewContentMode]);

  if (!isOpen) return null;

  const handleConfirmApply = async () => {
    if (!confirmPendingStyleId) return;
    await onApplyDesign(confirmPendingStyleId);
    setConfirmPendingStyleId(null);
    setFocusedStyleId(null);
  };

  const handleConfirmRestore = async () => {
    await onRestorePreviousDesign();
    setConfirmRestorePending(false);
    setFocusedStyleId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WEB DESIGN GALLERY"
      data-web-design-gallery-modal="true"
      className="fixed inset-0 z-[230] bg-slate-950/90 backdrop-blur-sm flex flex-col overflow-hidden"
    >
      {/* Top Gallery Bar */}
      <div className="bg-[#080d1a] border-b border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {focusedTheme ? (
            <button
              type="button"
              onClick={() => {
                setFocusedStyleId(null);
                setConfirmPendingStyleId(null);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Styles</span>
            </button>
          ) : (
            <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-300 shrink-0">
              <FolderOpen className="w-4 h-4" />
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-black text-white tracking-wide">WEB DESIGN GALLERY</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-semibold text-slate-300">{page.title}</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
              Active Layout: <strong className="text-indigo-300">{currentTheme.name}</strong> · Applying a layout preserves all photos, videos, text &amp; links.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {previousTheme && previousTheme.id !== currentStyleId && (
            <button
              type="button"
              onClick={() => setConfirmRestorePending(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
              <span>Restore Previous ({previousTheme.name})</span>
            </button>
          )}

          {currentStyleId !== 'default' && (!previousTheme || previousTheme.id !== 'default') && (
            <button
              type="button"
              onClick={() => setConfirmPendingStyleId('default')}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Standard</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Web Design Gallery"
            className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Confirmation Banner for Restore Previous Design */}
      {confirmRestorePending && previousTheme && (
        <div className="bg-amber-950/90 border-b border-amber-500/40 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-100 shrink-0">
          <span>
            Restore previous layout <strong>{previousTheme.name}</strong> on &ldquo;{page.title}&rdquo;? All page content and settings stay intact.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isApplying}
              onClick={() => void handleConfirmRestore()}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black cursor-pointer"
            >
              Confirm Restore
            </button>
            <button
              type="button"
              onClick={() => setConfirmRestorePending(false)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 text-slate-200 font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Banner for Applying Selected Style */}
      {confirmPendingStyleId && (
        <div
          data-apply-confirmation-bar="true"
          className="bg-indigo-950/95 border-b border-indigo-400/50 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-100 shrink-0"
        >
          <span>
            Apply <strong>{getWebPageDesignTheme(confirmPendingStyleId).name}</strong> layout to &ldquo;{page.title}&rdquo;? All uploaded photos, videos, headings, CTAs &amp; settings will adapt cleanly without deleting anything.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isApplying}
              onClick={() => void handleConfirmApply()}
              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isApplying ? 'Applying...' : 'Confirm & Apply Design'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmPendingStyleId(null)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-900 text-slate-200 font-bold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      {!focusedTheme ? (
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-6xl mx-auto space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                  Choose a Website Layout Template
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Each design uses an independent website hero arrangement, grid composition, and editorial structure. Tap any thumbnail to inspect Desktop &amp; Mobile views.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {WEB_PAGE_DESIGN_STYLES.length} distinct layout architectures
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {WEB_PAGE_DESIGN_STYLES.map((style) => {
                const isActive = currentStyleId === style.id;
                return (
                  <button
                    key={style.id}
                    type="button"
                    data-design-style-card={style.id}
                    onClick={() => {
                      setConfirmPendingStyleId(null);
                      setFocusedStyleId(style.id);
                    }}
                    className={`group text-left rounded-2xl overflow-hidden border transition cursor-pointer flex flex-col bg-[#0b1222] ${
                      isActive
                        ? 'border-indigo-400 ring-2 ring-indigo-500/40'
                        : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="p-2.5 bg-slate-950/80 border-b border-slate-800/80">
                      <div className="rounded-lg overflow-hidden shadow-md group-hover:scale-[1.01] transition-transform duration-200">
                        <WebDesignStyleThumbnail theme={style} />
                      </div>
                    </div>

                    <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-white truncate">
                            {style.name}
                          </span>
                          {isActive && (
                            <span className="text-[11px] font-bold text-indigo-300 shrink-0 inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>Applied</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5 font-medium">
                          {style.heroArrangement}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          <span>{style.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{style.sectionComposition}</span>
                        </div>
                      </div>

                      <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-800/80">
                        <div className="flex items-center gap-1.5" aria-hidden="true">
                          {style.swatches.map((hex) => (
                            <span
                              key={hex}
                              style={{ backgroundColor: hex }}
                              className="w-3.5 h-3.5 rounded-sm border border-white/20"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold text-indigo-300 group-hover:text-indigo-200">
                          Inspect Full Layout →
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* LARGER PREVIEW PANEL RENDERING THE REAL SELECTED LAYOUT COMPONENT */
        <div
          data-design-larger-preview={focusedTheme.id}
          className="flex-1 flex flex-col overflow-hidden"
        >
          <div className="bg-[#0b1222] border-b border-slate-800 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-white">
                  {focusedTheme.name}
                </h3>
                <span className="text-xs text-indigo-300 font-semibold">
                  · {focusedTheme.heroArrangement}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate max-w-2xl">
                {focusedTheme.previewSummary}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Toggle Between Full-Length Website Demo & Live Saved Page */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setPreviewContentMode('sample')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    previewContentMode === 'sample'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  <span>Full Website Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewContentMode('page')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    previewContentMode === 'page'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Your Existing Page</span>
                </button>
              </div>

              {/* Mobile / Desktop Responsive Toggle */}
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'desktop'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setConfirmPendingStyleId(focusedTheme.id)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-lg shadow-indigo-600/25 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>APPLY DESIGN</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-slate-900/90 p-3 sm:p-6">
            <div
              className={`mx-auto transition-all duration-200 overflow-hidden shadow-2xl border border-slate-700/80 ${
                previewViewport === 'mobile'
                  ? 'max-w-[390px] rounded-2xl'
                  : 'max-w-5xl rounded-xl'
              }`}
            >
              <WebCarouselPageView
                page={previewPageData}
                designStyleOverride={focusedTheme.id}
                onBack={() => setFocusedStyleId(null)}
                onNavigateToCatalog={() => setFocusedStyleId(null)}
              />
            </div>

            <div className="max-w-5xl mx-auto mt-5 pt-4 border-t border-slate-800 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              {[...WEB_PAGE_DESIGN_STYLES, DEFAULT_WEB_DESIGN_THEME].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setConfirmPendingStyleId(null);
                    setFocusedStyleId(s.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border transition cursor-pointer ${
                    focusedTheme.id === s.id
                      ? 'bg-indigo-600 border-indigo-400 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
