import { formatMoney } from "@/lib/pricing";

export function PriceStamp({
  airbnbCents,
  savingsCents,
  unit,
}: {
  airbnbCents: number;
  savingsCents: number;
  unit?: "night";
}) {
  const airbnb = formatMoney(airbnbCents);
  const savings = formatMoney(savingsCents);
  const label = unit === "night"
    ? `On Airbnb this is ${airbnb} a night. Booking here saves ${savings} a night.`
    : `On Airbnb this stay is ${airbnb}. Booking here saves ${savings}.`;

  return (
    <div
      role="img"
      aria-label={label}
      className="pointer-events-none absolute -right-1 -top-4 w-[7.75rem] rotate-[-16deg] select-none"
    >
      <div className="relative aspect-square">
        <img src="/price-stamp.svg" alt="" className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-[18%] flex flex-col items-center justify-center text-center text-[#9a3328]">
          <span className="text-[0.55rem] font-medium uppercase tracking-[0.18em]" aria-hidden="true">
            Airbnb
          </span>
          <span className="relative mt-0.5 font-serif text-[0.95rem] leading-none tracking-tight" aria-hidden="true">
            {airbnb}
            <svg viewBox="0 0 120 16" className="absolute -left-[8%] top-1/2 h-3 w-[116%] -translate-y-1/2" aria-hidden="true">
              <path d="M2 11C28 4 68 14 118 5" fill="none" stroke="#9a3328" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
          {unit === "night" ? (
            <span className="mt-0.5 text-[0.55rem] uppercase tracking-[0.14em]" aria-hidden="true">
              a night
            </span>
          ) : null}
          <span className="mt-1 text-[0.62rem] font-medium leading-tight" aria-hidden="true">
            Save {savings}
          </span>
        </div>
      </div>
    </div>
  );
}
