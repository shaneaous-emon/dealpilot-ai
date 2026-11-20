import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "DealPilot AI",
    short_name: "DealPilot",
    description:
      "AI Sales Operating System — Research smarter. Follow up faster. Close better.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f6f6f6",
    theme_color: "#171717",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
