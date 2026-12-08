import type { Gender } from '@/types';

/**
 * Maps every catalog category slug to one of the folders under
 * public/images/products/<gender>/<folder>/ (see that directory for the full
 * scaffolded list).
 */
const CATEGORY_FOLDER_MAP: Record<string, string> = {
  // Men — shirts
  'formal-shirts': 'formal-shirts',
  'casual-shirts': 'casual-shirts',
  // These 4 used to fall back to a shared folder (casual-shirts/tshirts) before each got its own
  // real, dedicated photography — see scripts/curatedShirtsTshirtsData.ts and productImageManifest.ts.
  'printed-shirts': 'Printed-Shirts',
  'solid-shirts': 'Solid-Shirts',
  'cotton-shirts': 'Cotton-Shirts',
  // These 11 used to fall back to a shared folder (casual-shirts/tshirts/jeans/jackets/hoodies/
  // accessories) before each got its own real, dedicated photography — see
  // scripts/curatedApparelData.ts and productImageManifest.ts.
  kurtas: 'Kurta',
  // Men — t-shirts
  'polo-tshirts': 'polo-tshirts',
  'round-neck-tshirts': 'Round Neck T-Shirts',
  'oversized-tshirts': 'Oversized T-Shirts',
  'henley-tshirts': 'Henley T-Shirts',
  innerwear: 'Innerwear',
  // Men — bottomwear
  'slim-jeans': 'Slim Jeans',
  'regular-jeans': 'Regular Jeans',
  'cargo-pants': 'Cargo Pants',
  joggers: 'Joggers',
  shorts: 'Shorts',
  'formal-pants': 'Formal Pants',
  // Men — outerwear
  blazers: 'Blazers',
  jackets: 'jackets',
  sherwanis: 'Sherwani',
  hoodies: 'hoodies',
  sweatshirts: 'Sweatshirts',
  // Men — essentials
  belts: 'Belts',
  vests: 'Vests',

  // Kids
  'kids-tshirts': 'tshirts',
  'kids-shirts': 'shirts',
  // These 3 used to fall back to a shared folder (shirts/jeans) before each got its own real,
  // dedicated photography — see scripts/curatedKidsData.ts and productImageManifest.ts.
  'school-uniform': 'School Uniform',
  'kids-party-wear': 'Party Wear',
  'kids-joggers': 'Joggers',
  'kids-jeans': 'jeans',
  'kids-shorts': 'shorts',
  'kids-hoodies': 'hoodies',
  'kids-jackets': 'jackets',
};

export function getImageFolder(categorySlug: string): string {
  return CATEGORY_FOLDER_MAP[categorySlug] ?? 'general';
}

/**
 * The public/images/products/<gender>/<folder>/ convention every product's photography follows —
 * this is also the exact <gender>/<folder>/ prefix used by scripts/seedFirestore.ts when assigning
 * on-disk photos to seeded products, so the same file can live in either place under an identical
 * path. This module is intentionally environment-agnostic (no Firebase client, no import.meta.env)
 * since it's imported by both the browser bundle and the Node.js seed script — see productService.ts
 * for where a live product's own image_url/thumbnail_url/gallery_images fields take over.
 */
export function getProductImageBasePath(gender: Gender, categorySlug: string): string {
  return `${gender}/${getImageFolder(categorySlug)}`;
}

/**
 * Resolves a product image filename to its path under public/images/products/. Nothing is
 * generated here: until a real file is uploaded to that path, the URL simply 404s and
 * <ProductImage>'s error fallback takes over.
 *
 * Folder/file segments are URL-encoded individually — some of the newer category folders (e.g.
 * "Round Neck T-Shirts") contain literal spaces, which must be encoded per-segment (not as one
 * encoded whole, which would also escape the `/` separators and produce a malformed path).
 */
export function resolveProductImagePath(gender: Gender, categorySlug: string, filename: string): string {
  const folder = getImageFolder(categorySlug);
  return `/images/products/${encodeURIComponent(gender)}/${encodeURIComponent(folder)}/${encodeURIComponent(filename)}`;
}

export interface ProductImageSet {
  imageUrl: string;
  thumbnailUrl: string;
  galleryImages: string[];
}

