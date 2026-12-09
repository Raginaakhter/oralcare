/**
 * Presentation-only defaults. All catalog and content data comes from the API.
 */

/** Colour treatments (and a default icon) cycled across categories in the strip/menus. */
export const categories = [
  { img: "/images/cat-specials.png", bg: "bg-teal-100", border: "border-teal-200", ring: "ring-teal-400" },
  { img: "/images/cat-toothbrush.png", bg: "bg-sky-100", border: "border-sky-200", ring: "ring-sky-400" },
  { img: "/images/cat-mouthwash.png", bg: "bg-violet-100", border: "border-violet-200", ring: "ring-violet-400" },
  { img: "/images/cat-whitening.png", bg: "bg-pink-100", border: "border-pink-200", ring: "ring-pink-400" },
  { img: "/images/cat-toothpaste.png", bg: "bg-amber-100", border: "border-amber-200", ring: "ring-amber-400" },
  { img: "/images/cat-floss.png", bg: "bg-emerald-100", border: "border-emerald-200", ring: "ring-emerald-400" },
  { img: "/images/cat-kids.png", bg: "bg-indigo-100", border: "border-indigo-200", ring: "ring-indigo-400" },
];

const SLUG_CATEGORY_IMAGES: Record<string, string> = {
  specials: "/images/cat-specials.png",
  toothbrushes: "/images/cat-toothbrush.png",
  "floss-mouthwash": "/images/cat-mouthwash.png",
  "teeth-whitening": "/images/cat-whitening.png",
  toothpaste: "/images/cat-toothpaste.png",
  "electric-brushes": "/images/cat-electric-brush.png",
  floss: "/images/cat-floss.png",
  kids: "/images/cat-kids.png",
};

/**
 * Returns a high-contrast category image. Uses admin-uploaded custom images when present,
 * and upgrades empty or legacy `/uploads/product/cat-*` / `/images/cat-*` placeholders
 * to crisp local pastel-backed product imagery.
 */
export function resolveCategoryImage(
  category: { slug?: string; image?: string | null },
  index = 0
): string {
  const img = category.image?.trim();
  const isDefaultPlaceholder =
    !img || img.startsWith("/uploads/product/cat-") || img.startsWith("/images/cat-");
  if (!isDefaultPlaceholder && img) return img;
  if (category.slug && SLUG_CATEGORY_IMAGES[category.slug]) {
    return SLUG_CATEGORY_IMAGES[category.slug];
  }
  return categories[index % categories.length].img;
}
