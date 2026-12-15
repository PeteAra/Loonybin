"use client";

import { useEffect, useState } from "react";
import { LoonMark } from "@/components/LoonMark";
import { SocialLinks } from "@/components/SocialLinks";

const links = [
  { href: "#stay", label: "The stay" },
  { href: "#water", label: "The water" },
  { href: "#booking", label: "Book" },
];

export function Header() {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors ${
        solid ? "border-b border-bark/10 bg-paper/90 text-bark backdrop-blur" : "text-cream"
      }`}
    >
      <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 py-4 pl-5 pr-8">
        <a href="#top" aria-label="The Loony'Bin" className="relative z-10 inline-flex shrink-0 items-center">
          <LoonMark className="aspect-[397/200] h-10 w-auto md:h-14" />
        </a>
        <nav className="hidden min-[393px]:flex items-center gap-3 text-sm md:absolute md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:gap-6" aria-label="Page">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="whitespace-nowrap hover:text-amber">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="relative z-10 flex shrink-0 items-center gap-6">
          <a href="#booking" className="hidden rounded-full bg-amber px-4 py-2 text-sm font-medium text-bark md:inline-block">
            Check dates
          </a>
          <SocialLinks />
        </div>
      </div>
    </header>
  );
}
