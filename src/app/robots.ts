import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/** Leidžiame ieškikliams ir Paddle tikrintuvui matyti viešus puslapius; programos vidus ir API neindeksuojami. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/salygos", "/grazinimai", "/privatumas", "/registracija", "/prisijungimas"], disallow: ["/api/", "/d/", "/sms", "/valdymas", "/darbai"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
