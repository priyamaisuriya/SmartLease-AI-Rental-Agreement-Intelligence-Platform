import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Home, Image as ImageIcon, Maximize2, X } from 'lucide-react';

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const resolveImageUrl = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (src.startsWith('http') || src.startsWith('blob:')) return src;
  return `${API_ORIGIN}${src}`;
};

const PropertyImageGallery = ({
  images = [],
  title = 'Property',
  heightClass = 'h-[380px]',
  roundedClass = 'rounded-2xl',
}) => {
  const validImages = Array.isArray(images)
    ? images.map(resolveImageUrl).filter(Boolean)
    : [];

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const safeIndex = validImages.length > 0 ? activeIndex % validImages.length : 0;
  const currentUrl = validImages[safeIndex] || '';
  const hasMultiple = validImages.length > 1;

  const handlePrev = (e) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + validImages.length) % validImages.length);
  };

  const handleNext = (e) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % validImages.length);
  };

  const markFailed = (url) => {
    setFailedUrls((prev) => ({ ...prev, [url]: true }));
  };

  if (validImages.length === 0) {
    return (
      <div className={`bg-white ${roundedClass} border border-border overflow-hidden`}>
        <div className={`${heightClass} bg-paper flex items-center justify-center`}>
          <div className="text-center text-ink-muted">
            <Home size={48} className="mx-auto mb-3 opacity-60" />
            <p className="text-sm">No property image available</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={`bg-white ${roundedClass} border border-border overflow-hidden shadow-sm`}>
        {/* Main Image Carousel */}
        <div
          className={`relative ${heightClass} bg-paper-card flex items-center justify-center group overflow-hidden cursor-pointer`}
          onClick={() => setLightboxOpen(true)}
        >
          {!failedUrls[currentUrl] ? (
            <img
              src={currentUrl}
              alt={`${title} - Photo ${safeIndex + 1}`}
              onError={() => markFailed(currentUrl)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
            />
          ) : (
            <div className="text-center text-ink-muted">
              <Home size={48} className="mx-auto mb-2 opacity-50" />
              <p className="text-xs">Image unavailable</p>
            </div>
          )}

          {/* Photo Counter Badge */}
          <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-lg bg-ink-dark/80 backdrop-blur-sm text-white text-xs font-medium flex items-center gap-1.5 shadow">
            <ImageIcon className="w-3.5 h-3.5 text-gold" />
            <span>
              {safeIndex + 1} / {validImages.length} {validImages.length === 1 ? 'Photo' : 'Photos'}
            </span>
          </div>

          {/* Expand Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxOpen(true);
            }}
            className="absolute top-3 right-3 p-2 rounded-lg bg-ink-dark/70 text-white hover:bg-ink-dark transition-colors opacity-90 hover:opacity-100 cursor-pointer"
            title="View full size"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          {/* Left / Right Arrows */}
          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-ink shadow-md hover:bg-white flex items-center justify-center transition-all cursor-pointer"
                aria-label="Previous image"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 text-ink shadow-md hover:bg-white flex items-center justify-center transition-all cursor-pointer"
                aria-label="Next image"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Dots */}
              <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-ink-dark/60 px-2.5 py-1.5 rounded-full">
                {validImages.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveIndex(idx);
                    }}
                    aria-label={`View photo ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === safeIndex ? 'w-5 bg-gold' : 'w-2 bg-white/70 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        {/* Thumbnail Strip for All Uploaded Images */}
        {hasMultiple && (
          <div className="p-3 bg-paper border-t border-border flex items-center gap-2.5 overflow-x-auto scroll-thin">
            {validImages.map((url, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`relative h-16 w-24 shrink-0 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                    isActive
                      ? 'border-lease-600 ring-2 ring-lease-600/25 opacity-100'
                      : 'border-border opacity-75 hover:opacity-100 hover:border-ink-muted'
                  }`}
                >
                  {!failedUrls[url] ? (
                    <img
                      src={url}
                      alt={`${title} thumbnail ${idx + 1}`}
                      onError={() => markFailed(url)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-paper-card flex items-center justify-center text-text-faint">
                      <Home className="w-4 h-4" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors cursor-pointer"
            aria-label="Close gallery"
          >
            <X className="w-6 h-6" />
          </button>

          <div
            className="relative max-w-5xl w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {hasMultiple && (
              <button
                type="button"
                onClick={handlePrev}
                className="absolute left-2 sm:left-4 z-10 w-11 h-11 rounded-full bg-white/90 text-ink shadow-lg hover:bg-white flex items-center justify-center cursor-pointer"
                aria-label="Previous image"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <img
              src={currentUrl}
              alt={`${title} - Photo ${safeIndex + 1}`}
              className="max-h-[85vh] max-w-full rounded-xl object-contain shadow-2xl"
            />

            {hasMultiple && (
              <button
                type="button"
                onClick={handleNext}
                className="absolute right-2 sm:right-4 z-10 w-11 h-11 rounded-full bg-white/90 text-ink shadow-lg hover:bg-white flex items-center justify-center cursor-pointer"
                aria-label="Next image"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-black/70 text-white text-xs font-medium">
            Photo {safeIndex + 1} of {validImages.length}
          </div>
        </div>
      )}
    </>
  );
};

export default PropertyImageGallery;
