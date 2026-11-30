import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: absoluteUrl("/"),
      lastModified: "2026-07-29",
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrl("/team"),
      lastModified: "2026-07-29",
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: absoluteUrl("/privacy"),
      lastModified: "2026-07-29",
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: absoluteUrl("/terms"),
      lastModified: "2026-07-29",
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
