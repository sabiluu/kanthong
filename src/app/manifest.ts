import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kanthong – Keuangan Keluarga",
    short_name: "Kanthong",
    description: "Satu catatan uang untuk seluruh keluarga.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAFAF7",
    theme_color: "#15803D",
    lang: "id",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
