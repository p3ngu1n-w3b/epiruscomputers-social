import type { ProductSummary } from "../../../shared/types";

export const SHOP_ORIGIN = "https://www.epiruscomputers.co.za";

const SHOP_HOSTS = new Set(["epiruscomputers.co.za", "www.epiruscomputers.co.za"]);

const SHOP_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-ZA,en;q=0.9",
};

export function shopUrl(path: string): string {
  return new URL(path, SHOP_ORIGIN).href;
}

export function isShopUrl(value: string): boolean {
  try {
    const url = new URL(value, SHOP_ORIGIN);
    return url.protocol === "https:" && SHOP_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

export async function shopFetch(path: string): Promise<Response> {
  const url = path.startsWith("http") ? path : shopUrl(path);
  if (!isShopUrl(url)) {
    throw new Error("Refusing to fetch a URL outside the Epirus shop.");
  }
  return fetch(url, {
    headers: SHOP_HEADERS,
    signal: AbortSignal.timeout(20_000),
  });
}

export function decodeHtml(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;|&#8211;/gi, "–")
    .replace(/&mdash;|&#8212;/gi, "—")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseZar(value: string | null | undefined): number | null {
  if (!value) return null;
  const cleaned = value.replace(/[^\d,.\s]/g, "").replace(/\s/g, "");
  if (!cleaned) return null;
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized = cleaned;
  if (lastComma >= 0 && lastComma > lastDot) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else {
    normalized = cleaned.replace(/,/g, "");
  }
  const amount = Number(normalized);
  return Number.isFinite(amount) ? amount : null;
}

export function absoluteShop(path: string): string {
  if (!path) return "";
  return new URL(path, SHOP_ORIGIN).href;
}

export function emptySummary(partial: Partial<ProductSummary> & Pick<ProductSummary, "id" | "name">): ProductSummary {
  return {
    brand: "",
    price: null,
    url: shopUrl(`/products/${partial.id}`),
    image: shopUrl(`/product/${partial.id}/displayImage`),
    availability: "",
    specs: [],
    ...partial,
  };
}

export function jsonResponse(data: unknown, status = 200, cacheSeconds = 60): Response {
  const browserCache = status === 200 ? `public, max-age=${cacheSeconds}` : "no-store";
  const cdnCache =
    status === 200
      ? `public, durable, max-age=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 2}`
      : "public, max-age=0, must-revalidate";
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": browserCache,
      "Netlify-CDN-Cache-Control": cdnCache,
    },
  });
}

export function errorResponse(message: string, status: number): Response {
  return jsonResponse({ error: message }, status, 0);
}
