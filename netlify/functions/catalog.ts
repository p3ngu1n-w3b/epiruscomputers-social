import type { Config } from "@netlify/functions";
import { loadCatalog } from "./lib/catalog-cache";
import { errorResponse, jsonResponse } from "./lib/shop";

export default async (req: Request) => {
  const refresh = new URL(req.url).searchParams.get("refresh") === "1";
  try {
    const catalog = await loadCatalog(refresh);
    return jsonResponse(catalog, 200, refresh ? 0 : 300);
  } catch {
    return errorResponse("Could not load the live Epirus catalogue.", 502);
  }
};

export const config: Config = {
  path: "/api/catalog",
  method: "GET",
};
