import type { Metadata } from "next";
import { BookingPanel } from "@/components/BookingPanel";
import { bookingFromCheckoutSession } from "@/lib/bookings";
import { ScrollSpy } from "@/components/ScrollSpy";
import { FilmStrip } from "@/components/FilmStrip";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { HotTubStory } from "@/components/HotTubStory";
import { Morning } from "@/components/Morning";
import { Stay } from "@/components/Stay";
import { Water } from "@/components/Water";

const homeOgImage = {
  url: "https://www.theloonycabin.com/photos/og-home.jpg",
  width: 1200,
  height: 630,
  alt: "The Loony'Bin on a snowy evening at Lake Minnewawa, with string lights and chairs by the water.",
};

export const metadata: Metadata = {
  alternates: { canonical: "/" },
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

export default async function HomePage({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const params = await searchParams;
  const paidStay = params.session_id ? await bookingFromCheckoutSession(params.session_id) : null;

  return (
    <>
      <Header />
      <ScrollSpy />
      <main id="content">
        <Hero />
        <HotTubStory />
        <FilmStrip />
        <Stay />
        <Morning />
        <Water />
        <BookingPanel paidStay={paidStay} />
      </main>
      <Footer />
    </>
  );
}
