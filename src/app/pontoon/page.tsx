import type { Metadata } from "next";
import { PontoonGuide } from "@/components/PontoonGuide";

export const metadata: Metadata = {
  title: "Pontoon rental · The Loony'Bin",
  description: "Pontoon rules, prices, and what to do with the boat at the dock on Lake Minnewawa.",
};

export default function PontoonPage() {
  return (
    <main id="content" className="bg-paper px-5 py-12 pb-16 text-bark">
      <div className="mx-auto max-w-2xl">
        <a href="/" className="font-serif text-2xl">The Loony'Bin</a>
        <div className="mt-10">
          <PontoonGuide />
        </div>
        <a href="/#booking" className="mt-10 inline-flex items-center gap-2 rounded-full bg-green-hover px-5 py-3 text-sm text-cream transition-colors duration-200 hover:bg-black">
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4">
            <path d="M16 10H5M9 5.5 4.5 10 9 14.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to the site
        </a>
      </div>
    </main>
  );
}
