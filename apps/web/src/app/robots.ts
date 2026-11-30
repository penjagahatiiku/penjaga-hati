import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://penjaga-hati.com";
  
  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      disallow: ["/admin/", "/mitra/", "/owner/", "/user/", "/auth/", "/api/"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
