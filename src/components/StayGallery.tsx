"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { photos } from "@/content/photos";

const preview = [photos.cabinAndHotTub, photos.hotTubWine];
const more = [
  photos.dining,
  photos.steamyHotTub,
  photos.darkHotTub,
  photos.wineView,
  photos.acrossTheLake,
  photos.exterior,
  photos.kitchen,
  photos.porchQuiet,
  photos.bedroomDetail,
  photos.winter,
  photos.loft,
  photos.firepitView,
];

const peek = 56;

export function StayGallery() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(peek);

  useEffect(() => {
    const node = inner.current;
    if (!node) return;
    const apply = () => setHeight(open ? node.offsetHeight : peek);
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className="group cursor-pointer" onClick={() => setOpen((value) => !value)}>
      <PhotoGrid photos={preview} />
      <div className="mt-4">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-center justify-center gap-4 py-4 font-serif text-2xl text-bark"
        >
          {open ? "Show fewer" : "See the rest"}
          <span className="grid size-14 place-items-center rounded-full border border-bark/20 transition-colors duration-200 group-hover:border-green group-hover:bg-green group-hover:text-cream">
            <svg viewBox="0 0 20 20" aria-hidden="true" className={`size-8 transition-transform duration-500 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`}>
              <path d="M3.5 7.25 10 13.75 16.5 7.25" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
        <div className="relative">
          <div
            id={panelId}
            className="overflow-hidden transition-[height] duration-500 ease-out motion-reduce:transition-none"
            style={{ height }}
          >
            <div ref={inner}>
              <PhotoGrid photos={more} />
            </div>
          </div>
          {open ? null : <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-b from-transparent to-cream" />}
        </div>
      </div>
    </div>
  );
}

const pixels: Record<string, [number, number]> = {
  "/photos/cabinandhottube.jpg": [2400, 3600],
  "/photos/hottubewine.jpg": [2400, 3600],
  "/photos/dining.jpg": [1080, 1619],
  "/photos/steamyhottube.jpg": [2400, 3600],
  "/photos/darkhottube.jpg": [2400, 3600],
  "/photos/firepitview.jpg": [3600, 2400],
  "/photos/loft.jpg": [1619, 1080],
  "/photos/wineview.jpg": [2400, 3600],
  "/photos/accrosethelake.jpg": [2400, 3600],
  "/photos/exterior.jpg": [1080, 1620],
  "/photos/kitchen.jpg": [1080, 1619],
  "/photos/bedroom-detail.jpg": [1080, 1619],
  "/photos/porch-quiet.jpg": [1080, 1620],
  "/photos/winter.jpg": [1350, 1800],
};

function PhotoGrid({ photos: frames }: { photos: readonly { src: string; alt: string }[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
      {frames.map((photo) => {
        const [width, height] = pixels[photo.src];
        return (
          <figure key={photo.src} className="group/photo">
            <Image src={photo.src} alt={photo.alt} width={width} height={height} sizes="(min-width: 768px) 50vw, 100vw" className="h-auto w-full transition duration-200 group-hover/photo:brightness-90" />
          </figure>
        );
      })}
    </div>
  );
}
