/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Google Maps Platform key, from `.env.local`. Empty or missing, the card uses OpenStreetMap and shows nothing from Google. */
  readonly VITE_GOOGLE_MAPS_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
