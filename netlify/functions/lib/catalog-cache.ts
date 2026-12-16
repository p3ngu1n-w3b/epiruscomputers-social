import { getStore } from "@netlify/blobs";
import type { CatalogResponse, ProductSummary } from "../../../shared/types";
import { countProducts, parseSpecials } from "./parse";
import { shopFetch } from "./shop";

const CACHE_KEY = "catalog-v1";
const TTL_MS = 60 * 60 * 1000;

type CachedCatalog = CatalogResponse & { fetchedAtMs: number };

async function readCache(): Promise<CachedCatalog | null> {
  try {
    const store = getStore("social-studio");
    const cached = await store.get(CACHE_KEY, { type: "json" });
    if (!cached || typeof cached !== "object") return null;
    return cached as CachedCatalog;
  } catch {
    return null;
  }
}

async function writeCache(catalog: CachedCatalog): Promise<void> {
  try {
    const store = getStore("social-studio");
    await store.setJSON(CACHE_KEY, catalog);
  } catch {
    // The studio still works when Blobs is unavailable. The next request fetches live.
  }
}

async function fetchCatalog(): Promise<CachedCatalog> {
  const [sitemapResult, specialsResult] = await Promise.all([shopFetch("/sitemap.xml"), shopFetch("/specials")]);
  if (!sitemapResult.ok) throw new Error(`Sitemap request failed (${sitemapResult.status}).`);
  if (!specialsResult.ok) throw new Error(`Specials request failed (${specialsResult.status}).`);
  const [sitemapXml, specialsHtml] = await Promise.all([sitemapResult.text(), specialsResult.text()]);
  const fetchedAtMs = Date.now();
  return {
    fetchedAt: new Date(fetchedAtMs).toISOString(),
    fetchedAtMs,
    productCount: countProducts(sitemapXml),
    specials: parseSpecials(specialsHtml),
  };
}

export async function loadCatalog(force = false): Promise<CatalogResponse> {
  if (!force) {
    const cached = await readCache();
    if (cached && Date.now() - cached.fetchedAtMs < TTL_MS) {
      return {
        fetchedAt: cached.fetchedAt,
        productCount: cached.productCount,
        specials: cached.specials,
      };
    }
  }
  const fresh = await fetchCatalog();
  await writeCache(fresh);
  return {
    fetchedAt: fresh.fetchedAt,
    productCount: fresh.productCount,
    specials: fresh.specials,
  };
}

export function specialIdSet(specials: ProductSummary[]): Set<string> {
  return new Set(specials.map((item) => item.id.toLowerCase()));
}
