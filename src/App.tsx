import { useEffect, useRef, useState } from "react";
import type { CatalogResponse, ProductDetail, ProductSummary } from "../shared/types";
import { loadCatalog, loadProduct, productIdFromInput, proxiedImage, searchProducts } from "./api";
import { buildCaptions, formatZar } from "./captions";
import { cardFileName, type CardFormat, drawProductCard, FORMATS, loadCardFonts, renderCardBlob } from "./card";

const META_COMPOSER = "https://business.facebook.com/latest/composer/";

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function ProductButton({
  item,
  active,
  onPick,
}: {
  item: ProductSummary;
  active: boolean;
  onPick: (id: string) => void;
}) {
  return (
    <button type="button" className={active ? "product-option active" : "product-option"} onClick={() => onPick(item.id)}>
      {item.image ? (
        <img src={proxiedImage(item.image)} alt="" />
      ) : (
        <span className="thumb-fallback" />
      )}
      <span>
        <strong>{item.name}</strong>
        <small>{item.brand || item.availability || "Epirus Computers"}</small>
        <em className="price">{formatZar(item.price)}</em>
      </span>
    </button>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const captionRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductSummary[]>([]);
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [productError, setProductError] = useState("");
  const [productLoading, setProductLoading] = useState(false);
  const [format, setFormat] = useState<CardFormat>("square");
  const [channel, setChannel] = useState<"facebook" | "instagram">("instagram");
  const [captions, setCaptions] = useState({ facebook: "", instagram: "" });
  const [notice, setNotice] = useState("");
  const [imageTick, setImageTick] = useState(0);

  useEffect(() => {
    void loadCardFonts();
  }, []);

  async function refreshCatalog(force = false) {
    setCatalogLoading(true);
    setCatalogError("");
    try {
      setCatalog(await loadCatalog(force));
    } catch (error) {
      setCatalogError(errorMessage(error, "Could not load specials."));
    } finally {
      setCatalogLoading(false);
    }
  }

  useEffect(() => {
    void refreshCatalog(false);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError("");
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(() => {
      void (async () => {
        setSearching(true);
        try {
          const data = await searchProducts(trimmed);
          setResults(data.results);
          setSearchError(data.results.length ? "" : "No products matched that search.");
        } catch (error) {
          setResults([]);
          setSearchError(errorMessage(error, "Search failed."));
        } finally {
          setSearching(false);
        }
      })();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!product) return;
    setCaptions(buildCaptions(product));
    setNotice("");
  }, [product]);

  useEffect(() => {
    imageRef.current = null;
    if (!product?.image) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      imageRef.current = image;
      setImageTick((value) => value + 1);
    };
    image.onerror = () => {
      if (cancelled) return;
      imageRef.current = null;
      setImageTick((value) => value + 1);
    };
    image.src = proxiedImage(product.image);
    return () => {
      cancelled = true;
    };
  }, [product]);

  useEffect(() => {
    if (!product || !canvasRef.current) return;
    drawProductCard(canvasRef.current, product, format, imageRef.current);
  }, [product, format, imageTick]);

  async function openProduct(id: string) {
    setProductLoading(true);
    setProductError("");
    try {
      setProduct(await loadProduct(id));
    } catch (error) {
      setProduct(null);
      setProductError(errorMessage(error, "Could not open that product."));
    } finally {
      setProductLoading(false);
    }
  }

  function openPastedLink() {
    const id = productIdFromInput(urlInput);
    if (!id) {
      setProductError("Paste a product link from epiruscomputers.co.za.");
      return;
    }
    void openProduct(id);
  }

  function downloadBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function downloadCurrent() {
    if (!product) return;
    const blob = await renderCardBlob(product, format, imageRef.current);
    downloadBlob(blob, cardFileName(product, format));
    setNotice(`Downloaded the ${FORMATS[format].label.toLowerCase()} image.`);
  }

  async function handoff(target: "facebook" | "instagram") {
    if (!product) return;
    const nextFormat: CardFormat = target === "instagram" ? "square" : "landscape";
    const popup = window.open(META_COMPOSER, "_blank", "noopener,noreferrer");
    setFormat(nextFormat);
    setChannel(target);
    try {
      const blob = await renderCardBlob(product, nextFormat, imageRef.current);
      downloadBlob(blob, cardFileName(product, nextFormat));
      let copied = true;
      try {
        await navigator.clipboard.writeText(captions[target]);
      } catch {
        copied = false;
        captionRef.current?.focus();
        captionRef.current?.select();
      }
      const place = target === "facebook" ? "Facebook" : "Instagram";
      if (!popup) {
        setNotice(
          copied
            ? `Caption copied and the image downloaded. Allow pop-ups, then open Meta Business Suite, upload the image, and paste the caption for ${place}.`
            : "The image downloaded. Copy the caption below, then open Meta Business Suite and paste it.",
        );
        return;
      }
      setNotice(
        copied
          ? `Caption copied. Upload the downloaded image in Meta Business Suite and paste it to post on ${place}.`
          : "Meta Business Suite is open and the image downloaded. Copy the caption below and paste it there.",
      );
    } catch (error) {
      setNotice(errorMessage(error, "Could not prepare the post."));
    }
  }

  const caption = captions[channel];

  return (
    <div className="app">
      <header className="site-header">
        <div>
          <div className="brand-mark" />
          <h1>EPIRUS SOCIAL STUDIO</h1>
          <p>Turn a live shop product into a Facebook or Instagram post.</p>
        </div>
        <p className="shop-count">
          {catalog ? `${catalog.productCount.toLocaleString("en-ZA")} products on the shop` : "Live shop catalogue"}
        </p>
      </header>
      <main className="workspace">
        <section className="panel picker">
          <label className="field">
            <span>Search the shop</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try Ryzen, headset, SSD"
              aria-label="Search the shop"
            />
          </label>
          {searching ? <p className="hint">Searching…</p> : null}
          {searchError ? <p className="banner">{searchError}</p> : null}
          {results.length > 0 ? (
            <div className="product-list" aria-label="Search results">
              {results.map((item) => (
                <ProductButton key={item.id} item={item} active={product?.id === item.id} onPick={openProduct} />
              ))}
            </div>
          ) : null}

          <label className="field">
            <span>Or paste a product link</span>
            <input
              value={urlInput}
              onChange={(event) => setUrlInput(event.target.value)}
              placeholder="https://epiruscomputers.co.za/products/…"
              aria-label="Product link"
              onKeyDown={(event) => {
                if (event.key === "Enter") openPastedLink();
              }}
            />
          </label>
          <div className="row-actions">
            <button type="button" className="btn btn-navy" onClick={openPastedLink}>
              Open link
            </button>
          </div>

          <div className="product-kicker">
            <h2>Specials</h2>
            <button type="button" className="btn btn-ghost" onClick={() => void refreshCatalog(true)} disabled={catalogLoading}>
              {catalogLoading ? "Loading…" : "Refresh"}
            </button>
          </div>
          {catalogError ? <p className="banner">{catalogError}</p> : null}
          <div className="product-list" aria-label="Current specials">
            {(catalog?.specials ?? []).map((item) => (
              <ProductButton key={item.id} item={item} active={product?.id === item.id} onPick={openProduct} />
            ))}
          </div>
          {!catalogLoading && catalog && catalog.specials.length === 0 ? (
            <p className="hint">No specials are listed on the shop right now.</p>
          ) : null}
        </section>

        <section className="panel studio" aria-live="polite">
          {productError ? <p className="banner">{productError}</p> : null}
          {!product && !productLoading ? (
            <div className="empty">
              <h2>Pick a product</h2>
              <p>Search, open a special, or paste a link. The post uses the live price, photo, and specs.</p>
            </div>
          ) : null}
          {productLoading ? <p className="hint">Loading the live product…</p> : null}
          {product ? (
            <>
              <div className="product-kicker">
                <h2>{product.name}</h2>
                <a className="shop-link" href={product.url} target="_blank" rel="noreferrer">
                  View on shop
                </a>
              </div>
              <p className="meta">
                {product.brand ? `${product.brand} · ` : ""}
                {product.availability || "Check stock"}
                {product.sku && product.sku !== product.name && product.sku.length <= 40 ? ` · SKU ${product.sku}` : ""}
              </p>
              <div className="format-bar" role="group" aria-label="Image size">
                {(Object.keys(FORMATS) as CardFormat[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={key === format ? "btn btn-chip active" : "btn btn-chip"}
                    onClick={() => setFormat(key)}
                  >
                    {FORMATS[key].label}
                  </button>
                ))}
              </div>
              <div className="preview-frame">
                <canvas ref={canvasRef} role="img" aria-label={`Post preview for ${product.name}`} />
              </div>
              <div className="channel-bar" role="group" aria-label="Caption">
                <button
                  type="button"
                  className={channel === "facebook" ? "btn btn-chip active" : "btn btn-chip"}
                  onClick={() => setChannel("facebook")}
                >
                  Facebook caption
                </button>
                <button
                  type="button"
                  className={channel === "instagram" ? "btn btn-chip active" : "btn btn-chip"}
                  onClick={() => setChannel("instagram")}
                >
                  Instagram caption
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setCaptions(buildCaptions(product));
                    setNotice("Caption reset from the live product.");
                  }}
                >
                  Reset caption
                </button>
              </div>
              <textarea
                ref={captionRef}
                className="caption"
                aria-label={channel === "facebook" ? "Facebook caption" : "Instagram caption"}
                value={caption}
                onChange={(event) =>
                  setCaptions((current) => ({ ...current, [channel]: event.target.value }))
                }
              />
              <div className="post-actions">
                <button type="button" className="btn btn-primary" onClick={() => void handoff("facebook")}>
                  Post to Facebook
                </button>
                <button type="button" className="btn btn-navy" onClick={() => void handoff("instagram")}>
                  Post to Instagram
                </button>
              </div>
              <div className="secondary-actions">
                <button type="button" className="btn btn-ghost" onClick={() => void downloadCurrent()}>
                  Download this size
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    void navigator.clipboard.writeText(caption).then(
                      () => setNotice("Caption copied."),
                      () => {
                        captionRef.current?.focus();
                        captionRef.current?.select();
                        setNotice("Caption selected. Press Ctrl+C if it did not copy automatically.");
                      },
                    );
                  }}
                >
                  Copy caption
                </button>
              </div>
              {notice ? <p className="notice">{notice}</p> : null}
              <p className="hint">
                One click copies the caption, downloads the image, and opens Meta Business Suite. Upload the image
                and paste the caption there. Nothing is published until you confirm it.
              </p>
            </>
          ) : null}
        </section>
      </main>
    </div>
  );
}
