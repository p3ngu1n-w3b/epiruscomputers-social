import type { Config } from "@netlify/functions";
import { loadCatalog, specialIdSet } from "./lib/catalog-cache";
import { parseProduct, productIdFromInput } from "./lib/parse";
import { errorResponse, jsonResponse, shopFetch } from "./lib/shop";

export default async (req: Request) => {
  const params = new URL(req.url).searchParams;
  const id = productIdFromInput(params.get("id") || params.get("url") || "");
  if (!id) return errorResponse("Paste a product link from epiruscomputers.co.za.", 400);

  try {
    const [page, catalog] = await Promise.all([
      shopFetch(`/products/${id}`),
      loadCatalog(false).catch(() => null),
    ]);
    if (page.status === 404) return errorResponse("That product is not on the shop.", 404);
    if (!page.ok) return errorResponse("The shop product page is unavailable right now.", 502);
    const product = parseProduct(await page.text(), id, specialIdSet(catalog?.specials ?? []));
    if (!product) return errorResponse("This page did not include product details.", 422);
    return jsonResponse(product, 200, 120);
  } catch {
    return errorResponse("Could not reach the Epirus shop.", 502);
  }
};

export const config: Config = {
  path: "/api/product",
  method: "GET",
};
