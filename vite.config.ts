import fs from "node:fs";
import path from "node:path";
import { defineConfig, type HtmlTagDescriptor, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

function popoteLocalOverrides(): Plugin {
  return {
    name: "popote-local-overrides",
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = [];

      const localFontsCss = path.resolve(__dirname, "public/fonts/local/local-fonts.css");
      if (fs.existsSync(localFontsCss)) {
        tags.push({
          tag: "link",
          attrs: { rel: "stylesheet", href: "/fonts/local/local-fonts.css" },
          injectTo: "head",
        });
      }

      const localDataPack = path.resolve(__dirname, "public/data/local/popote-pack.json");
      if (fs.existsSync(localDataPack)) {
        tags.push({
          tag: "meta",
          attrs: { name: "popote-local-pack", content: "true" },
          injectTo: "head",
        });
      }

      return tags;
    },
  };
}

export default defineConfig({
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 4173,
    allowedHosts: true,
  },
  plugins: [
    react(),
    popoteLocalOverrides(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      includeAssets: [
        "brand/popote-favicon.svg",
        "brand/popote-apple-touch-icon-180.png",
        "brand/popote-icon-512.png",
        "brand/popote-icon-maskable-512.png",
      ],
      manifest: {
        name: "Popote",
        short_name: "Popote",
        description: "Livre de recettes familial hors ligne",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait-primary",
        background_color: "#FAF2EA",
        theme_color: "#FAF2EA",
        lang: "fr",
        icons: [
          {
            src: "/brand/popote-icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/brand/popote-icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "/brand/popote-favicon.svg",
            sizes: "any",
            type: "image/svg+xml",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2}"],
        globIgnores: ["data/local/media/**"],
        navigateFallback: "/index.html",
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.(?:png|jpg|jpeg|webp|svg)$/i,
            handler: "CacheFirst",
            options: {
              cacheName: "popote-remote-images",
              expiration: {
                maxEntries: 600,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});
