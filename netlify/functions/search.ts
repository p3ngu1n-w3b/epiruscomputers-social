import type { Config } from "@netlify/functions";
import type { ProductSummary, SearchResponse } from "../../shared/types";
import { absoluteShop, errorResponse, jsonResponse, shopFetch } from "./lib/shop";

type SuggestItem = {
  id?: string;
  name?: string;
  brand?: string;
  price?: number;
  url?: string;
  image?: string;
};

export default async (req: Request) => {
  const query = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) {
    return jsonResponse({ query, results: [] } satisfies SearchResponse, 200, 30);
  }

  try {
    const upstream = await shopFetch(`/api/search/suggest?q=${encodeURIComponent(query)}`);
    if (!upstream.ok) return errorResponse("The shop search is unavailable right now.", 502);
    const payload = (await upstream.json()) as { results?: SuggestItem[] };
    const results: ProductSummary[] = (payload.results ?? [])
      .filter((item): item is SuggestItem & { id: string; name: string } => Boolean(item.id && item.name))
      .map((item) => ({
        id: item.id,
        name: item.name,
        brand: item.brand ?? "",
        price: typeof item.price === "number" ? item.price : null,
        url: absoluteShop(item.url || `/products/${item.id}`),
        image: absoluteShop(item.image || `/product/${item.id}/displayImage`),
        availability: "",
        specs: [],
      }));
    return jsonResponse({ query, results } satisfies SearchResponse, 200, 30);
  } catch {
    return errorResponse("Could not reach the Epirus shop.", 502);
  }
};

export const config: Config = {
  path: "/api/search",
  method: "GET",
};