/** Shown for any product that has no real photography of its own — never another product's photo.
 *  Every remaining category in the catalog has real, dedicated photography (see the image audit
 *  report), so this is a pure safety net at this point, not something any seeded product actually
 *  hits. */
export const PLACEHOLDER_IMAGE_PATH = '/images/placeholder-shirt.webp';

const PLACEHOLDER_IMAGE_SET: ProductImageSet = {
  imageUrl: PLACEHOLDER_IMAGE_PATH,
  thumbnailUrl: PLACEHOLDER_IMAGE_PATH,
  galleryImages: [PLACEHOLDER_IMAGE_PATH],
};

export interface ColorPhotoSet {
  color: string;
  images: string[];
}

export interface RealProductPhotography extends ProductImageSet {
  perColor: ColorPhotoSet[];
  /** Authoritative colors for this product — replaces whatever colors the generator randomly picked, so the displayed color name always matches what's actually photographed. */
  colors: { name: string; hex: string }[];
}

interface PhotographyEntry {
  gender: Gender;
  categorySlug: string;
  /** One entry per color, in display order. The color's own photo set lives at the same index in photoSetsByColorIndex. */
  colors: { name: string; hex: string }[];
  photoSetsByColorIndex: string[][];
}

/**
 * Real photography, verified image-by-image and bound to specific products by their unique slug
 * (never by name — two generated products can share a display name, but slugs are always unique).
 * Every file below was visually confirmed to show the stated garment/color, and every entry here
 * was grouped by matching model + background + pose across images — never assumed from filename
 * or product name alone. Files with a marketplace watermark, a third-party brand logo, or that
 * weren't a garment photo at all were excluded entirely and are not referenced anywhere.
 *
 * `colors` is authoritative here (see RealProductPhotography.colors) — the bound product's
 * generated colors are overridden to match, so what the customer sees always agrees with what's
 * photographed. Products not listed here show only the shared placeholder.
 */
export const REAL_PRODUCT_PHOTOGRAPHY: Record<string, PhotographyEntry> = {
  'ashworth-studio-signature-skinny-fit-formal-shirt-formal-shirts-150': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Sage Green', hex: '#8FA888' }],
    photoSetsByColorIndex: [['FS001-1.webp', 'FS001-2.webp', 'FS001-3.webp', 'FS001-4.webp']],
  },
  'ashworth-studio-signature-teal-skinny-fit-formal-shirt-formal-shirts-151': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Teal', hex: '#1F6F6B' }],
    photoSetsByColorIndex: [['FS002-1.webp', 'FS002-2.webp', 'FS002-3.webp', 'FS002-4.webp']],
  },
  'urban-threadworks-everyday-tailored-fit-formal-shirt-formal-shirts-2': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'White', hex: '#FFFFFF' }],
    photoSetsByColorIndex: [['FS003-1.webp', 'FS003-2.webp', 'FS003-3.webp', 'FS003-4.webp', 'FS003-5.webp', 'FS003-6.webp']],
  },
  'bellcrest-urban-regular-fit-formal-shirt-formal-shirts-3': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Purple', hex: '#6A3B6E' }],
    photoSetsByColorIndex: [['FS004-1.jpeg', 'FS004-2.jpeg', 'FS004-3.jpeg', 'FS004-4.jpeg']],
  },
  'rugged-anchor-modern-tailored-fit-formal-shirt-formal-shirts-4': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Teal', hex: '#1F6F6B' }],
    photoSetsByColorIndex: [['FS007-1.jpg', 'FS007-2.jpg', 'FS007-3.jpg', 'FS007-4.jpg', 'FS007-5.jpg']],
  },
  'kingsley-sons-comfort-fit-oversized-fit-formal-shirt-formal-shirts-5': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Mint Green', hex: '#A8D5BA' }],
    photoSetsByColorIndex: [['FS008-1.jpg', 'FS008-2.jpg', 'FS008-3.jpg', 'FS008-4.jpg']],
  },
  'milano-vault-everyday-slim-fit-formal-shirt-formal-shirts-6': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Black', hex: '#1C1C1C' }],
    photoSetsByColorIndex: [['FS009-1.jpg', 'FS009-2.jpg', 'FS009-3.jpg', 'FS009-4.jpg', 'FS009-5.jpg']],
  },
  'voltage-athletics-comfort-fit-slim-fit-formal-shirt-formal-shirts-7': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'White', hex: '#FFFFFF' }],
    photoSetsByColorIndex: [['FS010-1.jpg', 'FS010-2.jpg', 'FS010-3.jpg', 'FS010-4.jpg', 'FS010-5.jpg']],
  },
  'basecamp-supply-co-everyday-oversized-fit-formal-shirt-formal-shirts-8': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'White', hex: '#FFFFFF' }],
    photoSetsByColorIndex: [['FS011-1.jpg', 'FS011-2.jpg', 'FS011-3.jpg', 'FS011-4.jpg', 'FS011-5.jpg', 'FS011-6.jpg']],
  },
  'loom-fold-urban-oversized-fit-formal-shirt-formal-shirts-9': {
    gender: 'men',
    categorySlug: 'formal-shirts',
    colors: [{ name: 'Maroon', hex: '#6B1F2B' }],
    photoSetsByColorIndex: [['FS014-1.jpg', 'FS014-2.jpg', 'FS014-3.jpg', 'FS014-4.jpg', 'FS014-5.jpg']],
  },
};

