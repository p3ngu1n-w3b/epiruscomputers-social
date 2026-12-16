import type { Config } from "@netlify/functions";
import { isShopUrl, shopFetch } from "./lib/shop";

const MAX_BYTES = 8 * 1024 * 1024;

export default async (req: Request) => {
  const src = new URL(req.url).searchParams.get("src") ?? "";
  if (!src || !isShopUrl(src)) {
    return new Response("Image URL is not on the Epirus shop.", { status: 400 });
  }

  try {
    const upstream = await shopFetch(src);
    if (!upstream.ok) return new Response("Product image is unavailable.", { status: 502 });
    const type = upstream.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return new Response("That URL is not an image.", { status: 415 });
    const bytes = await upstream.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return new Response("Image is too large.", { status: 413 });
    return new Response(bytes, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=3600",
        "Netlify-CDN-Cache-Control": "public, durable, max-age=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return new Response("Could not load the product image.", { status: 502 });
  }
};

export const config: Config = {
  path: "/api/image",
  method: "GET",
};
