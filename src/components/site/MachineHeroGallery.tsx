"use client";

import { useRef, useState } from "react";
import type { PublicImageCandidate } from "../../lib/machines/publicInventory";

export function MachineHeroGallery({ images }: { images: PublicImageCandidate[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const active = images[activeIndex];
  const showNavigation = images.length > 1;

  function showImage(index: number) {
    setActiveIndex(index);
    setZoomed(false);
  }

  function step(direction: -1 | 1) {
    const nextIndex = activeIndex + direction;
    // Move focus before React disables the arrow that was just activated.
    if (nextIndex === 0 && document.activeElement === previousRef.current) nextRef.current?.focus();
    if (nextIndex === images.length - 1 && document.activeElement === nextRef.current) previousRef.current?.focus();
    showImage(nextIndex);
  }

  return <section id="machine-photos" className="machine-gallery machine-gallery--hero" data-inspection-area aria-labelledby="machine-photos-title">
    <div className="machine-gallery__hero-grid">
      <div className="machine-gallery__image-frame">
        <button className={`machine-gallery__active${zoomed ? " machine-gallery__active--zoomed" : ""}`} type="button" onClick={() => setZoomed(!zoomed)} aria-label={zoomed ? "Reduce machine photo" : "Zoom machine photo"}>
          <img src={active.largeUrl ?? active.cardUrl ?? active.url} srcSet={undefined} alt={active.altText ?? ""} fetchPriority="high" />
          <span className="machine-gallery__zoom-label">{zoomed ? "Reduce" : "View larger"}</span>
        </button>
        {showNavigation && <>
          <button ref={previousRef} className="machine-gallery__arrow machine-gallery__arrow--previous" type="button" aria-label="Previous photo" disabled={activeIndex === 0} onClick={() => step(-1)}><span aria-hidden="true">‹</span></button>
          <button ref={nextRef} className="machine-gallery__arrow machine-gallery__arrow--next" type="button" aria-label="Next photo" disabled={activeIndex === images.length - 1} onClick={() => step(1)}><span aria-hidden="true">›</span></button>
        </>}
      </div>
      <div className="machine-gallery__thumbs" role="group" aria-label="Choose a machine photo">
        {images.map((image, index) => <button key={`${image.url}-${index}`} type="button" onClick={() => showImage(index)} aria-label={`Show photo ${index + 1}${image.category ? `, ${image.category}` : ""}`} aria-pressed={index === activeIndex}>
          <img src={image.thumbnailUrl ?? image.url} alt="" loading="lazy" />
        </button>)}
      </div>
    </div>
    <div className="machine-gallery__hero-caption"><div><p className="eyebrow">Machine photographs</p><h2 id="machine-photos-title">{active.category ?? "Exterior"}</h2></div><span>{activeIndex + 1} / {images.length}</span></div>
    <nav className="machine-gallery__index" aria-label="Photo categories">{[...new Set(images.map((image) => image.category ?? "Other photos"))].map((category) => <button key={category} type="button" onClick={() => { const first = images.findIndex((image) => (image.category ?? "Other photos") === category); showImage(first); }}>{category}</button>)}</nav>
  </section>;
}