/**
 * Looks up real, uploaded photography for one exact product by its unique slug, split per color
 * variant, with the authoritative color list to override the generator's random pick. Returns null
 * for every other product — the overwhelming majority — which must show the shared placeholder
 * instead of borrowing another product's images.
 */
export function getRealProductPhotography(productSlug: string): RealProductPhotography | null {
  const entry = REAL_PRODUCT_PHOTOGRAPHY[productSlug];
  if (!entry) return null;

  const perColor: ColorPhotoSet[] = entry.colors.map((color, i) => {
    const files = entry.photoSetsByColorIndex[i] ?? [];
    return { color: color.name, images: files.map((filename) => resolveProductImagePath(entry.gender, entry.categorySlug, filename)) };
  });

  const galleryImages = perColor.flatMap((set) => set.images);
  return { imageUrl: galleryImages[0], thumbnailUrl: galleryImages[0], galleryImages, perColor, colors: entry.colors };
}

/**
 * Builds the thumbnail/main/gallery image paths for one product. Every product without real,
 * explicitly-uploaded photography of its own (see getRealProductPhotography) shows only the shared
 * placeholder — never another product's photos.
 */
export function buildProductImageSet(productSlug: string): ProductImageSet {
  return getRealProductPhotography(productSlug) ?? PLACEHOLDER_IMAGE_SET;
}

export interface VerifiedColor {
  name: string;
  hex: string;
}

/**
 * Code -> hand-verified color, independent of which (mock-catalog-era) product slug a photo set was
 * originally bound to — e.g. "FS004" -> Purple. This is what lets a freshly-generated product (with
 * a brand-new random slug/id) that happens to reuse code FS004's photos still get assigned the
 * CORRECT color instead of an arbitrary random one. Built once from REAL_PRODUCT_PHOTOGRAPHY.
 */
const CODE_TO_VERIFIED_COLOR: Map<string, VerifiedColor> = (() => {
  const map = new Map<string, VerifiedColor>();
  for (const entry of Object.values(REAL_PRODUCT_PHOTOGRAPHY)) {
    entry.colors.forEach((color, i) => {
      (entry.photoSetsByColorIndex[i] ?? []).forEach((filename) => {
        const code = filename.split('-')[0];
        map.set(code, color);
      });
    });
  }
  return map;
})();

/** Hand-verified color for a real photo's product code (e.g. "FS004" -> Purple), if any is known. */
export function getVerifiedColorForCode(code: string): VerifiedColor | null {
  return CODE_TO_VERIFIED_COLOR.get(code) ?? null;
}

/** Same lookup, from a full image URL/filename (extracts the leading code, e.g. ".../FS004-1.jpeg" -> "FS004"). */
export function getVerifiedColorForImageUrl(url: string): VerifiedColor | null {
  const match = url.match(/([A-Za-z]+\d+)-\d+\.\w+$/);
  return match ? getVerifiedColorForCode(match[1]) : null;
}
