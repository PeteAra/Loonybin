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

export const metadata: Metadata = {
  alternates: { canonical: "/" },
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
