import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "intention — Быстрые конфиденциальные встречи",
    short_name: "intention",
    description:
      "Спонтанные свидания и встречи с чётким намерением, дедлайном выбора и исчезающими чатами.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
