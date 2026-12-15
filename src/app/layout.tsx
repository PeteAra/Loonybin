import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { cabin } from "@/content/cabin";
import "./globals.css";

const site = "https://www.theloonycabin.com";

const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

const description =
  "A shorefront cabin at the end of a peninsula on Lake Minnewawa, near McGregor, Minnesota. New hot tub this season.";

const homeOgImage = {
  url: `${site}/photos/og-home.jpg`,
  width: 1200,
  height: 630,
  alt: "The Loony'Bin on a snowy evening at Lake Minnewawa, with string lights and chairs by the water.",
};

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "The Loony'Bin · Lake Minnewawa",
  description,
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "The Loony'Bin · Lake Minnewawa",
    description: "A cozy stay on a quiet peninsula.",
    url: "/",
    siteName: "The Loony'Bin",
    type: "website",
    images: [homeOgImage],
  },
  twitter: {
    card: "summary_large_image",
    title: "The Loony'Bin · Lake Minnewawa",
    description: "A cozy stay on a quiet peninsula.",
    images: [homeOgImage.url],
  },
};

const lodging = {
  "@context": "https://schema.org",
  "@type": "VacationRental",
  name: cabin.name,
  description,
  url: site,
  image: `${site}/photos/winter.jpg`,
  address: {
    "@type": "PostalAddress",
    streetAddress: "48513 194th Place",
    addressLocality: "McGregor",
    addressRegion: "MN",
    postalCode: "55760",
    addressCountry: "US",
  },
  amenityFeature: [
    { "@type": "LocationFeatureSpecification", name: "Hot tub", value: true },
    { "@type": "LocationFeatureSpecification", name: "Shorefront on Lake Minnewawa", value: true },
    { "@type": "LocationFeatureSpecification", name: "Pontoon rental", value: true },
    { "@type": "LocationFeatureSpecification", name: "Kayaks and paddleboards", value: true },
  ],
  occupancy: { "@type": "QuantitativeValue", maxValue: cabin.maxGuests },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${outfit.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="font-sans antialiased">
        <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:bg-paper focus:px-3 focus:py-2">
          Skip to content
        </a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(lodging) }} />
        {children}
      </body>
    </html>
  );
}
