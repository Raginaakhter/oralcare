/**
 * Backend connection settings.
 *
 * NEXT_PUBLIC_API_URL is the backend origin (no trailing slash, no /api/v1).
 * Every endpoint lives under `${API_URL}/api/v1`. When it is not set, production
 * builds use the live API and `next dev` uses the local backend.
 */
const DEFAULT_API_URL =
  process.env.NODE_ENV === "production" ? "https://api.oralcarebd.com" : "http://localhost:5000";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_URL).replace(/\/+$/, "");

/**
 * Optional, server-only: where the Next.js server itself reaches the backend,
 * e.g. API_INTERNAL_URL=http://127.0.0.1:5000 when both run on the same machine.
 * Server-side rendering then skips the public domain/nginx/TLS round trip. The
 * browser (and image URLs) always use NEXT_PUBLIC_API_URL.
 */
const INTERNAL_API_URL =
  typeof window === "undefined" ? process.env.API_INTERNAL_URL?.trim().replace(/\/+$/, "") : undefined;

export const API_BASE = `${INTERNAL_API_URL || API_URL}/api/v1`;

/** Image shown when a product / banner has no image of its own. */
export const PLACEHOLDER_IMAGE = "/images/logo.png";

/** http://localhost:5000/x or http://127.0.0.1:3000/x → "/x" (null for anything else). */
const LOCAL_ORIGIN = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/[^\s]*)$/i;

/**
 * When set, uploads live on Cloudinary (the backend's CLOUDINARY_* settings): legacy
 * /uploads/<category>/<file> references load from their copy made by the backend's
 * `npm run migrate:uploads-to-cloudinary`, at <folder>/uploads/<category>/<file>.
 */
const CLOUDINARY_CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() || "";
const CLOUDINARY_FOLDER = (process.env.NEXT_PUBLIC_CLOUDINARY_FOLDER?.trim() || "oralcarebd").replace(/^\/+|\/+$/g, "");

/**
 * The single place that turns a stored image reference into a URL the browser can load.
 * - New uploads are full Cloudinary URLs and pass through, like any other absolute URL.
 * - `/uploads/...` paths (older uploads): their Cloudinary copy when
 *   NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME is set, otherwise the backend (API origin).
 * - Links saved during local development (`http://localhost:5000/uploads/...`,
 *   `http://localhost:3000/images/...`) are read as their path, so they work in every
 *   environment instead of pointing at the developer's machine.
 * - `data:` URIs and site paths (`/images/...` in public/) pass through.
 */
export function assetUrl(src?: string | null): string {
  let s = src?.trim();
  if (!s) return PLACEHOLDER_IMAGE;
  const local = s.match(LOCAL_ORIGIN);
  if (local) s = local[1];
  if (s.startsWith("/uploads/")) {
    return CLOUDINARY_CLOUD
      ? `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/image/upload/${CLOUDINARY_FOLDER}${s}`
      : `${API_URL}${s}`;
  }
  return s;
}

/** next/image can only optimise local files and configured hosts; skip it for the rest. */
export function isRemoteImage(src: string): boolean {
  return /^https?:\/\//i.test(src) || src.startsWith("data:");
}
