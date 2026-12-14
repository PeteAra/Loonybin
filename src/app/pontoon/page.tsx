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
        <a href="/#booking" className="mt-10 inline-block text-sm underline">Back to the calendar</a>
      </div>
    </main>
  );
}
