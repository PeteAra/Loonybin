export const cabin = {
  name: "The Loony'Bin",
  lake: "Lake Minnewawa",
  near: "McGregor, Minnesota",
  maxGuests: 8,
  airbnbUrl: "https://www.airbnb.com/rooms/1340905345123091816",
  address: "48513 194th Place, McGregor, Minnesota 55760",
  keypadCode: "0115",
  stay: {
    minNights: 2,
    checkIn: "3:00 p.m.",
    checkOut: "11:00 a.m.",
    timesArePlaceholder: false,
  },
  pricing: {
    placeholder: false,
    airbnbNightlyRate: 339,
    nightlyRate: 295,
    airbnbCleaningFee: 150,
    hostFeeRate: 0.155,
    taxRate: 0.09875,
  },
  // Off until spring. Totals are for the whole rental, and they get cheaper per day as it gets longer.
  // Eight days and longer are not priced. Sales tax is Minnesota's general rate: the Q4 2026
  // local rate guide lists no city or Aitkin County general sales tax for McGregor.
  pontoon: {
    enabled: true as boolean,
    onlyWithCabinStay: true,
    salesTaxRate: 0.06875,
    totalsByDays: {
      1: 250,
      2: 475,
      3: 700,
      4: 850,
      5: 1000,
      6: 1200,
      7: 1400,
    },
  },
  rules: ["Quiet hours are 10:00 p.m. to 8:00 a.m."],
  beds: [
    { place: "The loft", detail: "A queen and a full under the wood eaves." },
    { place: "The bedroom", detail: "A queen, green beadboard, and a window toward the trees." },
    { place: "The living room", detail: "A sofa bed for whoever claims it." },
  ],
} as const;
