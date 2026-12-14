import Image from "next/image";
import { cabin } from "@/content/cabin";
import { photos } from "@/content/photos";
import { formatMoney } from "@/lib/pricing";

const permitPhases = [
  { when: "July 1, 2025", born: "June 30, 2004" },
  { when: "July 1, 2026", born: "June 30, 2000" },
  { when: "July 1, 2027", born: "June 30, 1996" },
  { when: "July 1, 2028", born: "June 30, 1987" },
];

export function PontoonGuide() {
  const tiers = cabin.pontoon.totalsByDays;
  const days = [1, 2, 3, 4, 5, 6, 7] as const;

  return (
    <article className="mx-auto max-w-2xl">
      <p className="text-xs uppercase tracking-[0.22em] text-moss">The pontoon</p>
      <h1 className="mt-3 font-serif text-5xl leading-tight md:text-6xl">A boat for the days you are already here.</h1>
      {!cabin.pontoon.enabled ? (
        <p className="mt-6 border border-amber-deep/40 bg-amber/15 px-4 py-3 text-sm">
          The rental is unavailable right now. The boat stays covered until it is back in the water.
        </p>
      ) : (
        <p className="mt-6 text-lg text-bark/80">
          Add it while you book the cabin. It is not a rental on its own, and it is not priced past seven days.
        </p>
      )}

      <BoatPhoto photo={photos.pontoonStern} className="mt-8" />

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Prices</h2>
        <p className="mt-3 text-bark/80">
          The price is for the whole rental, and it gets cheaper per day as it gets longer. Sales tax is 6.875% on the boat. Dogs are welcome aboard.
        </p>
        <ul className="mt-6 divide-y divide-bark/10 border-y border-bark/10">
          {days.map((day) => (
            <li key={day} className="flex justify-between gap-4 py-3 text-sm">
              <span>{day} day{day === 1 ? "" : "s"}</span>
              <span>{formatMoney(tiers[day] * 100)}</span>
            </li>
          ))}
        </ul>
      </section>

      <BoatPhoto photo={photos.pontoonForward} cropEnds />

      <section className="mt-12">
        <h2 className="font-serif text-3xl">Who needs a boating permit</h2>
        <p className="mt-3 text-bark/80">
          Minnesota requires a watercraft operator’s permit for many boat operators. The permit is for life. By 2028, most operators under 41 will need one.
        </p>
        <ul className="mt-6 space-y-3 text-sm">
          {permitPhases.map((phase) => (
            <li key={phase.when}>
              Starting {phase.when}, you need a permit if you were born after {phase.born}.
            </li>
          ))}
        </ul>
      </section>

      <BoatPhoto photo={photos.pontoonFinder} />

      <section className="mt-12">
        <h2 className="font-serif text-3xl">When you arrive</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-bark/85">
          <li>The pontoon is secured and covered at the dock.</li>
          <li>The key is in the larger black lockbox on the porch, in the corner closest to the garage. The code is sent the day of the rental.</li>
          <li>Pay attention to how the cover comes off. It goes back on the same way. It can live under the benches, or on shore while you are out.</li>
          <li>Life jackets and the required safety gear are under the benches. You follow local boating laws, and you wear a life jacket where one is required.</li>
          <li>Anyone under 10 needs a life jacket at all times. Children’s life jackets are not on the boat, so bring your own.</li>
          <li>Lower the prop before you start the motor.</li>
        </ul>
      </section>

      <BoatPhoto photo={photos.pontoonMotor} cropEnds />

      <section className="mt-12">
        <h2 className="font-serif text-3xl">If you need help</h2>
        <p className="mt-3 text-bark/80">
          Text or call <a className="underline" href="tel:+16128753541">612-875-3541</a>. In an emergency, call 911 first, then call that number.
        </p>
      </section>

      <BoatPhoto photo={photos.pontoonHelm} cropEnds />

      <section className="mt-12">
        <h2 className="font-serif text-3xl">When you bring it back</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-bark/85">
          <li>Dock it in the same spot, with the bumpers and dock lines secured.</li>
          <li>Turn the depth finder off.</li>
          <li>Replace the cover the way you found it.</li>
          <li>Take your trash and belongings. Excess mess can mean a $50 cleaning fee later. That fee is not part of the price you pay now.</li>
          <li>Walk around the boat and look for damage or anything left behind.</li>
          <li>Return the key the way you found it, with the white sensors touching.</li>
          <li>A note that it is back, with a photo of the covered boat, is welcome.</li>
        </ul>
      </section>

      <p id="pontoon-end" className="mt-12 border-t border-bark/10 pt-6 text-bark/75">
        Walleye and northern are often straight out across from the bay. If you find a good spot, tell us.
      </p>
    </article>
  );
}

const boatPixels = {
  [photos.pontoonStern.src]: [1620, 1080],
  [photos.pontoonForward.src]: [1080, 1620],
  [photos.pontoonFinder.src]: [1620, 1080],
  [photos.pontoonMotor.src]: [1080, 1620],
  [photos.pontoonHelm.src]: [1080, 1620],
} as const;

function BoatPhoto({ photo, className = "mt-12", cropEnds = false }: { photo: { src: string; alt: string }; className?: string; cropEnds?: boolean }) {
  const [width, height] = boatPixels[photo.src as keyof typeof boatPixels];
  if (cropEnds) {
    return (
      <figure className={className}>
        <div className="relative overflow-hidden" style={{ aspectRatio: `${width} / ${height * 0.6}` }}>
          <Image src={photo.src} alt={photo.alt} fill sizes="40rem" className="object-cover object-center" />
        </div>
      </figure>
    );
  }
  return (
    <figure className={className}>
      <Image src={photo.src} alt={photo.alt} width={width} height={height} sizes="40rem" className="h-auto w-full" />
    </figure>
  );
}
