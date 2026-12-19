import type { RetrofitProduct, RetrofitProductPage } from "@/types/retrofit";

export type VariantId = { productId: number; size: string };
export type ApprovedPair = [VariantId, VariantId];

export type ProductVariant = VariantId & {
  name: string;
  sizeText: string;
  thicknessType?: string;
  brand?: string;
  company?: string;
  image?: string;
  typeProduct?: string;
  rValue: number;
  pricePerM2: number;
};

export type RetrofitInput = {
  componentId: string;
  area: number;
  deltaT: number;
  currentRValue: number;
  targetReduction: number;
  budget?: number;
  allowedProductTypes?: string[];
  approvedPairs?: ApprovedPair[];
};

export type RetrofitOption = {
  products: ProductVariant[];
  rNew: number;
  heatLossBefore: number;
  heatLossAfter: number;
  heatSaved: number;
  reductionPercent: number;
  totalCost: number;
  efficiency: number;
  meetsTarget: boolean;
};

export const variantKey = ({ productId, size }: VariantId) => JSON.stringify([productId, size]);

export function pageMetadata(page: RetrofitProductPage) {
  const total = Number(page.total);
  const limit = Number(page.limit);
  const number = Number(page.page);
  if (
    page.success === false || !Array.isArray(page.data) ||
    !Number.isSafeInteger(total) || total < 0 ||
    !Number.isSafeInteger(limit) || limit <= 0 ||
    !Number.isSafeInteger(number) || number <= 0
  ) {
    throw new Error("Invalid product catalogue response.");
  }
  return { total, limit, number, pageCount: Math.max(1, Math.ceil(total / limit)) };
}

export function collectProducts(pages: RetrofitProductPage[]) {
  if (!pages.length) throw new Error("No product catalogue pages received.");
  const { total, limit, pageCount } = pageMetadata(pages[0]);
  const seen = new Set<number>();
  const products: RetrofitProduct[] = [];
  if (pages.length !== pageCount) throw new Error("The product catalogue is incomplete.");

  for (const page of pages) {
    const meta = pageMetadata(page);
    if (meta.total !== total || meta.limit !== limit || meta.number > pageCount || seen.has(meta.number)) {
      throw new Error("The product catalogue changed during loading. Please retry.");
    }
    seen.add(meta.number);
    products.push(...page.data);
  }
  if (products.length !== total || new Set(products.map(product => product.id)).size !== total) {
    throw new Error("Incomplete or duplicate product data. Please retry.");
  }
  return products;
}

export function getProductVariants(products: RetrofitProduct[], allowedTypes?: string[]) {
  const variants = new Map<string, ProductVariant>();
  for (const product of products) {
    if (!product.isActive || !product.category) continue;
    if (allowedTypes && !allowedTypes.includes(product.typeProduct ?? "")) continue;
    const sizes = product.thickness?.differentSizes;
    if (!Array.isArray(sizes)) continue;

    for (const size of sizes) {
      const rValue = Number(size.r_value);
      const pricePerM2 = Number(size.price);
      if (!Number.isFinite(rValue) || rValue <= 0 || !Number.isFinite(pricePerM2) || pricePerM2 <= 0) continue;
      if (typeof size.size !== "string" && typeof size.size !== "number") continue;
      const variant = {
        productId: product.id,
        name: product.name,
        size: String(size.size),
        sizeText: size.size_text || String(size.size),
        thicknessType: product.thickness?.type,
        brand: product.brand,
        company: product.company?.name,
        image: product.image?.[0],
        typeProduct: product.typeProduct,
        rValue,
        pricePerM2,
      };
      variants.set(variantKey(variant), variant);
    }
  }
  return [...variants.values()];
}

export function recommendRetrofit(products: RetrofitProduct[], input: RetrofitInput) {
  const { area, deltaT, currentRValue, targetReduction, budget } = input;
  if (![area, deltaT, currentRValue].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error("Area, temperature difference and current R-value must be positive.");
  }
  if (!Number.isFinite(targetReduction) || targetReduction <= 0 || targetReduction >= 100) {
    throw new Error("Enter a heat-loss reduction between 0 and 100% (exclusive).");
  }
  if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
    throw new Error("Enter a nonnegative material budget.");
  }

  const variants = getProductVariants(products, input.allowedProductTypes);
  const byKey = new Map(variants.map(variant => [variantKey(variant), variant]));
  const layers = variants.map(variant => [variant]);
  const seenPairs = new Set<string>();
  for (const pair of input.approvedPairs ?? []) {
    const [first, second] = pair.map(id => byKey.get(variantKey(id)));
    if (!first || !second || first.productId === second.productId) continue;
    const key = JSON.stringify([variantKey(first), variantKey(second)].sort());
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);
    layers.push([first, second]);
  }

  const heatLossBefore = area * deltaT / currentRValue;
  const requiredR = currentRValue / (1 - targetReduction / 100);
  if (![heatLossBefore, requiredR].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error("Measurements exceed the calculation range.");
  }

  const options: RetrofitOption[] = [];
  for (const products of layers) {
    const rNew = currentRValue + products.reduce((sum, product) => sum + product.rValue, 0);
    const totalCost = area * products.reduce((sum, product) => sum + product.pricePerM2, 0);
    if (!Number.isFinite(rNew) || !Number.isFinite(totalCost) || totalCost <= 0 || (budget !== undefined && totalCost > budget)) continue;
    const heatLossAfter = area * deltaT / rNew;
    const heatSaved = heatLossBefore - heatLossAfter;
    const reductionPercent = 100 * heatSaved / heatLossBefore;
    options.push({ products, rNew, heatLossBefore, heatLossAfter, heatSaved, reductionPercent, totalCost,
      efficiency: heatSaved / totalCost, meetsTarget: reductionPercent >= targetReduction - 1e-9 });
  }

  options.sort((a, b) => a.totalCost - b.totalCost || b.reductionPercent - a.reductionPercent);
  const alternatives: RetrofitOption[] = [];
  let bestReduction = -1;
  for (const option of options) {
    if (option.reductionPercent > bestReduction + 1e-9) {
      alternatives.push(option);
      bestReduction = option.reductionPercent;
    }
  }
  const bestEfficiency = alternatives.reduce<RetrofitOption | null>(
    (best, option) => !best || option.efficiency > best.efficiency ? option : best, null,
  );
  return {
    componentId: input.componentId,
    targetReduction,
    requiredR,
    heatLossBefore,
    recommended: alternatives.find(option => option.meetsTarget) ?? null,
    bestEfficiency,
    maxReduction: alternatives.at(-1) ?? null,
    alternatives,
  };
}
