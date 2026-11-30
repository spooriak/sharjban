import type { MetadataRoute } from "next";

/** PWA manifest — scoped to the application's own origin/subdomain only. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "شارژبان — سامانه مدیریت ساختمان",
    short_name: "شارژبان",
    description: "مدیریت شارژ، هزینه‌ها و امور مالی ساختمان",
    lang: "fa",
    dir: "rtl",
    start_url: "/buildings",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f7f8f5",
    theme_color: "#163b35",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
