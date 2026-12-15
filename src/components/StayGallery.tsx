"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { photos } from "@/content/photos";

const slides = [
  [photos.hotTubWine],
  [photos.cabinAndHotTub],
  [photos.dining],
  [photos.steamyHotTub],
  [photos.wineView],
  [photos.exterior],
  [photos.kitchen],
  [photos.darkHotTub],
  [photos.acrossTheLake],
  [photos.porchQuiet],
  [photos.bedroomDetail],
  [photos.winter],
  [photos.loft, photos.firepitView],
];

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

function columnsForWidth() {
  if (window.matchMedia("(min-width: 1024px)").matches) return 3;
  if (window.matchMedia("(min-width: 640px)").matches) return 2;
  return 1;
}

export function StayGallery() {
  const [index, setIndex] = useState(0);
  const [columns, setColumns] = useState(1);
  const touch = useRef({ x: 0, y: 0, swiped: false });
  const last = Math.max(0, slides.length - columns);

  useLayoutEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const mid = window.matchMedia("(min-width: 640px)");
    const apply = () => {
      const next = columnsForWidth();
      setColumns(next);
      setIndex((current) => Math.min(current, Math.max(0, slides.length - next)));
    };
    apply();
    wide.addEventListener("change", apply);
    mid.addEventListener("change", apply);
    return () => {
      wide.removeEventListener("change", apply);
      mid.removeEventListener("change", apply);
    };
  }, []);

  function go(next: number) {
    setIndex(Math.max(0, Math.min(last, next)));
  }

  function onTouchStart(event: React.TouchEvent<HTMLDivElement>) {
    const point = event.changedTouches[0];
    touch.current = { x: point.clientX, y: point.clientY, swiped: false };
  }

  function onTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const point = event.changedTouches[0];
    const dx = point.clientX - touch.current.x;
    const dy = point.clientY - touch.current.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    touch.current.swiped = true;
    go(index + (dx < 0 ? 1 : -1));
  }

  function onPhotoClick(event: React.MouseEvent<HTMLDivElement>) {
    if (touch.current.swiped) {
      touch.current.swiped = false;
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    go(x < bounds.width / 2 ? index - 1 : index + 1);
  }

  return (
    <div className="group relative">
      <div className="overflow-hidden" aria-label="Cabin photos" onClick={onPhotoClick} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div
          className="flex w-full gap-3 transition-transform duration-500 ease-out motion-reduce:transition-none"
          style={{ transform: `translateX(calc(${-index} * ((100% + 0.75rem) / ${columns})))` }}
        >
          {slides.map((group) => (
            <div key={group.map((photo) => photo.src).join()} className="flex w-full shrink-0 flex-col gap-3 sm:w-[calc(50%-0.375rem)] lg:w-[calc((100%-1.5rem)/3)]">
              {group.map((photo) => {
                const [width, height] = pixels[photo.src];
                return (
                  <figure key={photo.src}>
                    <Image src={photo.src} alt={photo.alt} width={width} height={height} sizes="(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw" className="pointer-events-none h-auto w-full" />
                  </figure>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {index > 0 ? (
        <button type="button" aria-label="Previous photo" className="absolute top-1/2 left-3 z-10 grid size-16 -translate-y-1/2 place-items-center rounded-full bg-cream/75 text-bark opacity-100 transition duration-300 pointer-events-auto hover:bg-green hover:text-cream sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100" onClick={() => go(index - 1)}>
          <Arrow direction="left" />
        </button>
      ) : null}
      {index < last ? (
        <button type="button" aria-label="Next photo" className="absolute top-1/2 right-3 z-10 grid size-16 -translate-y-1/2 place-items-center rounded-full bg-cream/75 text-bark opacity-100 transition duration-300 pointer-events-auto hover:bg-green hover:text-cream sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100" onClick={() => go(index + 1)}>
          <Arrow direction="right" />
        </button>
      ) : null}
    </div>
  );
}

function Arrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-8">
      {direction === "left" ? (
        <path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}
