import Image from "next/image";
import { cabin } from "@/content/cabin";
import { photos } from "@/content/photos";

export function Water() {
  return (
    <section id="water" className="section-anchor bg-green text-cream">
      <div className="grid lg:grid-cols-[1.05fr_0.95fr]">
        <div className="px-5 py-16 md:px-16 md:py-24">
          <p className="text-xs uppercase tracking-[0.22em] text-amber">When the dock is in</p>
          <h2 className="mt-3 max-w-xl font-serif text-4xl leading-tight md:text-6xl">Water gear for the summer.</h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-cream/85">
            In the summer, kayaks and paddleboards are available for guests.
          </p>
          <ul className="mt-8 max-w-lg divide-y divide-cream/20 border-y border-cream/20">
            <li className="py-4">
              <span className="block font-serif text-2xl">Dock</span>
              <span className="text-cream/75">Pulled for the winter.</span>
            </li>
            <li className="py-4">
              <span className="block font-serif text-2xl">Kayaks and paddleboards</span>
              <span className="text-cream/75">Free for guests, on a rack at the shoreline, back when the dock is in.</span>
            </li>
          </ul>
          <article className="relative mt-10 max-w-lg">
            {!cabin.pontoon.enabled ? (
              <div className="absolute -right-2 -top-8 stamp text-amber" aria-hidden="true">
                Unavailable
              </div>
            ) : null}
            <a href="/pontoon" className="group block border border-cream/30 p-6 transition-colors duration-200 hover:bg-black">
              <h3 className="font-serif text-3xl">Pontoon rental</h3>
              <p className="mt-3 max-w-sm text-cream/80">
                {cabin.pontoon.enabled
                  ? "Add it for the days you are already staying. The rules are on the next page."
                  : "The rental is unavailable right now. The boat stays covered until it is back in the water."}
              </p>
              <p className="mt-4 text-sm text-amber underline underline-offset-4">Read the pontoon rules</p>
              <figure className="mt-6">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image src={photos.pontoon.src} alt={photos.pontoon.alt} fill sizes="30rem" className="object-cover" />
                  <div className="pointer-events-none absolute inset-0 bg-black opacity-0 transition-opacity duration-200 group-hover:opacity-55" />
                </div>
                <figcaption className="mt-2 text-sm text-cream/70">The pontoon, back when the lake is open.</figcaption>
              </figure>
            </a>
          </article>
        </div>
        <div className="relative min-h-[55vh]">
          <Image src={photos.shore.src} alt={photos.shore.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover saturate-[.72]" />
          <div className="absolute inset-0 bg-green/25" />
        </div>
      </div>
    </section>
  );
}
