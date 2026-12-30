import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Epixodo",
    short_name: "Epixodo",
    description: "Tu espacio personal para planificar y llevar el día a día.",
    lang: "es-AR",
    start_url: "/",
    scope: "/",
    shortcuts: [{
      name: "Epi Pocket", url: "/pocket", description: "Tus tareas en la pantalla externa",
      icons: [{ src: "/icons/epixodo-192.png", sizes: "192x192", type: "image/png" }],
    }],
    display: "standalone",
    background_color: "#121c21",
    theme_color: "#101e23",
    icons: [
      { src: "/icons/epixodo-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/epixodo-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/epixodo-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
