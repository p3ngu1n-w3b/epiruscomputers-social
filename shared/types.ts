export type ProductSummary = {
  id: string;
  name: string;
  brand: string;
  price: number | null;
  url: string;
  image: string;
  availability: string;
  specs: string[];
};

export type SpecPair = {
  label: string;
  value: string;
};

export type ProductDetail = ProductSummary & {
  sku: string;
  category: string;
  description: string;
  points: string[];
  specPairs: SpecPair[];
  cardPrice: number | null;
  inStock: boolean;
  isSpecial: boolean;
};

export type CatalogResponse = {
  fetchedAt: string;
  productCount: number;
  specials: ProductSummary[];
};

export type SearchResponse = {
  query: string;
  results: ProductSummary[];
};
