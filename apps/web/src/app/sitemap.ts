import { MetadataRoute } from "next";
import { PUBLIC_ROUTES, SITE_URL } from "@/lib/site";

// Sitemap bersih (PR-25): hanya halaman publik nyata. Auth, booking,
// dashboard peran tidak masuk karena butuh login.
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route === "/" ? "" : route}`,
    changeFrequency: "monthly" as const,
    priority: route === "/" ? 1.0 : 0.8,
  }));
}
