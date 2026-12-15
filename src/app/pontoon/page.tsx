import type { Metadata } from "next";
import { PontoonGuide } from "@/components/PontoonGuide";
import { bookingSearch, datesFromSearch } from "@/lib/booking-draft";

const pontoonDescription = "Pontoon rules, prices, and what to do with the boat at the dock on Lake Minnewawa.";

const pontoonOgImage = {
  url: "https://www.theloonycabin.com/photos/og-pontoon.jpg",
  width: 1200,
  height: 630,
  alt: "The Loony'Bin on a snowy evening at Lake Minnewawa, with string lights and chairs by the water.",
};

export const metadata: Metadata = {
  title: "Pontoon rental · The Loony'Bin",
  description: pontoonDescription,
  alternates: { canonical: "/pontoon" },
  openGraph: {
    title: "Pontoon rental · The Loony'Bin",
    description: pontoonDescription,
    url: "/pontoon",
    images: [pontoonOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "Pontoon rental · The Loony'Bin",
    description: pontoonDescription,
    images: [pontoonOgImage.url],
  },
};

export default async function PontoonPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["checkIn", "checkOut", "pontoon", "pontoonDays"]) {
    const value = params[key];
    if (typeof value === "string") query.set(key, value);
  }
  const dates = datesFromSearch(query);
  const back = dates ? `/?${bookingSearch(dates)}#booking` : "/#booking";

  return (
    <main id="content" className="bg-paper px-5 py-12 pb-16 text-bark">
      <div className="mx-auto max-w-2xl">
        <a href="/" className="font-serif text-2xl">The Loony'Bin</a>
        <div className="mt-10">
          <PontoonGuide />
        </div>
        <a href={back} className="mt-10 inline-flex items-center gap-2 rounded-full bg-green-hover px-5 py-3 text-sm text-cream transition-colors duration-200 hover:bg-black">
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4">
            <path d="M16 10H5M9 5.5 4.5 10 9 14.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to the site
        </a>
      </div>
    </main>
  );
}
