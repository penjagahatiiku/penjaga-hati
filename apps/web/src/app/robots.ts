import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://penjaga-hati.com";
  
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/auth/login", "/auth/register", "/diagnose", "/booking"],
      disallow: ["/admin/", "/mitra/", "/owner/", "/user/", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
