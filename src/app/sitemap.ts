import type { MetadataRoute } from "next";

const site = "https://www.theloonycabin.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: site, changeFrequency: "weekly", priority: 1 },
    { url: `${site}/pontoon`, changeFrequency: "monthly", priority: 0.7 },
  ];
}
