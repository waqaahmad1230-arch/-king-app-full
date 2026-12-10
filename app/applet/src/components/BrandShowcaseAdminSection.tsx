import React, { useState } from 'react';
import { BrandShowcaseEntry, ShowcaseMediaItem } from '@/types/brandShowcase';
import { CatalogProduct } from '@/types/catalog';
import { Sparkles, Plus, Trash2, CheckCircle2, ShieldCheck, Film, Image as ImageIcon } from 'lucide-react';

interface BrandShowcaseAdminSectionProps {
  entries: BrandShowcaseEntry[];
  catalogProducts: CatalogProduct[];
  onSaveEntries: (entries: BrandShowcaseEntry[]) => void;
  isSuperAdminAuthed: boolean;
}

export const BrandShowcaseAdminSection: React.FC<BrandShowcaseAdminSectionProps> = ({
  entries,
  catalogProducts,
  onSaveEntries,
  isSuperAdminAuthed,
}) => {
  const [showcaseList, setShowcaseList] = useState<BrandShowcaseEntry[]>(entries);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(entries[0]?.id || null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  if (!isSuperAdminAuthed) {
    return (
      <div className="p-8 text-center bg-slate-950 rounded-3xl border border-red-500/30 space-y-3">
        <ShieldCheck className="w-8 h-8 text-red-400 mx-auto" />
        <h3 className="text-sm font-bold text-white">Super Admin Authorization Required</h3>
        <p className="text-xs text-slate-400">
          Only verified Super Admin (waqaahmad1230@gmail.com) can manage Brand Showcase entries and media.
        </p>
      </div>
    );
  }

  const activeEntry = showcaseList.find((e) => e.id === selectedEntryId) || showcaseList[0];

  const handleUpdateEntryField = (field: keyof BrandShowcaseEntry, value: any) => {
    if (!activeEntry) return;
    const updated = showcaseList.map((e: BrandShowcaseEntry) => (e.id === activeEntry.id ? { ...e, [field]: value } : e));
    setShowcaseList(updated);
    onSaveEntries(updated);
    showToast(`Updated ${String(field)}`);
  };

  const handleAddMedia = (type: 'photo' | 'video') => {
    if (!activeEntry) return;
    const newItem: ShowcaseMediaItem = {
      id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      url: type === 'photo' ? 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80' : 'https://assets.mixkit.co/videos/preview/mixkit-hands-holding-a-smartphone-with-a-green-screen-42999-large.mp4',
      description: 'New curated media description.',
      videoSize: type === 'video' ? 'standard' : undefined,
      order: activeEntry.mediaItems.length + 1,
    };
    const updatedMedia = [...activeEntry.mediaItems, newItem];
    const updated = showcaseList.map((e: BrandShowcaseEntry) => (e.id === activeEntry.id ? { ...e, mediaItems: updatedMedia } : e));
    setShowcaseList(updated);
    onSaveEntries(updated);
    showToast(`Added new ${type} item`);
  };

  const handleUpdateMedia = (mediaId: string, field: keyof ShowcaseMediaItem, value: any) => {
    if (!activeEntry) return;
    const updatedMedia = activeEntry.mediaItems.map((m: ShowcaseMediaItem) => (m.id === mediaId ? { ...m, [field]: value } : m));
    const updated = showcaseList.map((e: BrandShowcaseEntry) => (e.id === activeEntry.id ? { ...e, mediaItems: updatedMedia } : e));
    setShowcaseList(updated);
    onSaveEntries(updated);
  };

  const handleDeleteMedia = (mediaId: string) => {
    if (!activeEntry) return;
    const updatedMedia = activeEntry.mediaItems.filter((m: ShowcaseMediaItem) => m.id !== mediaId);
    const updated = showcaseList.map((e: BrandShowcaseEntry) => (e.id === activeEntry.id ? { ...e, mediaItems: updatedMedia } : e));
    setShowcaseList(updated);
    onSaveEntries(updated);
    showToast('Deleted media item');
  };

  const handleCreateNewShowcase = () => {
    const product = catalogProducts[0];
    const newEntry: BrandShowcaseEntry = {
      id: `showcase-${Date.now()}`,
      productId: product?.id || 'new-product',
      brand: product?.brand || 'Samsung',
      modelName: product?.name || 'New Mobile Showcase',
      brandName: product?.brand || 'Samsung',
      thumbnailUrl: product?.imageUrls?.[0] || 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date().toISOString(),
      isPublished: true,
      carouselPosition: 1,
      mediaItems: [
        {
          id: `media-${Date.now()}-1`,
          type: 'photo',
          url: product?.imageUrls?.[0] || 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1200&q=80',
          description: 'Official model showcase photo.',
          order: 1,
        },
      ],
      moreModelsProductIds: catalogProducts.slice(1, 4).map((p: CatalogProduct) => p.id),
    };
    const updated = [newEntry, ...showcaseList];
    setShowcaseList(updated);
    setSelectedEntryId(newEntry.id);
    onSaveEntries(updated);
    showToast('Created new brand showcase entry');
  };

  return (
    <div className="space-y-6 bg-slate-950 p-6 rounded-3xl border border-slate-800 text-slate-100 font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white">Brand Showcase Super Admin Manager</h2>
            <p className="text-xs text-slate-400">
              Manage carousel positions, brand themes, continuous media items, and separate descriptions.
            </p>
          </div>
        </div>

        <button
          onClick={handleCreateNewShowcase}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-lg"
        >
          <Plus className="w-4 h-4" />
          <span>New Showcase Entry</span>
        </button>
      </div>

      {toastMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
        {showcaseList.map((entry: BrandShowcaseEntry) => (
          <button
            key={entry.id}
            onClick={() => setSelectedEntryId(entry.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
              entry.id === selectedEntryId
                ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>{entry.modelName}</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-slate-300">
              Pos: {entry.carouselPosition}
            </span>
          </button>
        ))}
      </div>

      {activeEntry && (
        <div className="space-y-6 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">Model Name</label>
              <input
                type="text"
                value={activeEntry.modelName}
                onChange={(e) => handleUpdateEntryField('modelName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">Brand Name</label>
              <input
                type="text"
                value={activeEntry.brandName}
                onChange={(e) => handleUpdateEntryField('brandName', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">Carousel Position (1-4 Active, &gt;4 History)</label>
              <input
                type="number"
                min={1}
                max={20}
                value={activeEntry.carouselPosition}
                onChange={(e) => handleUpdateEntryField('carouselPosition', Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300">
              <input
                type="checkbox"
                checked={activeEntry.isPublished}
                onChange={(e) => handleUpdateEntryField('isPublished', e.target.checked)}
                className="w-4 h-4 rounded border-slate-800 text-blue-600 focus:ring-0"
              />
              <span>Published on Home Carousel</span>
            </label>

            <span className="text-[10px] text-slate-500 font-mono">
              Published: {new Date(activeEntry.publishedAt).toLocaleString()}
            </span>
          </div>

          <div className="space-y-4 pt-4 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Associated Photos & Videos ({activeEntry.mediaItems.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleAddMedia('photo')}
                  className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-xs font-bold flex items-center gap-1 transition"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Add Photo</span>
                </button>
                <button
                  onClick={() => handleAddMedia('video')}
                  className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 text-xs font-bold flex items-center gap-1 transition"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Add Video</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {activeEntry.mediaItems.map((media: ShowcaseMediaItem) => (
                <div key={media.id} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono ${
                          media.type === 'photo' ? 'bg-blue-500/20 text-blue-300' : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {media.type}
                      </span>
                      <span className="text-slate-400 font-mono">Order: {media.order}</span>
                    </div>

                    <button
                      onClick={() => handleDeleteMedia(media.id)}
                      className="p-1 rounded-lg text-red-400 hover:bg-red-500/20 transition"
                      aria-label="Delete media"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-400">Media URL</label>
                      <input
                        type="text"
                        value={media.url}
                        onChange={(e) => handleUpdateMedia(media.id, 'url', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs font-mono"
                      />
                    </div>

                    {media.type === 'video' && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400">Video Display Size</label>
                        <select
                          value={media.videoSize || 'standard'}
                          onChange={(e) => handleUpdateMedia(media.id, 'videoSize', e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs"
                        >
                          <option value="compact">Compact</option>
                          <option value="standard">Standard (16:9)</option>
                          <option value="immersive">Immersive (21:9)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400">Separate Media Description</label>
                    <textarea
                      rows={2}
                      value={media.description}
                      onChange={(e) => handleUpdateMedia(media.id, 'description', e.target.value)}
                      placeholder="Enter specific description for this photo/video..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
