export const cabin = {
  name: "The Loony'Bin",
  lake: "Lake Minnewawa",
  near: "McGregor, Minnesota",
  maxGuests: 4,
  airbnbUrl: "https://www.airbnb.com/rooms/1340905345123091816",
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
  rules: ["Quiet hours are 10:00 p.m. to 8:00 a.m."],
  beds: [
    { place: "The loft", detail: "A queen and a full under the wood eaves." },
    { place: "The bedroom", detail: "A queen, green beadboard, and a window toward the trees." },
    { place: "The living room", detail: "A sofa bed for whoever claims it." },
  ],
} as const;
