"use client";

import { useEffect } from "react";

/** Page order. In-page links must use these same ids. */
export const pageSectionIds = ["top", "hot-tub", "photos", "stay", "morning", "water", "booking"] as const;

const addonHash = "#pontoon-addon";

function hashUrl(id: string) {
  return `${window.location.pathname}${window.location.search}#${id}`;
}

export function ScrollSpy() {
  useEffect(() => {
    const sections = pageSectionIds
      .map((id) => document.getElementById(id))
      .filter((node): node is HTMLElement => node != null);
    if (sections.length === 0) return;

    const sectionId = () => {
      const id = window.location.hash.slice(1);
      return id === "book" ? "booking" : id;
    };

    const showHashedSection = () => {
      const id = sectionId();
      if (id === "booking" && window.location.hash !== "#booking") {
        history.replaceState(history.state, "", hashUrl("booking"));
      }
      const node = document.getElementById(id);
      if (!node) return;
      node.scrollIntoView();
    };

    let holdAddon = window.location.hash === addonHash;
    let follow = false;
    let settle = !window.location.hash || window.location.hash === "#";

    const sync = () => {
      if (!follow || holdAddon || !settle) return;
      const header = document.querySelector("header");
      const line = (header?.getBoundingClientRect().height ?? 0) + 24;
      let current = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= line) current = section;
      }
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      if (atBottom) current = sections[sections.length - 1];
      const next = hashUrl(current.id);
      const here = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (here !== next) history.replaceState(history.state, "", next);
    };

    const release = () => {
      holdAddon = false;
      follow = true;
      settle = true;
      sync();
    };

    const onHash = () => {
      settle = false;
      showHashedSection();
      window.requestAnimationFrame(() => {
        showHashedSection();
        settle = true;
      });
    };

    if (window.location.hash && window.location.hash !== "#") history.scrollRestoration = "manual";
    onHash();
    window.addEventListener("hashchange", onHash);
    window.addEventListener("pageshow", showHashedSection);
    window.addEventListener("wheel", release, { passive: true });
    window.addEventListener("touchmove", release, { passive: true });
    window.addEventListener("scroll", sync, { passive: true });
    const later = [0, 50, 200].map((ms) => window.setTimeout(showHashedSection, ms));

    const frame = window.requestAnimationFrame(() => {
      if (!window.location.hash || window.location.hash === "#") {
        follow = true;
        settle = true;
        sync();
      }
    });

    return () => {
      window.cancelAnimationFrame(frame);
      later.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("pageshow", showHashedSection);
      window.removeEventListener("wheel", release);
      window.removeEventListener("touchmove", release);
      window.removeEventListener("scroll", sync);
    };
  }, []);

  return null;
}
