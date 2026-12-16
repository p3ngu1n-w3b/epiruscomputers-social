import type { ProductDetail, ProductSummary, SpecPair } from "../../../shared/types";
import { absoluteShop, decodeHtml, emptySummary, parseZar, shopUrl } from "./shop";

type JsonRecord = Record<string, unknown>;

export function parseSpecials(html: string): ProductSummary[] {
  const start = html.indexOf("specials-results");
  const slice = start >= 0 ? html.slice(start) : html;
  const end = slice.search(/<\/section>/i);
  const region = end > 0 ? slice.slice(0, end) : slice;
  const cards = region.split("<article").slice(1);
  const seen = new Set<string>();
  const specials: ProductSummary[] = [];

  for (const card of cards) {
    const id = card.match(/\/products\/([a-f0-9]{24})/i)?.[1];
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const name = decodeHtml(
      card.match(/product-card-title[^>]*>([^<]+)/i)?.[1] ||
        card.match(/alt="([^"]+)"/i)?.[1] ||
        "Product",
    );
    const image = absoluteShop(card.match(/<img[^>]+src="([^"]+)"/i)?.[1] || `/product/${id}/displayImage`);
    const price = parseZar(card.match(/catalog-price[^>]*>([^<]+)/i)?.[1]);
    const availabilityBlock =
      card.match(/<div class="catalog-chip catalog-availability">[\s\S]*?<\/div>/i)?.[0] ?? "";
    const availability = tidyAvailability(decodeHtml(availabilityBlock));
    const specBlock = card.match(/catalog-spec-tags[\s\S]*?<\/ul>/i)?.[0] ?? "";
    const specs = [...specBlock.matchAll(/<li[^>]*>([^<]*)<\/li>/gi)]
      .map((match) => decodeHtml(match[1] ?? ""))
      .filter(Boolean)
      .slice(0, 4);
    const brand = decodeHtml(card.match(/catalog-brand[^>]*>([^<]+)/i)?.[1] || "");

    specials.push(
      emptySummary({
        id,
        name,
        brand,
        price,
        url: shopUrl(`/products/${id}`),
        image,
        availability,
        specs,
      }),
    );
  }

  return specials;
}

export function countProducts(sitemapXml: string): number {
  const ids = new Set<string>();
  for (const match of sitemapXml.matchAll(/\/products\/([a-f0-9]{24})/gi)) {
    if (match[1]) ids.add(match[1].toLowerCase());
  }
  return ids.size;
}

function collectNodes(value: unknown, out: JsonRecord[]): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectNodes(item, out);
    return;
  }
  const record = value as JsonRecord;
  out.push(record);
  if (record["@graph"]) collectNodes(record["@graph"], out);
}

function asTypeList(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  return [];
}

function productNodes(html: string): JsonRecord[] {
  const nodes: JsonRecord[] = [];
  for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      collectNodes(JSON.parse(match[1] ?? ""), nodes);
    } catch {
      // Ignore broken JSON-LD blocks and keep looking.
    }
  }
  return nodes.filter((node) => asTypeList(node["@type"]).includes("Product"));
}

function offerList(offers: unknown): JsonRecord[] {
  if (!offers) return [];
  if (Array.isArray(offers)) return offers.filter((item): item is JsonRecord => !!item && typeof item === "object");
  if (typeof offers === "object") return [offers as JsonRecord];
  return [];
}

function offerAmount(offers: JsonRecord[], kind: "eft" | "card"): number | null {
  const named = offers.find((offer) => {
    const name = String(offer.name ?? "").toLowerCase();
    return kind === "eft" ? name.includes("eft") : name.includes("card") || name.includes("gateway");
  });
  const chosen = named ?? (kind === "eft" ? offers[0] : undefined);
  const price = chosen?.price;
  if (typeof price === "number") return price;
  if (typeof price === "string") return parseZar(price);
  return null;
}

function specPairs(html: string): SpecPair[] {
  const pairs: SpecPair[] = [];
  const seen = new Set<string>();
  for (const match of html.matchAll(/<dt>([^<]+)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/gi)) {
    const label = decodeHtml(match[1] ?? "");
    const value = decodeHtml(match[2] ?? "");
    const key = label.toLowerCase();
    if (!label || !value || seen.has(key)) continue;
    if (/sku|category|brand/.test(key)) continue;
    seen.add(key);
    pairs.push({ label, value });
  }
  return pairs.slice(0, 8);
}

