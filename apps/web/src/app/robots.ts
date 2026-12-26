import { MetadataRoute } from "next";
import { ROBOTS_DISALLOW, SITE_URL } from "@/lib/site";

// Robots selaras sitemap (PR-25): halaman publik diizinkan, area
// peran, auth, API, dan booking ditutup.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      disallow: [...ROBOTS_DISALLOW],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
