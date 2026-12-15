import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/host", "/checkout", "/api/", "/booking/"],
    },
    sitemap: "https://www.theloonycabin.com/sitemap.xml",
    host: "https://www.theloonycabin.com",
  };
}
