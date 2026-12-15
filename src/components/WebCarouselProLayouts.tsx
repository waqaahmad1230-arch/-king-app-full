import React from 'react';
import {
  ArrowRight,
  ChevronRight,
  Film,
  Sparkles,
} from 'lucide-react';
import type {
  WebPageSection,
  WebPhotoGallerySection,
  WebVideoTextSection,
} from '../types/webCarousel';
import {
  sanitizeWebLinkUrl,
  sanitizeWebMediaUrl,
} from '../utils/webCarousel';
import {
  BrandCoverSlideshowLayers,
  CollectionHighlightsBand,
  FullImageScreenSection,
  HeroCoverCtaButton,
  ImageSectionMedia,
  PromoBannerInner,
  SectionCtaControl,
  VideoPlayerViewport,
  WebsiteBottomFooter,
  WebsiteTopNavigation,
  getObjectPosClass,
  getSectionAnchorItems,
  scrollPageToSection,
  type WebPageLayoutRenderProps,
} from './WebCarouselLayouts';

/* ============================================================================
 * 11. ROYAL ATELIER — Sovereign Crest Header, Velvet-Crimson Twin-Column Stage,
 *     Arched Champagne Borders & Alternating Atelier Folio Bands
 * ============================================================================ */
export function RoyalAtelierLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="royal_atelier"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="royal_atelier" />

      {/* HERO: Velvet-Crimson Twin-Column Stage with Arched Gold-Framed Artwork */}
      <header className="w-full bg-[#1D0F14] text-[#FAF6F0] border-b border-[#9A6B27]/45">
        <div className="max-w-6xl mx-auto px-4 sm:px-10 py-10 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div data-reveal="text" className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.26em] text-[#E8D8C3]">
              <span className="w-7 h-px bg-[#9A6B27]" />
              <span>{cover.showCompanyName && cover.companyName ? cover.companyName : 'Royal Maison'}</span>
            </div>

            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                data-reveal-delay="1"
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                className="text-3xl sm:text-5xl lg:text-[3.25rem] leading-[1.06] text-[#FAF6F0] break-words"
              >
                {cover.heading}
              </h1>
            )}

            <div className="w-16 h-px bg-[#9A6B27]" />

            {cover.showSubtitle && cover.subtitle && (
              <p data-reveal="text" data-reveal-delay="2" className="text-sm sm:text-base text-[#E8D8C3]/90 leading-relaxed max-w-lg">
                {cover.subtitle}
              </p>
            )}

            <div data-reveal="text" data-reveal-delay="3" className="pt-2">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div
              data-reveal="hero-media"
              className="relative aspect-[4/5] max-h-[540px] w-full mx-auto rounded-t-[120px] rounded-b-lg p-2 border border-[#9A6B27]/55 bg-[#2A161D]"
            >
              <div className="relative w-full h-full rounded-t-[112px] rounded-b overflow-hidden border border-[#9A6B27]/35">
                <BrandCoverSlideshowLayers props={props} />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Alternating Warm Porcelain & Velvet Atelier Folios */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isVelvet = idx % 2 === 1;
          const bandBg = isVelvet ? '#1D0F14' : theme.canvasBg;
          const bandInk = isVelvet ? '#FAF6F0' : theme.inkColor;
          const bandMuted = isVelvet ? '#E8D8C3' : theme.mutedInkColor;

          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="royal_atelier" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section
                key={section.id}
                ref={(el) => { props.sectionRefs.current[section.id] = el; }}
                style={{ backgroundColor: bandBg, color: bandInk }}
                className="w-full py-12 sm:py-16 px-4 sm:px-10 border-b border-[#9A6B27]/25"
              >
                <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-4 space-y-2">
                    <div data-reveal="text" className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#9A6B27]">
                      Folio {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.eyebrow && (
                      <div data-reveal="text" style={{ color: bandMuted }} className="text-xs uppercase tracking-widest">
                        {section.eyebrow}
                      </div>
                    )}
                    <div className="w-10 h-px bg-[#9A6B27]" />
                  </div>
                  <div className="md:col-span-8 space-y-3.5">
                    {title && (
                      <h2 data-reveal="text" data-reveal-delay="1" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold leading-tight break-words">
                        {title}
                      </h2>
                    )}
                    {body && (
                      <p data-reveal="text" data-reveal-delay="2" style={{ color: bandMuted }} className="text-sm sm:text-base leading-loose whitespace-pre-line">
                        {body}
                      </p>
                    )}
                    {ctaText && (
                      <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                        <SectionCtaControl
                          href={ctaUrl}
                          label={ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                          className="min-h-[42px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section
                key={section.id}
                ref={(el) => { props.sectionRefs.current[section.id] = el; }}
                style={{ backgroundColor: bandBg, color: bandInk }}
                className="w-full py-12 sm:py-16 px-4 sm:px-10 border-b border-[#9A6B27]/25"
              >
                <div className="max-w-4xl mx-auto space-y-3 text-center">
                  <div className="p-2 rounded-t-[32px] rounded-b-md border border-[#9A6B27]/45">
                    <ImageSectionMedia section={section} variant="royal_atelier" radiusStyle={{ borderRadius: '24px 24px 4px 4px' }} />
                  </div>
                  {section.caption && (
                    <p data-reveal="text" style={{ color: bandMuted }} className="text-xs italic">{section.caption}</p>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo ? (section as WebVideoTextSection).layout !== 'video_right' : section.layout !== 'image_right';
            return (
              <section
                key={section.id}
                ref={(el) => { props.sectionRefs.current[section.id] = el; }}
                style={{ backgroundColor: bandBg, color: bandInk }}
                className="w-full py-12 sm:py-16 px-4 sm:px-10 border-b border-[#9A6B27]/25"
              >
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className={`lg:col-span-5 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="royal_atelier" radiusStyle={{ borderRadius: theme.radiusPx }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[4/5] max-w-md mx-auto w-full rounded-t-[90px] rounded-b-md overflow-hidden border border-[#9A6B27]/45">
                          <img src={safeImg} alt={section.heading || 'Atelier showcase'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-7 space-y-3.5">
                    <div className="w-8 h-px bg-[#9A6B27]" />
                    {section.heading && (
                      <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold leading-snug">
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p data-reveal="text" data-reveal-delay="1" style={{ color: bandMuted }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {!isVideo && section.ctaText && (
                      <div data-reveal="text" data-reveal-delay="2">
                        <SectionCtaControl
                          href={ctaUrl}
                          label={section.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                          className="min-h-[42px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bandBg, color: bandInk }}
                className="w-full py-12 px-4 sm:px-10 border-b border-[#9A6B27]/25"
              >
                <div className="max-w-5xl mx-auto space-y-3">
                  <VideoPlayerViewport props={props} section={section} variant="royal_atelier" radiusStyle={{ borderRadius: theme.radiusPx }} />
                  {(section.title || section.caption) && (
                    <div className="text-center space-y-1 pt-1">
                      {section.title && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-xl font-bold">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" style={{ color: bandMuted }} className="text-xs italic">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="royal_atelier"
                bandStyle={{ backgroundColor: bandBg, color: bandInk, borderBottom: '1px solid rgba(154,107,39,0.25)' }}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#1D0F14', color: '#FAF6F0' }} className="w-full py-12 border-y border-[#9A6B27]/50">
                <PromoBannerInner props={props} section={section} centered variant="royal_atelier" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor={bandInk} theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="royal_atelier" />
    </div>
  );
}

/* ============================================================================
 * 12. VOGUE STUDIO — Oversized Monochrome Masthead Above 8/4 Runway Spreads
 *     & Carmine Editorial Numerals
 * ============================================================================ */
export function VogueStudioLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="vogue_studio"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="vogue_studio" />

      {/* HERO: Giant Masthead Over 8/4 Asymmetric Runway Spread */}
      <header className="w-full border-b-2 border-[#0A0A0A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 pb-4 border-b border-neutral-300 text-center space-y-2">
          {cover.showCompanyName && cover.companyName && (
            <div data-reveal="text" className="text-[11px] font-bold uppercase tracking-[0.34em] text-[#BE123C]">
              {cover.companyName}
            </div>
          )}
          {cover.showHeading && cover.heading && (
            <h1
              data-reveal="text"
              data-reveal-delay="1"
              style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
              className="text-4xl sm:text-6xl lg:text-7xl leading-[0.95] text-[#0A0A0A] break-words"
            >
              {cover.heading}
            </h1>
          )}
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div data-reveal="hero-media" className="lg:col-span-8 relative aspect-[16/10] min-h-[280px] overflow-hidden border border-[#0A0A0A] bg-neutral-100">
            <BrandCoverSlideshowLayers props={props} />
          </div>
          <div className="lg:col-span-4 border-t-2 lg:border-t-0 lg:border-r border-neutral-300 bg-[#F9F8F6] p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <div data-reveal="text" className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#BE123C]">
                STUDIO EDITION · ISSUE 01
              </div>
              {cover.showSubtitle && cover.subtitle && (
                <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                  {cover.subtitle}
                </p>
              )}
            </div>
            <div data-reveal="text" data-reveal-delay="2" className="pt-2 border-t border-neutral-300">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: 3/9 & 8/4 High-Fashion Monochromatic Spreads */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isTinted = idx % 2 === 1;
          const bandBg = isTinted ? '#F5F4F2' : '#FFFFFF';
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="vogue_studio" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-16 px-4 sm:px-8 border-b border-neutral-300">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-baseline">
                  <div className="lg:col-span-3">
                    <span data-reveal="text" className="text-xs font-bold uppercase tracking-[0.26em] text-[#BE123C]">
                      NO. {String(idx + 1).padStart(2, '0')}
                    </span>
                    {section.eyebrow && <div className="text-[10px] uppercase tracking-widest text-neutral-500 mt-1">{section.eyebrow}</div>}
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    {title && <h2 data-reveal="text" data-reveal-delay="1" style={{ fontFamily: theme.headingFont }} className="text-3xl sm:text-5xl font-bold leading-none break-words">{title}</h2>}
                    {body && <p data-reveal="text" data-reveal-delay="2" style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-relaxed max-w-3xl whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                        <SectionCtaControl
                          href={ctaUrl}
                          label={ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: '#0A0A0A', color: '#FFFFFF', borderRadius: '0px' }}
                          className="min-h-[42px] px-5 py-2 text-xs font-bold uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-neutral-300">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                  <div className="lg:col-span-9">
                    <ImageSectionMedia section={section} variant="vogue_studio" radiusStyle={{ borderRadius: '0px' }} borderStyle={{ border: '1px solid #0A0A0A' }} />
                  </div>
                  <div className="lg:col-span-3 border-t border-[#BE123C] pt-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#BE123C]">LOOK {String(idx + 1).padStart(2, '0')}</div>
                    {section.caption && <p data-reveal="text" style={{ color: theme.mutedInkColor }} className="text-xs italic">{section.caption}</p>}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const flip = idx % 2 === 1;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8 border-b border-neutral-300">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-5 ${flip ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="vogue_studio" radiusStyle={{ borderRadius: '0px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[3/4] max-w-md mx-auto w-full overflow-hidden border border-[#0A0A0A]">
                          <img src={safeImg} alt={section.heading || 'Vogue feature'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-7 space-y-3 border-t-2 border-[#0A0A0A] pt-4">
                    <div data-reveal="text" className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#BE123C]">
                      EDITORIAL SPREAD {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.heading && <h3 data-reveal="text" data-reveal-delay="1" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold leading-tight">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="2" style={{ color: theme.mutedInkColor }} className="text-sm leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <div data-reveal="text" data-reveal-delay="3">
                        <SectionCtaControl
                          href={ctaUrl}
                          label={section.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: '#BE123C', color: '#FFFFFF', borderRadius: '0px' }}
                          className="min-h-[42px] px-5 py-2 text-xs font-bold uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-neutral-300">
                <div className="max-w-6xl mx-auto space-y-3">
                  <VideoPlayerViewport props={props} section={section} variant="vogue_studio" radiusStyle={{ borderRadius: '0px' }} />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
                      {section.title && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl font-bold">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" style={{ color: theme.mutedInkColor }} className="text-xs italic">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="vogue_studio" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #D4D4D4' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#0A0A0A', color: '#FFFFFF' }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="vogue_studio" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor={theme.inkColor} theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#FFFFFF" textColor="#0A0A0A" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="vogue_studio" />
    </div>
  );
}

/* ============================================================================
 * 13. CINEMA PRO — Anamorphic 21:9 Projection Frame + Dark Auditorium &
 *     Amber Timecode Scene Rail
 * ============================================================================ */
export function CinemaProLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="cinema_pro"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="cinema_pro" />

      {/* HERO: Widescreen 21:9 Cinema Projection Stage + Marquee Dock */}
      <header className="w-full bg-[#070709] border-b border-zinc-800 px-3 sm:px-8 pt-6 pb-10">
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.22em] text-amber-400 px-1">
            <span>2.39:1 ANAMORPHIC PRESENTATION</span>
            <span className="text-zinc-400">{cover.showCompanyName && cover.companyName ? cover.companyName : 'DIRECTOR CUT'}</span>
          </div>

          <div
            data-reveal="hero-media"
            className="relative w-full aspect-[21/9] min-h-[220px] sm:min-h-[360px] border-y-2 border-amber-500/50 bg-black overflow-hidden"
          >
            <BrandCoverSlideshowLayers props={props} />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center pt-1">
            <div className="lg:col-span-8 space-y-2">
              {cover.showHeading && cover.heading && (
                <h1
                  data-reveal="text"
                  style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                  className="text-2xl sm:text-4xl lg:text-5xl text-white leading-tight break-words"
                >
                  {cover.heading}
                </h1>
              )}
              {cover.showSubtitle && cover.subtitle && (
                <p data-reveal="text" data-reveal-delay="1" className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
                  {cover.subtitle}
                </p>
              )}
            </div>
            <div data-reveal="text" data-reveal-delay="2" className="lg:col-span-4 lg:flex lg:justify-end">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Scene-Numbered Cinema Reel & Director Marginalia */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#101014' : '#070709';
          const sceneCode = `SCENE ${String(idx + 1).padStart(2, '0')}`;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="cinema_pro" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-zinc-800/80">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-3 space-y-1">
                    <span data-reveal="text" className="text-[11px] font-mono font-bold text-amber-400 tracking-widest">
                      [{sceneCode}]
                    </span>
                    {section.eyebrow && <div className="text-xs text-zinc-400">{section.eyebrow}</div>}
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    {title && <h2 data-reveal="text" data-reveal-delay="1" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold text-white break-words">{title}</h2>}
                    {body && <p data-reveal="text" data-reveal-delay="2" className="text-sm sm:text-base text-zinc-400 leading-relaxed whitespace-pre-line max-w-3xl">{body}</p>}
                    {ctaText && (
                      <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                        <SectionCtaControl
                          href={ctaUrl}
                          label={ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: '#D97706', color: '#09090B', borderRadius: theme.buttonRadiusPx }}
                          className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-zinc-800/80">
                <div className="max-w-7xl mx-auto space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono text-amber-400">
                    <span>{sceneCode} · STILL FRAME</span>
                    {section.caption && <span className="text-zinc-400 truncate max-w-md">{section.caption}</span>}
                  </div>
                  <ImageSectionMedia section={section} variant="cinema_pro" radiusStyle={{ borderRadius: '4px' }} borderStyle={{ border: '1px solid #27272F' }} overrideAspectClass="aspect-[21/9] w-full overflow-hidden" />
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-zinc-800/80">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-8">
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="cinema_pro" radiusStyle={{ borderRadius: '4px' }} aspectOverrideClass="w-full aspect-[21/9] min-h-[210px]" />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[21/9] w-full overflow-hidden border border-zinc-800 bg-black">
                          <img src={safeImg} alt={section.heading || 'Cinema frame'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-4 rounded-md bg-[#141419] border border-zinc-800 p-5 space-y-3">
                    <div className="text-[10px] font-mono text-amber-400 tracking-widest flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5" />
                      <span>{sceneCode}</span>
                    </div>
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-bold text-white">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-xs sm:text-sm text-zinc-400 leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#D97706', color: '#09090B', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[40px] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-zinc-800/80">
                <div className="max-w-7xl mx-auto space-y-3">
                  <VideoPlayerViewport props={props} section={section} variant="cinema_pro" radiusStyle={{ borderRadius: '4px' }} aspectOverrideClass="w-full aspect-[21/9] min-h-[220px]" />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      {section.title && <h3 data-reveal="text" className="text-base font-bold text-white">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" className="text-zinc-400">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="cinema_pro" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #27272F' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#141419', color: '#FAFAFA' }} className="w-full py-12 border-y border-amber-500/35">
                <PromoBannerInner props={props} section={section} variant="cinema_pro" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#F4F4F5" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#070709" textColor="#F4F4F5" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="cinema_pro" />
    </div>
  );
}

/* ============================================================================
 * 14. EDITORIAL PRO — Swiss Twin-Rule Monograph + 3-Column Index Rail &
 *     Forest Green Broadsheet Plates
 * ============================================================================ */
export function EditorialProLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;
  const indexItems = getSectionAnchorItems(visibleSections).slice(0, 5);

  return (
    <div
      data-layout-template="editorial_pro"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="editorial_pro" />

      {/* HERO: 3-Column Swiss Monograph Spread (3 Index / 5 Headline / 4 Portrait Plate) */}
      <header className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 pb-12 border-b-2 border-[#14261C]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-3 border-t-2 border-[#1B4332] pt-3 space-y-3">
            <div data-reveal="text" className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#1B4332]">
              Monograph Index
            </div>
            {cover.showCompanyName && cover.companyName && (
              <div className="text-sm font-bold text-[#14261C]">{cover.companyName}</div>
            )}
            {indexItems.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#C9C2B4]">
                {indexItems.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollPageToSection(props, item.id)}
                    className="w-full flex items-center justify-between gap-2 text-left text-xs text-[#48594F] hover:text-[#14261C] py-0.5 cursor-pointer"
                  >
                    <span className="truncate">{String(i + 1).padStart(2, '0')} · {item.label}</span>
                    <ArrowRight className="w-3 h-3 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </aside>

          <div className="lg:col-span-5 border-t-2 border-[#14261C] pt-3 space-y-4">
            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                className="text-3xl sm:text-5xl leading-[1.05] text-[#14261C] break-words"
              >
                {cover.heading}
              </h1>
            )}
            {cover.showSubtitle && cover.subtitle && (
              <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-[#48594F] leading-relaxed">
                {cover.subtitle}
              </p>
            )}
            <div data-reveal="text" data-reveal-delay="2" className="pt-1">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          <div className="lg:col-span-4">
            <div data-reveal="hero-media" className="relative aspect-[4/5] w-full overflow-hidden border border-[#14261C] bg-[#EAE6DD]">
              <BrandCoverSlideshowLayers props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Disciplined 3/9 Swiss Monograph Chapters */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#EAE6DD' : '#F4F2ED';
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="editorial_pro" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-[#C9C2B4]">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-3 border-t border-[#1B4332] pt-2">
                    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#1B4332]">
                      Chapter {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.eyebrow && <div className="text-xs text-[#48594F] mt-1">{section.eyebrow}</div>}
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    {title && <h2 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold leading-tight break-words">{title}</h2>}
                    {body && <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-[#48594F] leading-relaxed md:columns-2 md:gap-8 whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#1B4332', color: '#FFFFFF', borderRadius: '2px' }}
                        className="min-h-[40px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-[#C9C2B4]">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-3 border-t border-[#14261C] pt-2 text-xs text-[#48594F]">
                    <div className="font-bold uppercase tracking-widest text-[#1B4332]">Plate {String(idx + 1).padStart(2, '0')}</div>
                    {section.caption && <p data-reveal="text" className="mt-1 italic">{section.caption}</p>}
                  </div>
                  <div className="lg:col-span-9">
                    <ImageSectionMedia section={section} variant="editorial_pro" radiusStyle={{ borderRadius: '0px' }} borderStyle={{ border: '1px solid #14261C' }} />
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo ? (section as WebVideoTextSection).layout !== 'video_right' : section.layout !== 'image_right';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-[#C9C2B4]">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-6 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="editorial_pro" radiusStyle={{ borderRadius: '0px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[4/3] w-full overflow-hidden border border-[#14261C]">
                          <img src={safeImg} alt={section.heading || 'Monograph image'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-6 space-y-3 border-t-2 border-[#1B4332] pt-4">
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-sm leading-relaxed text-[#48594F] whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#1B4332', color: '#FFFFFF', borderRadius: '2px' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-[#C9C2B4]">
                <div className="max-w-6xl mx-auto space-y-2.5">
                  <VideoPlayerViewport props={props} section={section} variant="editorial_pro" radiusStyle={{ borderRadius: '0px' }} />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
                      {section.title && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-lg font-bold">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" className="text-xs italic text-[#48594F]">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="editorial_pro" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #C9C2B4' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#14261C', color: '#F4F2ED' }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="editorial_pro" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#14261C" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#F4F2ED" textColor="#14261C" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="editorial_pro" />
    </div>
  );
}

/* ============================================================================
 * 15. TECH VISION — Cyan Optical Schematic Split Hero, Spec Readouts &
 *     Modular Hardware Cards
 * ============================================================================ */
export function TechVisionLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, bannerSlides, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;
  const secondaryThumb = bannerSlides[1]?.imageUrl || bannerSlides[0]?.imageUrl || theme.sampleSecondaryImage;

  return (
    <div
      data-layout-template="tech_vision"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="tech_vision" />

      {/* HERO: Optical Schematic Split (5-Col Spec Rail + 7-Col Cyan Optical Frame) */}
      <header className="w-full bg-[#050A14] border-b border-cyan-500/25 py-8 sm:py-14 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-5 rounded-xl border border-cyan-500/30 bg-[#0B1324] p-5 sm:p-7 space-y-5">
            <div data-reveal="text" style={{ fontFamily: theme.monoFont }} className="flex items-center justify-between text-[10px] text-cyan-300 border-b border-slate-800 pb-2">
              <span>VISION // SCHEMATIC 01</span>
              <span>{cover.showCompanyName && cover.companyName ? cover.companyName : 'OPTICS LAB'}</span>
            </div>

            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                data-reveal-delay="1"
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                className="text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.08] text-white break-words"
              >
                {cover.heading}
              </h1>
            )}

            {cover.showSubtitle && cover.subtitle && (
              <p data-reveal="text" data-reveal-delay="2" className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {cover.subtitle}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1 text-[10px] font-mono">
              <div className="rounded-lg bg-[#050A14] border border-slate-800 px-3 py-2">
                <div className="text-slate-500">SYSTEM SECTIONS</div>
                <div className="text-cyan-300 font-bold mt-0.5">{visibleSections.length} MODULES</div>
              </div>
              <div className="rounded-lg bg-[#050A14] border border-slate-800 px-3 py-2">
                <div className="text-slate-500">SERIES</div>
                <div className="text-white font-bold mt-0.5 truncate">{page.brandName || cover.companyName || 'FLAGSHIP'}</div>
              </div>
            </div>

            <div data-reveal="text" data-reveal-delay="3">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div data-reveal="hero-media" className="rounded-xl border border-cyan-500/40 bg-[#0B1324] p-2">
              <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-950">
                <BrandCoverSlideshowLayers props={props} />
              </div>
            </div>
            <div className="grid grid-cols-12 gap-3 items-center rounded-xl border border-slate-800 bg-[#0E172A] p-3">
              <div className="col-span-4 aspect-[16/9] rounded-md overflow-hidden border border-cyan-500/30 bg-black">
                <img src={secondaryThumb} alt="Optical secondary study" className="w-full h-full object-cover block" />
              </div>
              <div className="col-span-8 space-y-1">
                <div style={{ fontFamily: theme.monoFont }} className="text-[10px] text-cyan-300">OPTICAL DETAIL STUDY</div>
                <div className="text-xs text-slate-300">Calibrated hardware geometry with responsive modular viewport scaling.</div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Modular Optical Blueprint Grid */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#0B1324' : '#050A14';
          const modTag = `OPT_${String(idx + 1).padStart(2, '0')}`;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="tech_vision" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-800">
                <div className="max-w-7xl mx-auto rounded-xl border border-cyan-500/25 bg-[#0E172A] p-6 sm:p-8 space-y-3">
                  <div style={{ fontFamily: theme.monoFont }} className="text-[10px] text-cyan-300 tracking-widest">
                    {modTag}{section.eyebrow ? ` // ${section.eyebrow}` : ''}
                  </div>
                  {title && <h2 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold text-white break-words">{title}</h2>}
                  {body && <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl whitespace-pre-line">{body}</p>}
                  {ctaText && (
                    <div data-reveal="text" data-reveal-delay="2" className="pt-1">
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#06B6D4', color: '#04121A', borderRadius: '8px' }}
                        className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-800">
                <div className="max-w-6xl mx-auto rounded-xl border border-cyan-500/30 bg-[#0E172A] p-3 space-y-2">
                  <div style={{ fontFamily: theme.monoFont }} className="text-[10px] text-cyan-300 px-1">{modTag} · HARDWARE PLATE</div>
                  <ImageSectionMedia section={section} variant="tech_vision" radiusStyle={{ borderRadius: '8px' }} />
                  {section.caption && <p data-reveal="text" className="text-xs text-slate-400 px-1">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaRight = isVideo ? (section as WebVideoTextSection).layout === 'video_right' : section.layout === 'image_right';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-800">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                  <div className={`lg:col-span-7 ${mediaRight ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="tech_vision" radiusStyle={{ borderRadius: '8px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[5/4] w-full rounded-xl overflow-hidden border border-cyan-500/35 bg-[#0E172A] p-1.5">
                          <img src={safeImg} alt={section.heading || 'Optical spec'} loading="lazy" className="w-full h-full object-cover rounded-lg block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0E172A] p-5 sm:p-6 space-y-3">
                    <div style={{ fontFamily: theme.monoFont }} className="text-[10px] text-cyan-300">{modTag}</div>
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-3xl font-bold text-white">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#06B6D4', color: '#04121A', borderRadius: '8px' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-800">
                <div className="max-w-6xl mx-auto space-y-2.5">
                  <VideoPlayerViewport props={props} section={section} variant="tech_vision" radiusStyle={{ borderRadius: '8px' }} />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      {section.title && <h3 data-reveal="text" className="text-lg font-bold text-white">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" className="text-xs text-slate-400">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="tech_vision" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #1E293B' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#0B1324', color: '#F8FAFC' }} className="w-full py-12 border-y border-cyan-500/35">
                <PromoBannerInner props={props} section={section} variant="tech_vision" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#E2E8F0" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#050A14" textColor="#E2E8F0" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="tech_vision" />
    </div>
  );
}

/* ============================================================================
 * 16. SIGNATURE — Curved Porcelain Salon Arch Hero + Floating Espresso
 *     Manifesto Card & Warm Bronze Dividers
 * ============================================================================ */
export function SignatureLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;
  const brandLabel = cover.companyName || page.brandName || 'Signature';
  const monogram = brandLabel.trim().slice(0, 1).toUpperCase() || 'S';

  return (
    <div
      data-layout-template="signature"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="signature" />

      {/* HERO: Monogram Medallion + Curved Dome Visual + Overlapping Espresso Manifesto Card */}
      <header className="w-full bg-[#FCFBF9] pt-8 sm:pt-12 pb-14 px-4 sm:px-8 border-b border-[#E5DDD5]">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col items-center text-center mb-6 space-y-2">
            <span className="w-10 h-10 rounded-full border border-[#A67C52] bg-[#F4EFEA] flex items-center justify-center text-base font-bold text-[#8B6239]" style={{ fontFamily: theme.headingFont }}>
              {monogram}
            </span>
            {cover.showCompanyName && cover.companyName && (
              <span data-reveal="text" className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#8B6239]">
                {cover.companyName}
              </span>
            )}
          </div>

          <div
            data-reveal="hero-media"
            className="relative aspect-[16/9] min-h-[260px] w-full rounded-t-[140px] sm:rounded-t-[200px] rounded-b-2xl overflow-hidden border border-[#E5DDD5] bg-[#2C221E]"
          >
            <BrandCoverSlideshowLayers props={props} />
          </div>

          <div
            style={{ backgroundColor: '#2C221E', color: '#FCFBF9' }}
            className="relative z-10 -mt-10 sm:-mt-14 max-w-2xl mx-auto rounded-2xl border border-[#A67C52]/50 px-6 sm:px-10 py-6 sm:py-8 text-center space-y-3"
          >
            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                className="text-2xl sm:text-4xl lg:text-5xl leading-tight text-[#FCFBF9] break-words"
              >
                {cover.heading}
              </h1>
            )}
            <div className="w-12 h-px bg-[#A67C52] mx-auto" />
            {cover.showSubtitle && cover.subtitle && (
              <p data-reveal="text" data-reveal-delay="1" className="text-xs sm:text-base text-[#EADFD5] leading-relaxed max-w-xl mx-auto">
                {cover.subtitle}
              </p>
            )}
            <div data-reveal="text" data-reveal-delay="2" className="pt-2 flex justify-center">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Warm Champagne & Porcelain Maison Rhythm */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#F4EFEA' : '#FCFBF9';
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="signature" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 sm:py-16 px-4 sm:px-8 border-b border-[#E5DDD5]">
                <div className="max-w-3xl mx-auto text-center space-y-3.5">
                  {section.eyebrow && <div data-reveal="text" className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#8B6239]">{section.eyebrow}</div>}
                  {title && <h2 data-reveal="text" data-reveal-delay="1" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold text-[#2C221E] break-words">{title}</h2>}
                  <div className="w-10 h-px bg-[#A67C52] mx-auto" />
                  {body && <p data-reveal="text" data-reveal-delay="2" className="text-sm sm:text-base text-[#6E5D55] leading-loose whitespace-pre-line">{body}</p>}
                  {ctaText && (
                    <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#A67C52', color: '#FFFFFF', borderRadius: '10px' }}
                        className="min-h-[42px] px-6 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8 border-b border-[#E5DDD5]">
                <div className="max-w-4xl mx-auto space-y-3 text-center">
                  <div className="p-2 rounded-2xl border border-[#E5DDD5] bg-white">
                    <ImageSectionMedia section={section} variant="signature" radiusStyle={{ borderRadius: '14px' }} />
                  </div>
                  {section.caption && <p data-reveal="text" className="text-xs italic text-[#6E5D55]">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = idx % 2 === 0;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 sm:py-16 px-4 sm:px-8 border-b border-[#E5DDD5]">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className={`lg:col-span-6 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="signature" radiusStyle={{ borderRadius: '14px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[4/5] max-w-md mx-auto w-full rounded-t-[100px] rounded-b-2xl overflow-hidden border border-[#E5DDD5] bg-white p-1.5">
                          <img src={safeImg} alt={section.heading || 'Salon image'} loading="lazy" className="w-full h-full object-cover rounded-t-[94px] rounded-b-xl block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-6 space-y-3.5">
                    <div className="w-8 h-px bg-[#A67C52]" />
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold text-[#2C221E]">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-[#6E5D55] leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#A67C52', color: '#FFFFFF', borderRadius: '10px' }}
                        className="min-h-[42px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8 border-b border-[#E5DDD5]">
                <div className="max-w-5xl mx-auto space-y-3 text-center">
                  <VideoPlayerViewport props={props} section={section} variant="signature" radiusStyle={{ borderRadius: '14px' }} />
                  {section.title && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-xl font-bold text-[#2C221E]">{section.title}</h3>}
                  {section.caption && <p data-reveal="text" className="text-xs italic text-[#6E5D55]">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="signature" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #E5DDD5' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#2C221E', color: '#FCFBF9' }} className="w-full py-14">
                <PromoBannerInner props={props} section={section} centered variant="signature" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#2C221E" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#FCFBF9" textColor="#2C221E" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="signature" />
    </div>
  );
}

/* ============================================================================
 * 17. CREATIVE FLOW — Cobalt Ribbon Banner + Stepped Cascade Grid Layout
 * ============================================================================ */
export function CreativeFlowLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="creative_flow"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="creative_flow" />

      {/* HERO: Kinetic Blue Studio Ribbon + Stepped 7/5 Cascade */}
      <header className="w-full bg-[#ECEEF6] border-b border-slate-300">
        <div className="bg-[#1D4ED8] text-white px-4 sm:px-8 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between text-[11px] font-bold uppercase tracking-widest">
            <span>{cover.showCompanyName && cover.companyName ? cover.companyName : 'CREATIVE STUDIO'}</span>
            <span>CASCADE EDITION</span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          <div className="lg:col-span-7">
            <div className="rounded-xl bg-[#1D4ED8] p-2 sm:translate-y-1">
              <div data-reveal="hero-media" className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-900">
                <BrandCoverSlideshowLayers props={props} />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-white border border-slate-300 p-6 sm:p-8 space-y-4">
            <div data-reveal="text" className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#1D4ED8]">
              Studio Direction
            </div>
            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                data-reveal-delay="1"
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                className="text-3xl sm:text-5xl leading-[1.02] text-slate-950 break-words"
              >
                {cover.heading}
              </h1>
            )}
            {cover.showSubtitle && cover.subtitle && (
              <p data-reveal="text" data-reveal-delay="2" className="text-sm text-slate-600 leading-relaxed">
                {cover.subtitle}
              </p>
            )}
            <div data-reveal="text" data-reveal-delay="3" className="pt-1">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Stepped Cascade Flow */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#ECEEF6' : '#F8F7F4';
          const isStaggeredRight = idx % 2 === 1;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="creative_flow" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-300">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className={`lg:col-span-8 ${isStaggeredRight ? 'lg:col-start-4' : ''} rounded-xl bg-white border border-slate-300 p-6 sm:p-8 space-y-3`}>
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#1D4ED8]">
                      <span>FLOW #{idx + 1}</span>
                      {section.eyebrow && <span>· {section.eyebrow}</span>}
                    </div>
                    {title && <h2 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-extrabold text-slate-950 break-words">{title}</h2>}
                    {body && <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#1D4ED8', color: '#FFFFFF', borderRadius: '8px' }}
                        className="min-h-[40px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-300">
                <div className="max-w-6xl mx-auto space-y-2.5">
                  <div className="rounded-xl border-2 border-[#1D4ED8] bg-white p-1.5">
                    <ImageSectionMedia section={section} variant="creative_flow" radiusStyle={{ borderRadius: '8px' }} />
                  </div>
                  {section.caption && <p data-reveal="text" className="text-xs font-semibold text-slate-600">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-slate-300">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                  <div className={`lg:col-span-6 ${isStaggeredRight ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="creative_flow" radiusStyle={{ borderRadius: '8px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-square max-w-lg mx-auto w-full rounded-xl overflow-hidden border-2 border-slate-900 bg-white">
                          <img src={safeImg} alt={section.heading || 'Studio visual'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-6 rounded-xl bg-white border border-slate-300 p-6 space-y-3">
                    <div className="text-[10px] font-black uppercase tracking-widest text-[#1D4ED8]">
                      STEP {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-extrabold text-slate-950">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#1D4ED8', color: '#FFFFFF', borderRadius: '8px' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-300">
                <div className="max-w-6xl mx-auto space-y-2.5">
                  <VideoPlayerViewport props={props} section={section} variant="creative_flow" radiusStyle={{ borderRadius: '8px' }} />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {section.title && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-xl font-extrabold">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" className="text-xs text-slate-600">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="creative_flow" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #CBD5E1' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#0F172A', color: '#F8FAFC' }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="creative_flow" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#0F172A" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#F8F7F4" textColor="#0F172A" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="creative_flow" />
    </div>
  );
}

/* ============================================================================
 * 18. GALLERY MASTER — Curated Museum Exhibition Wall, Generous Gallery Mats
 *     & Archival Artwork Placards
 * ============================================================================ */
export function GalleryMasterLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="gallery_master"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="gallery_master" />

      {/* HERO: Matted Museum Wall Canvas + Bottom Curator Placard Split */}
      <header className="w-full bg-[#F3F3F1] py-8 sm:py-14 px-4 sm:px-10 border-b border-[#D4D4D0]">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="bg-white p-4 sm:p-8 border border-[#D4D4D0]">
            <div data-reveal="hero-media" className="relative aspect-[16/9] min-h-[240px] w-full overflow-hidden bg-stone-900">
              <BrandCoverSlideshowLayers props={props} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 bg-white border border-[#D4D4D0] p-5 sm:p-7 space-y-2.5">
              <div data-reveal="text" className="text-[10px] font-bold uppercase tracking-[0.26em] text-neutral-500">
                EXHIBITION 01 · {cover.showCompanyName && cover.companyName ? cover.companyName : 'CURATED COLLECTION'}
              </div>
              {cover.showHeading && cover.heading && (
                <h1
                  data-reveal="text"
                  data-reveal-delay="1"
                  style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                  className="text-2xl sm:text-4xl lg:text-[2.75rem] leading-tight text-[#111111] break-words"
                >
                  {cover.heading}
                </h1>
              )}
              {cover.showSubtitle && cover.subtitle && (
                <p data-reveal="text" data-reveal-delay="2" className="text-xs sm:text-sm text-[#575754] leading-relaxed max-w-2xl">
                  {cover.subtitle}
                </p>
              )}
            </div>

            <div data-reveal="text" data-reveal-delay="3" className="lg:col-span-4 bg-white border border-[#D4D4D0] p-5 flex items-center justify-between gap-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500">Museum Entry</span>
              <HeroCoverCtaButton props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Archival Matted Plates & Wall Placards */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#FFFFFF' : '#F3F3F1';
          const plateLabel = `PLATE ${String(idx + 1).padStart(2, '0')}`;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="gallery_master" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-14 sm:py-18 px-4 sm:px-10 border-b border-[#D4D4D0]">
                <div className="max-w-4xl mx-auto bg-white border border-[#D4D4D0] p-7 sm:p-10 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-neutral-500">
                    {plateLabel}{section.eyebrow ? ` · ${section.eyebrow}` : ''}
                  </div>
                  {title && <h2 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-semibold text-[#111111] break-words">{title}</h2>}
                  {body && <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-[#575754] leading-relaxed whitespace-pre-line">{body}</p>}
                  {ctaText && (
                    <SectionCtaControl
                      href={ctaUrl}
                      label={ctaText}
                      onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                      style={{ backgroundColor: '#111111', color: '#FFFFFF', borderRadius: '2px' }}
                      className="min-h-[40px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    />
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-14 px-4 sm:px-10 border-b border-[#D4D4D0]">
                <div className="max-w-5xl mx-auto space-y-4">
                  <div className="bg-white p-4 sm:p-6 border border-[#D4D4D0]">
                    <ImageSectionMedia section={section} variant="gallery_master" radiusStyle={{ borderRadius: '0px' }} />
                  </div>
                  <div className="max-w-sm ml-auto bg-white border border-[#D4D4D0] p-3.5 text-xs space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-500">{plateLabel}</div>
                    {section.caption && <p data-reveal="text" className="text-[#575754]">{section.caption}</p>}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-14 px-4 sm:px-10 border-b border-[#D4D4D0]">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                  <div className="lg:col-span-7 bg-[#FAF9F6] p-5 sm:p-8 border border-[#D4D4D0]">
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="gallery_master" radiusStyle={{ borderRadius: '0px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-square w-full overflow-hidden">
                          <img src={safeImg} alt={section.heading || 'Exhibition artwork'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 bg-white border border-[#D4D4D0] p-6 space-y-3">
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-500">{plateLabel} · WALL PLACARD</div>
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-semibold text-[#111111]">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-xs sm:text-sm text-[#575754] leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#111111', color: '#FFFFFF', borderRadius: '2px' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-10 border-b border-[#D4D4D0]">
                <div className="max-w-5xl mx-auto space-y-3">
                  <VideoPlayerViewport props={props} section={section} variant="gallery_master" radiusStyle={{ borderRadius: '0px' }} />
                  {(section.title || section.caption) && (
                    <div className="bg-white border border-[#D4D4D0] p-3 text-xs flex flex-wrap justify-between gap-2">
                      {section.title && <span className="font-semibold text-[#111111]">{section.title}</span>}
                      {section.caption && <span className="text-[#575754]">{section.caption}</span>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="gallery_master" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #D4D4D0' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#111111', color: '#FFFFFF' }} className="w-full py-14">
                <PromoBannerInner props={props} section={section} variant="gallery_master" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#111111" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#F3F3F1" textColor="#111111" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="gallery_master" />
    </div>
  );
}

/* ============================================================================
 * 19. IMMERSIVE PRO — Full-Viewport Spatial Backdrop + Glass-Slate Chapter
 *     Overlays & Luminous Sky Highlights
 * ============================================================================ */
export function ImmersiveProLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;
  const chapterAnchors = getSectionAnchorItems(visibleSections).slice(0, 4);

  return (
    <div
      data-layout-template="immersive_pro"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="immersive_pro" />

      {/* HERO: Full-Viewport Spatial Stage With Floating Glass Chapter Panel */}
      <header className="relative w-full min-h-[84svh] flex items-end overflow-hidden bg-[#090B10]">
        <div data-reveal="hero-media" className="absolute inset-0">
          <BrandCoverSlideshowLayers props={props} />
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-[#090B10]/45 to-black/30 pointer-events-none"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-8 pb-8 sm:pb-12 pt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          <div className="lg:col-span-8 rounded-2xl bg-[#131826]/80 backdrop-blur-md border border-sky-400/25 p-6 sm:p-8 space-y-4">
            {cover.showCompanyName && cover.companyName && (
              <div data-reveal="text" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-sky-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{cover.companyName}</span>
              </div>
            )}
            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                data-reveal-delay="1"
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                className="text-3xl sm:text-5xl lg:text-6xl leading-[1.03] text-white break-words"
              >
                {cover.heading}
              </h1>
            )}
            {cover.showSubtitle && cover.subtitle && (
              <p data-reveal="text" data-reveal-delay="2" className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                {cover.subtitle}
              </p>
            )}
            <div data-reveal="text" data-reveal-delay="3" className="pt-1">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          {chapterAnchors.length > 0 && (
            <div className="lg:col-span-4 rounded-2xl bg-[#111520]/85 backdrop-blur-md border border-slate-700/80 p-4 space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">Chapters</div>
              <div className="space-y-1">
                {chapterAnchors.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollPageToSection(props, item.id)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left text-xs text-slate-200 cursor-pointer transition"
                  >
                    <span className="truncate">{String(i + 1).padStart(2, '0')} · {item.label}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* SECTIONS: Panoramic Edge-to-Edge Stages & Floating Glass Panels */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#111520' : '#090B10';
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="immersive_pro" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 sm:py-16 px-4 sm:px-8">
                <div className="max-w-5xl mx-auto rounded-2xl bg-[#131826] border border-sky-400/20 p-6 sm:p-10 space-y-4">
                  {section.eyebrow && <div data-reveal="text" className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-400">{section.eyebrow}</div>}
                  {title && <h2 data-reveal="text" data-reveal-delay="1" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold text-white break-words">{title}</h2>}
                  {body && <p data-reveal="text" data-reveal-delay="2" className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">{body}</p>}
                  {ctaText && (
                    <SectionCtaControl
                      href={ctaUrl}
                      label={ctaText}
                      onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                      style={{ backgroundColor: '#38BDF8', color: '#07131D', borderRadius: '10px' }}
                      className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    />
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-8 px-2 sm:px-6">
                <div className="max-w-7xl mx-auto space-y-2.5">
                  <ImageSectionMedia section={section} variant="immersive_pro" radiusStyle={{ borderRadius: '14px' }} overrideAspectClass="aspect-[21/9] min-h-[240px] w-full overflow-hidden" />
                  {section.caption && <p data-reveal="text" className="text-xs text-slate-400 px-2">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = idx % 2 === 0;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-7 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="immersive_pro" radiusStyle={{ borderRadius: '14px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[16/10] w-full rounded-2xl overflow-hidden border border-sky-400/25">
                          <img src={safeImg} alt={section.heading || 'Spatial highlight'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 rounded-2xl bg-[#131826] border border-slate-800 p-6 sm:p-8 space-y-3.5">
                    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-400">CHAPTER {String(idx + 1).padStart(2, '0')}</div>
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold text-white">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#38BDF8', color: '#07131D', borderRadius: '10px' }}
                        className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8">
                <div className="max-w-7xl mx-auto space-y-2.5">
                  <VideoPlayerViewport props={props} section={section} variant="immersive_pro" radiusStyle={{ borderRadius: '14px' }} aspectOverrideClass="w-full aspect-[21/9]" />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap justify-between gap-2 px-1">
                      {section.title && <h3 data-reveal="text" className="text-lg font-bold text-white">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" className="text-xs text-slate-400">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="immersive_pro" bandStyle={{ backgroundColor: bandBg }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#131826', color: '#FFFFFF' }} className="w-full py-14 border-y border-sky-400/25">
                <PromoBannerInner props={props} section={section} centered variant="immersive_pro" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#F1F5F9" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#090B10" textColor="#F1F5F9" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="immersive_pro" />
    </div>
  );
}

/* ============================================================================
 * 20. PRESTIGE — Executive Obsidian Pedestal Hero, Flanking Satin Gold Rules &
 *     Architectural 3-Column Metadata Grid
 * ============================================================================ */
export function PrestigeLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="prestige"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="prestige" />

      {/* HERO: Executive Obsidian Pedestal + Flanking Gold Metadata Strip */}
      <header className="w-full bg-[#0D1117] border-b border-[#D4AF37]/35">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-8 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              {cover.showCompanyName && cover.companyName && (
                <div data-reveal="text" className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#E6C65C]">
                  {cover.companyName}
                </div>
              )}
              {cover.showHeading && cover.heading && (
                <h1
                  data-reveal="text"
                  data-reveal-delay="1"
                  style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight, letterSpacing: theme.headingTracking }}
                  className="text-3xl sm:text-5xl leading-[1.06] text-white break-words"
                >
                  {cover.heading}
                </h1>
              )}
              <div className="w-14 h-px bg-[#D4AF37]" />
              {cover.showSubtitle && cover.subtitle && (
                <p data-reveal="text" data-reveal-delay="2" className="text-sm text-slate-300 leading-relaxed">
                  {cover.subtitle}
                </p>
              )}
              <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                <HeroCoverCtaButton props={props} />
              </div>
            </div>

            <div className="lg:col-span-7">
              <div data-reveal="hero-media" className="rounded-md border border-[#D4AF37]/45 bg-[#161B22] p-2">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded bg-black">
                  <BrandCoverSlideshowLayers props={props} />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-[#D4AF37]/30 pt-4 gap-4 text-xs">
            <div className="border-r-0 sm:border-r border-[#30363D] pr-4">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#E6C65C] font-bold">Collection</div>
              <div className="text-slate-200 font-semibold mt-0.5 truncate">{page.brandName || cover.companyName || 'Flagship House'}</div>
            </div>
            <div className="border-r-0 sm:border-r border-[#30363D] pr-4">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#E6C65C] font-bold">Architecture</div>
              <div className="text-slate-200 font-semibold mt-0.5">Executive Obsidian Suite</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#E6C65C] font-bold">Curated Index</div>
              <div className="text-slate-200 font-semibold mt-0.5">{visibleSections.length} Featured Chapters</div>
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Disciplined Obsidian & Slate Executive Bands */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const bandBg = idx % 2 === 1 ? '#161B22' : '#0D1117';
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="prestige" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8 border-b border-[#30363D]">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4 space-y-2 border-t border-[#D4AF37]/50 pt-3">
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C65C]">
                      SUITE {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.eyebrow && <div className="text-xs text-slate-400">{section.eyebrow}</div>}
                  </div>
                  <div className="lg:col-span-8 space-y-3">
                    {title && <h2 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold text-white break-words">{title}</h2>}
                    {body && <p data-reveal="text" data-reveal-delay="1" className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#D4AF37', color: '#0D1117', borderRadius: '6px' }}
                        className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8 border-b border-[#30363D]">
                <div className="max-w-6xl mx-auto rounded-md border border-[#D4AF37]/40 bg-[#141920] p-2 space-y-2">
                  <ImageSectionMedia section={section} variant="prestige" radiusStyle={{ borderRadius: '4px' }} />
                  {section.caption && <p data-reveal="text" className="text-xs text-slate-400 px-1">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo ? (section as WebVideoTextSection).layout !== 'video_right' : section.layout !== 'image_right';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bandBg }} className="w-full py-12 px-4 sm:px-8 border-b border-[#30363D]">
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-7 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="prestige" radiusStyle={{ borderRadius: '4px' }} />
                    ) : (
                      safeImg && (
                        <div data-reveal="photo" className="aspect-[16/10] w-full rounded-md overflow-hidden border border-[#D4AF37]/40 bg-[#141920] p-1">
                          <img src={safeImg} alt={section.heading || 'Executive frame'} loading="lazy" className="w-full h-full object-cover rounded block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 space-y-3 border-t border-[#D4AF37]/40 pt-4">
                    <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C65C]">BRIEFING {String(idx + 1).padStart(2, '0')}</div>
                    {section.heading && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold text-white">{section.heading}</h3>}
                    {section.body && <p data-reveal="text" data-reveal-delay="1" className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: '#D4AF37', color: '#0D1117', borderRadius: '6px' }}
                        className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bandBg }} className="w-full py-10 px-4 sm:px-8 border-b border-[#30363D]">
                <div className="max-w-6xl mx-auto space-y-2.5">
                  <VideoPlayerViewport props={props} section={section} variant="prestige" radiusStyle={{ borderRadius: '4px' }} />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap justify-between gap-2 pt-1">
                      {section.title && <h3 data-reveal="text" style={{ fontFamily: theme.headingFont }} className="text-lg font-bold text-white">{section.title}</h3>}
                      {section.caption && <p data-reveal="text" className="text-xs text-slate-400">{section.caption}</p>}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return <CollectionHighlightsBand key={section.id} props={props} section={section} variant="prestige" bandStyle={{ backgroundColor: bandBg, borderBottom: '1px solid #30363D' }} />;
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#161B22', color: '#F8FAFC' }} className="w-full py-12 border-y border-[#D4AF37]/40">
                <PromoBannerInner props={props} section={section} variant="prestige" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bandBg} textColor="#F8FAFC" theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor="#0D1117" textColor="#F8FAFC" theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="prestige" />
    </div>
  );
}

/* ============================================================================
 * 21. AIRBORNE REVEAL — Floating Atmospheric Sky Canvas, Elevated 3D Planes,
 *     Buoyant Staggered Media & Subtle Responsive Depth Movement
 * ============================================================================ */
export function AirborneRevealLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, bannerSlides, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;
  const deckThumb =
    bannerSlides[1]?.imageUrl || bannerSlides[0]?.imageUrl || theme.sampleSecondaryImage;

  return (
    <div
      data-layout-template="airborne_reveal"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="airborne_reveal" />

      {/* HERO: Atmospheric Buoyant Split + Floating Depth Plane */}
      <header className="relative w-full overflow-hidden bg-gradient-to-b from-[#E6F0FA] via-[#F4F7FB] to-[#F4F7FB] border-b border-sky-200/70 py-10 sm:py-16 px-4 sm:px-8">
        <div
          aria-hidden="true"
          className="absolute -top-24 right-[-10%] w-[460px] h-[460px] rounded-full bg-sky-200/35 blur-3xl pointer-events-none"
        />
        <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            {cover.showCompanyName && cover.companyName && (
              <div
                data-reveal="text"
                className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.22em] text-sky-700"
              >
                <span>{cover.companyName}</span>
                <span aria-hidden="true">·</span>
                <span>Airborne Series</span>
              </div>
            )}

            {cover.showHeading && cover.heading && (
              <h1
                data-reveal="text"
                data-reveal-delay="1"
                style={{
                  fontFamily: theme.headingFont,
                  fontWeight: theme.headingWeight,
                  letterSpacing: theme.headingTracking,
                }}
                className="text-3xl sm:text-5xl lg:text-[3.25rem] leading-[1.04] text-slate-900 break-words"
              >
                {cover.heading}
              </h1>
            )}

            {cover.showSubtitle && cover.subtitle && (
              <p
                data-reveal="text"
                data-reveal-delay="2"
                className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-lg"
              >
                {cover.subtitle}
              </p>
            )}

            <div data-reveal="text" data-reveal-delay="3" className="pt-1">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          <div className="lg:col-span-7 relative">
            <div
              data-reveal="hero-media"
              data-airborne-parallax="true"
              data-airborne-speed="0.09"
              className="relative rounded-2xl bg-white p-2.5 sm:p-3 border border-sky-200/90 shadow-[0_32px_80px_-22px_rgba(2,132,199,0.28)]"
            >
              <div className="relative aspect-[4/5] sm:aspect-[16/10] w-full rounded-xl overflow-hidden bg-slate-900">
                <BrandCoverSlideshowLayers props={props} />
              </div>
            </div>

            {bannerSlides.length > 1 && deckThumb && (
              <div
                data-reveal="card"
                data-reveal-delay="2"
                className="hidden sm:flex items-center gap-3 mt-4 ml-auto max-w-sm rounded-2xl bg-white/95 backdrop-blur-sm border border-sky-200 p-2.5 shadow-[0_18px_40px_-16px_rgba(15,23,42,0.18)]"
              >
                <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 bg-slate-100">
                  <img
                    src={deckThumb}
                    alt="Aerial secondary angle"
                    loading="lazy"
                    className="w-full h-full object-cover block"
                  />
                </div>
                <div className="min-w-0 text-xs">
                  <div className="font-bold text-slate-900 truncate">
                    {cover.companyName || page.brandName || 'Flagship Edition'}
                  </div>
                  <div className="text-[11px] text-sky-700">
                    {bannerSlides.length} aerial perspective frames
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* SECTIONS: Floating Staggered Canvas Planes */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isElevatedBand = idx % 2 === 1;
          const bandBg = isElevatedBand ? '#E9EFF8' : '#F4F7FB';
          const staggerRight = idx % 2 === 1;

          if (section.type === 'full_image_screen') {
            return (
              <FullImageScreenSection
                key={section.id}
                props={props}
                section={section}
                variant="airborne_reveal"
              />
            );
          }

          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl =
              section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div
                  className={`max-w-5xl ${
                    staggerRight ? 'lg:ml-auto lg:mr-12' : 'lg:mr-auto lg:ml-12'
                  } rounded-2xl bg-white border border-sky-200/80 shadow-[0_24px_56px_-22px_rgba(2,132,199,0.2)] p-6 sm:p-10 space-y-3.5`}
                >
                  {section.eyebrow && (
                    <div
                      data-reveal="text"
                      className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sky-700"
                    >
                      {section.eyebrow}
                    </div>
                  )}
                  {title && (
                    <h2
                      data-reveal="text"
                      data-reveal-delay="1"
                      style={{ fontFamily: theme.headingFont }}
                      className="text-2xl sm:text-4xl font-extrabold text-slate-900 leading-tight break-words"
                    >
                      {title}
                    </h2>
                  )}
                  {body && (
                    <p
                      data-reveal="text"
                      data-reveal-delay="2"
                      className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line max-w-3xl"
                    >
                      {body}
                    </p>
                  )}
                  {ctaText && (
                    <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{
                          backgroundColor: theme.accentColor,
                          color: '#FFFFFF',
                          borderRadius: theme.buttonRadiusPx,
                        }}
                        className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'image') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div
                  data-airborne-parallax="true"
                  data-airborne-speed="0.08"
                  className="max-w-3xl mx-auto space-y-3.5 text-center"
                >
                  <div className="rounded-2xl bg-white p-2.5 sm:p-3 border border-sky-200/80 shadow-[0_28px_65px_-22px_rgba(2,132,199,0.26)]">
                    <ImageSectionMedia
                      section={section}
                      variant="airborne_reveal"
                      radiusStyle={{ borderRadius: '14px' }}
                    />
                  </div>
                  {section.caption && (
                    <p data-reveal="text" className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
                      {section.caption}
                    </p>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaRight = isVideo
              ? (section as WebVideoTextSection).layout === 'video_right'
              : section.layout === 'image_right';

            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                  <div
                    data-airborne-parallax="true"
                    data-airborne-speed={staggerRight ? '0.1' : '0.07'}
                    className={`lg:col-span-6 ${mediaRight ? 'lg:order-2' : ''}`}
                  >
                    {isVideo ? (
                      <VideoPlayerViewport
                        props={props}
                        section={section}
                        variant="airborne_reveal"
                        radiusStyle={{ borderRadius: '14px' }}
                      />
                    ) : (
                      safeImg && (
                        <div
                          data-reveal="photo"
                          className="aspect-[4/5] max-w-lg mx-auto w-full rounded-2xl bg-white p-2.5 border border-sky-200/90 shadow-[0_26px_65px_-20px_rgba(2,132,199,0.28)]"
                        >
                          <div className="w-full h-full rounded-xl overflow-hidden">
                            <img
                              src={safeImg}
                              alt={section.heading || 'Airborne plane'}
                              loading="lazy"
                              className="w-full h-full object-cover block"
                            />
                          </div>
                        </div>
                      )
                    )}
                  </div>

                  <div className="lg:col-span-6 rounded-2xl bg-white border border-sky-200/75 p-6 sm:p-9 shadow-[0_20px_50px_-22px_rgba(15,23,42,0.14)] space-y-3.5">
                    <div
                      data-reveal="text"
                      className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-sky-700"
                    >
                      Elevation {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.heading && (
                      <h3
                        data-reveal="text"
                        data-reveal-delay="1"
                        style={{ fontFamily: theme.headingFont }}
                        className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug"
                      >
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p
                        data-reveal="text"
                        data-reveal-delay="2"
                        className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line"
                      >
                        {section.body}
                      </p>
                    )}
                    {!isVideo && section.ctaText && (
                      <div data-reveal="text" data-reveal-delay="3" className="pt-1">
                        <SectionCtaControl
                          href={ctaUrl}
                          label={section.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{
                            backgroundColor: theme.accentColor,
                            color: '#FFFFFF',
                            borderRadius: theme.buttonRadiusPx,
                          }}
                          className="min-h-[42px] px-5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          if (section.type === 'video') {
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bandBg }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div
                  data-airborne-parallax="true"
                  data-airborne-speed="0.06"
                  className="max-w-5xl mx-auto space-y-3"
                >
                  <VideoPlayerViewport
                    props={props}
                    section={section}
                    variant="airborne_reveal"
                    radiusStyle={{ borderRadius: '14px' }}
                  />
                  {(section.title || section.caption) && (
                    <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                      {section.title && (
                        <h3
                          data-reveal="text"
                          style={{ fontFamily: theme.headingFont }}
                          className="text-xl font-extrabold text-slate-900"
                        >
                          {section.title}
                        </h3>
                      )}
                      {section.caption && (
                        <p data-reveal="text" className="text-xs text-slate-600">
                          {section.caption}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="airborne_reveal"
                bandStyle={{ backgroundColor: bandBg }}
                index={idx}
              />
            );
          }

          if (section.type === 'promo_banner') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: theme.bannerBg, color: theme.bannerText }}
                className="w-full py-14"
              >
                <PromoBannerInner props={props} section={section} centered variant="airborne_reveal" />
              </section>
            );
          }

          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
              >
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={bandBg}
                  textColor={theme.inkColor}
                  theme={theme}
                />
              </section>
            );
          }

          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery
            title={page.miniGallery.title}
            description={page.miniGallery.description}
            images={page.miniGallery.images}
            backgroundColor={theme.canvasBg}
            textColor={theme.inkColor}
            theme={theme}
          />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="airborne_reveal" />
    </div>
  );
}
