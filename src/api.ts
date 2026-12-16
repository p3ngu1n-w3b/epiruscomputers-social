import type { CatalogResponse, ProductDetail, SearchResponse } from "../shared/types";

async function readJson<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.error || "The studio could not reach the shop.");
  }
  return payload as T;
}

export function productIdFromInput(value: string): string | null {
  const trimmed = value.trim();
  if (/^[a-f0-9]{24}$/i.test(trimmed)) return trimmed.toLowerCase();
  return trimmed.match(/products\/([a-f0-9]{24})/i)?.[1]?.toLowerCase() ?? null;
}

export function proxiedImage(src: string): string {
  return `/api/image?src=${encodeURIComponent(src)}`;
}

export async function searchProducts(query: string): Promise<SearchResponse> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { cache: "no-store" });
  return readJson<SearchResponse>(response);
}

export async function loadCatalog(refresh = false): Promise<CatalogResponse> {
  const response = await fetch(refresh ? "/api/catalog?refresh=1" : "/api/catalog", { cache: "no-store" });
  return readJson<CatalogResponse>(response);
}

export async function loadProduct(idOrUrl: string): Promise<ProductDetail> {
  const response = await fetch(`/api/product?id=${encodeURIComponent(idOrUrl)}`, { cache: "no-store" });
  return readJson<ProductDetail>(response);
}