function cardPoints(pairs: SpecPair[], description: string): string[] {
  const short = pairs.map((pair) => pair.value).filter((value) => value.length > 0 && value.length <= 42);
  if (short.length) return short.slice(0, 3);
  const lined = descriptionPoints(description).filter((line) => line.length <= 70);
  if (lined.length) return lined.slice(0, 3);
  return description
    .replace(/\s+/g, " ")
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 8)
    .slice(0, 2)
    .map((sentence) => {
      if (sentence.length <= 90) return sentence;
      const cut = sentence.slice(0, 89);
      const space = cut.lastIndexOf(" ");
      return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
    });
}

function descriptionPoints(description: string): string[] {
  return description
    .split(/\r?\n/)
    .map((line) => line.replace(/^quick spec:\s*/i, "").trim())
    .filter((line) => line && !/^quick spec:?$/i.test(line))
    .map((line) => {
      const parts = line.split(/\s+[–—-]\s+/);
      return (parts.length > 1 ? parts.slice(1).join(" – ") : line).trim();
    })
    .filter((line) => line.length > 1)
    .slice(0, 3);
}

function brandName(node: JsonRecord, html: string): string {
  const brand = node.brand;
  if (brand && typeof brand === "object" && "name" in brand && typeof brand.name === "string") return brand.name;
  if (typeof brand === "string") return brand;
  return decodeHtml(html.match(/<dt>\s*Brand\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/i)?.[1] || "");
}

export function tidyAvailability(value: string): string {
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) return "";
  const count = text.match(/stock:\s*(\d+)/i)?.[1];
  if (/in stock/i.test(text) && !/out of stock/i.test(text)) {
    return count ? `In stock · ${count} available` : "In stock";
  }
  if (/enquire/i.test(text)) return "Availability: Enquire";
  if (/pre-?order/i.test(text)) return "Pre-order";
  return text;
}

function availabilityLabel(html: string, offers: JsonRecord[]): { availability: string; inStock: boolean } {
  const pill = decodeHtml(html.match(/class="status-pill[^"]*"[^>]*>([^<]+)/i)?.[1] || "");
  const schema = offers.map((offer) => String(offer.availability ?? "")).join(" ");
  let availability = tidyAvailability(pill);
  if (!availability) {
    if (schema.includes("InStock")) availability = "In stock";
    else if (schema.includes("PreOrder")) availability = "Pre-order";
    else if (schema.includes("OutOfStock")) availability = "Availability: Enquire";
    else availability = "Check stock in store";
  }
  const inStock = /^in stock/i.test(availability);
  return { availability, inStock };
}

export function parseProduct(html: string, id: string, specialIds: Set<string>): ProductDetail | null {
  const nodes = productNodes(html);
  const node =
    nodes.find((item) => String(item.url ?? "").toLowerCase().includes(id.toLowerCase())) ??
    nodes.find((item) => typeof item.sku === "string") ??
    null;
  if (!node) return null;

  const offers = offerList(node.offers);
  const images = (Array.isArray(node.image) ? node.image : [node.image])
    .filter((item): item is string => typeof item === "string")
    .filter((item) => !item.includes("/social-image/"));
  const pairs = specPairs(html);
  const description = String(node.description ?? "").replace(/\r\n/g, "\n").trim();
  const points = cardPoints(pairs, description);
  const stock = availabilityLabel(html, offers);
  const name = decodeHtml(String(node.name ?? "Product"));
  const category = decodeHtml(String(node.category ?? ""));

  return {
    ...emptySummary({
      id,
      name,
      brand: brandName(node, html),
      price: offerAmount(offers, "eft"),
      url: typeof node.url === "string" ? node.url : shopUrl(`/products/${id}`),
      image: images[0] || shopUrl(`/product/${id}/displayImage`),
      availability: stock.availability,
      specs: points,
    }),
    sku: typeof node.sku === "string" ? node.sku : "",
    category,
    description,
    points,
    specPairs: pairs,
    cardPrice: offerAmount(offers, "card"),
    inStock: stock.inStock,
    isSpecial: specialIds.has(id.toLowerCase()),
  };
}

export function productIdFromInput(value: string): string | null {
  const trimmed = value.trim();
  if (/^[a-f0-9]{24}$/i.test(trimmed)) return trimmed.toLowerCase();
  if (!/products\/[a-f0-9]{24}/i.test(trimmed)) return null;
  return trimmed.match(/products\/([a-f0-9]{24})/i)?.[1]?.toLowerCase() ?? null;
}
