import { useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import Button from "@/components/ui/Button";
import { getRetrofitCategories, getRetrofitProducts, retrofitImageUrl } from "@/api/retrofit";
import type { RetrofitProduct } from "@/types/retrofit";
import type { HeatLossResult, SurfaceKind } from "@/utils/heatLoss";
import {
  getProductVariants,
  recommendRetrofit,
  variantKey,
  type ApprovedPair,
  type ProductVariant,
  type RetrofitInput,
  type RetrofitOption,
} from "@/utils/retrofit";
import type { RetrofitSelections } from "@/utils/retrofitImpact";
import { fieldClass, NumberField, panelClass } from "./HeatLossFields";
import { formatNumber, surfaceLabels, type RoomInput } from "./heatLossForm";

type ComponentEstimate = Omit<RetrofitInput, "targetReduction" | "budget" | "allowedProductTypes" | "approvedPairs"> & {
  roomName: string;
  name: string;
  kind: SurfaceKind;
  conductionWatts: number;
};

type RecommendationSettings = {
  target: string;
  budget: string;
  type: string;
  pairs: ApprovedPair[];
};

const defaultSettings: RecommendationSettings = { target: "75", budget: "", type: "", pairs: [] };

const catalogueStaleTime = 5 * 60 * 1000;
const format = (value: number) => formatNumber.format(value);
const formatR = (value: number) => `${format(value)} m²K/W`;

function ProductImage({ path, name }: { path?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const src = retrofitImageUrl(path);
  return (
    <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-muted/50 sm:size-20">
      {src && !failed ? (
        <img src={src} alt={name} loading="lazy" className="size-full object-contain" onError={() => setFailed(true)} />
      ) : <span aria-hidden="true" className="font-semibold text-muted-foreground">{name.slice(0, 2).toUpperCase()}</span>}
    </div>
  );
}

function ProductRow({ variant }: { variant: ProductVariant }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductImage key={variant.image} path={variant.image} name={variant.name} />
      <div className="min-w-0 flex-1">
        <h4 className="break-words font-semibold leading-snug">{variant.name}</h4>
        <p className="mt-1 break-words text-xs text-muted-foreground">{[variant.brand, variant.company, variant.typeProduct].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 break-words text-sm text-muted-foreground">{variant.sizeText} · R +{formatR(variant.rValue)}</p>
        <p className="mt-1 text-sm font-medium tabular-nums">{format(variant.pricePerM2)} / m²</p>
      </div>
    </div>
  );
}

const optionKey = (option: RetrofitOption) => JSON.stringify(option.products.map(variantKey).sort());

function OptionCard({ option, labels, selected, onSelect }: {
  option: RetrofitOption;
  labels?: string[];
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <article className={`grid gap-4 rounded-lg border bg-card p-4 ${selected ? "border-[#27835d] ring-2 ring-[#27835d]/30" : labels?.includes("Recommended") ? "border-[#27835d]" : "border-border"}`}>
      {labels?.length ? (
        <div className="flex flex-wrap gap-2">
          {labels.map(label => <span key={label} className="rounded-md bg-[#27835d]/10 px-2.5 py-1 text-xs font-semibold text-[#237b57] dark:text-primary">{label}</span>)}
        </div>
      ) : null}
      {option.products.map(variant => <ProductRow key={variantKey(variant)} variant={variant} />)}
      <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 sm:grid-cols-3">
        <div><p className="text-xs text-muted-foreground">Heat loss reduction</p><p className="text-xl font-semibold tabular-nums text-[#237b57] dark:text-primary">{format(option.reductionPercent)}%</p></div>
        <div><p className="text-xs text-muted-foreground">Material cost</p><p className="break-words text-xl font-semibold tabular-nums">{format(option.totalCost)}</p></div>
        <div><p className="text-xs text-muted-foreground">New R-value</p><p className="font-semibold tabular-nums">{formatR(option.rNew)}</p></div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-[#27835d]" style={{ width: `${option.reductionPercent}%` }} />
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
        <span>Conduction {format(option.heatLossBefore)} → {format(option.heatLossAfter)} W</span>
        <span>{format(option.heatSaved)} W saved</span>
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <span>{format(option.efficiency)} W saved per cost unit</span>
        <span className={option.meetsTarget ? "font-medium text-[#237b57] dark:text-primary" : ""}>{option.meetsTarget ? "Meets target" : "Below target"}</span>
      </div>
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm font-medium">
        <input type="checkbox" className="size-5 shrink-0 accent-[#237b57]" checked={selected} onChange={onSelect} />
        {selected ? "Selected for retrofit" : "Select for retrofit"}
      </label>
    </article>
  );
}

function CompatiblePairs({ variants, pairs, onChange }: {
  variants: ProductVariant[];
  pairs: ApprovedPair[];
  onChange: (pairs: ApprovedPair[]) => void;
}) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const a = variants.find(variant => variantKey(variant) === first);
  const b = variants.find(variant => variantKey(variant) === second);
  const alreadyApproved = pairs.some(pair => pair.some(item => variantKey(item) === first) && pair.some(item => variantKey(item) === second));
  const canApprove = a && b && a.productId !== b.productId && !alreadyApproved;

  function variantName(key: string) {
    const variant = variants.find(item => variantKey(item) === key);
    return variant ? `${variant.name} — ${variant.sizeText}` : "Variant outside current filter";
  }

  if (new Set(variants.map(variant => variant.productId)).size < 2 && !pairs.length) return null;

  return (
    <details className="rounded-lg border border-border bg-card p-3">
      <summary className="cursor-pointer text-sm font-semibold">Approved product combinations</summary>
      <div className="mt-3 grid gap-3">
        <p className="text-sm text-muted-foreground">Only approve a pair of different products after confirming that both can be installed together and their R-values are additive.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-medium">First layer
            <select className={fieldClass} value={a ? first : ""} onChange={event => { setFirst(event.target.value); setSecond(""); }}>
              <option value="">Select a product size</option>
              {variants.map(variant => <option key={variantKey(variant)} value={variantKey(variant)}>{variant.name} — {variant.sizeText}</option>)}
            </select>
          </label>
          <label className="grid gap-2 text-sm font-medium">Second layer
            <select className={fieldClass} disabled={!a} value={b ? second : ""} onChange={event => setSecond(event.target.value)}>
              <option value="">Select a product size</option>
              {variants.filter(variant => variant.productId !== a?.productId).map(variant => <option key={variantKey(variant)} value={variantKey(variant)}>{variant.name} — {variant.sizeText}</option>)}
            </select>
          </label>
        </div>
        <Button type="button" intent="outline" disabled={!canApprove} className="justify-self-start disabled:opacity-50" onClick={() => {
          if (!canApprove) return;
          onChange([...pairs, [{ productId: a.productId, size: a.size }, { productId: b.productId, size: b.size }]]);
          setFirst("");
          setSecond("");
        }}>Approve compatible pair</Button>
        {pairs.map((pair, index) => (
          <div key={JSON.stringify(pair)} className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-sm">
            <span className="min-w-0 break-words">{pair.map(item => variantName(variantKey(item))).join(" + ")}</span>
            <Button type="button" size="sm" intent="outline" onClick={() => onChange(pairs.filter((_, position) => position !== index))}>Remove</Button>
          </div>
        ))}
      </div>
    </details>
  );
}

function ProductOptions({ component, products, settings, onChange, selection, onSelect }: {
  component: ComponentEstimate;
  products: RetrofitProduct[];
  settings: RecommendationSettings;
  onChange: (settings: RecommendationSettings) => void;
  selection?: RetrofitOption;
  onSelect: (option: RetrofitOption | undefined) => void;
}) {
  const { target, budget, type, pairs } = settings;
  const activeProducts = products.filter(product => product.isActive && product.category);
  const types = [...new Set(activeProducts.map(product => product.typeProduct).filter((value): value is string => Boolean(value)))].sort();
  const allowedProductTypes = type ? [type] : undefined;
  const variants = getProductVariants(activeProducts, allowedProductTypes);
  const rankedIds = new Set(variants.map(variant => variant.productId));
  const unrankable = activeProducts.filter(product => (!type || product.typeProduct === type) && !rankedIds.has(product.id));
  let recommendation: ReturnType<typeof recommendRetrofit> | undefined;
  let error = "";
  try {
    recommendation = recommendRetrofit(activeProducts, {
      ...component,
      targetReduction: Number(target),
      budget: budget.trim() === "" ? undefined : Number(budget),
      allowedProductTypes,
      approvedPairs: pairs,
    });
  } catch (reason) {
    error = reason instanceof Error ? reason.message : "Check your inputs.";
  }

  const featured = new Map<RetrofitOption, string[]>();
  if (recommendation) {
    const highlights = [
      [recommendation.recommended, "Recommended"],
      [recommendation.bestEfficiency, "Best value"],
      [recommendation.maxReduction, "Maximum reduction"],
    ] as const;
    for (const [option, label] of highlights) {
      if (option) featured.set(option, [...(featured.get(option) ?? []), label]);
    }
  }
  const alternatives = recommendation?.alternatives.filter(option => !featured.has(option)) ?? [];
  const isSelected = (option: RetrofitOption) => selection !== undefined && optionKey(selection) === optionKey(option);
  const selectOption = (option: RetrofitOption) => onSelect(isSelected(option) ? undefined : option);

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField label="Target heat loss reduction" unit="%" min={0.01} max={99.99} value={target} onChange={event => onChange({ ...settings, target: event.target.value })} />
        <NumberField label="Material budget (optional)" min={0} required={false} placeholder="e.g. 6000" value={budget} onChange={event => onChange({ ...settings, budget: event.target.value })} />
        {types.length > 0 && <label className="grid gap-2 text-sm font-medium sm:col-span-2">Installation type
          <select className={fieldClass} value={type} onChange={event => onChange({ ...settings, type: event.target.value })}>
            <option value="">All installation types</option>
            {types.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>}
      </div>
      <CompatiblePairs variants={variants} pairs={pairs} onChange={nextPairs => {
        onChange({ ...settings, pairs: nextPairs });
        if (selection?.products.length === 2 && !nextPairs.some(pair => JSON.stringify(pair.map(variantKey).sort()) === optionKey(selection))) {
          onSelect(undefined);
        }
      }} />
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {recommendation && (
        <>
          <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-muted/40 p-3 text-sm">
            <div><p className="text-muted-foreground">Current R-value</p><p className="font-semibold tabular-nums">{formatR(component.currentRValue)}</p></div>
            <div><p className="text-muted-foreground">Target R-value</p><p className="font-semibold tabular-nums">{formatR(recommendation.requiredR)}</p></div>
          </div>
          {!variants.length && <p role="status" className="rounded-lg bg-card p-3 text-sm text-muted-foreground">No products with a positive R-value and material price are available for this component and installation type.</p>}
          {variants.length > 0 && !recommendation.alternatives.length && <p role="status" className="rounded-lg bg-card p-3 text-sm text-muted-foreground">No suitable product fits this budget. Increase or clear the budget to see more options.</p>}
          {recommendation.alternatives.length > 0 && !recommendation.recommended && <p role="status" className="rounded-lg border border-border bg-card p-3 text-sm">No available option achieves the {format(recommendation.targetReduction)}% target with the current filters. The best available options are shown below.</p>}
          {[...featured].map(([option, labels]) => <OptionCard key={optionKey(option)} option={option} labels={labels} selected={isSelected(option)} onSelect={() => selectOption(option)} />)}
          {alternatives.length > 0 && (
            <details className="grid rounded-lg border border-border bg-card p-3">
              <summary className="cursor-pointer text-sm font-semibold">Compare {alternatives.length} more cost-effective {alternatives.length === 1 ? "alternative" : "alternatives"}</summary>
              <div className="mt-3 grid gap-3">{alternatives.map(option => <OptionCard option={option} key={optionKey(option)} selected={isSelected(option)} onSelect={() => selectOption(option)} />)}</div>
            </details>
          )}
        </>
      )}
      {unrankable.length > 0 && (
        <div className="grid gap-3 border-t border-border pt-4">
          <h3 className="font-semibold">Other related products</h3>
          <p className="text-sm text-muted-foreground">These catalogue products lack the thermal resistance or pricing data needed for this calculation. Savings and material cost cannot be estimated for them.</p>
          {unrankable.map(product => (
            <article key={product.id} className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-3">
              <ProductImage path={product.image?.[0]} name={product.name} />
              <div className="min-w-0"><h4 className="break-words font-medium">{product.name}</h4><p className="text-sm text-muted-foreground">{[product.brand, product.company?.name, product.typeProduct].filter(Boolean).join(" · ")}</p></div>
            </article>
          ))}
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">Estimated conduction savings apply to the selected component. Material cost uses the catalogue variant price per m², excluding labour and installation. Confirm pricing and installation suitability with the supplier.</p>
    </div>
  );
}

export default function RetrofitRecommendations({ result, rooms, selections, onSelect }: {
  result: HeatLossResult;
  rooms: RoomInput[];
  selections: RetrofitSelections;
  onSelect: (componentId: string, option: RetrofitOption | undefined) => void;
}) {
  const components: ComponentEstimate[] = rooms.flatMap((room, roomIndex) => room.components.map((component, componentIndex) => ({
    ...result.rooms[roomIndex].componentResults[componentIndex],
    componentId: component.id,
    roomName: room.name,
    name: component.name,
    kind: component.surface.kind,
  }))).sort((a, b) => b.conductionWatts - a.conductionWatts);
  const [selectedId, setSelectedId] = useState(components[0]?.componentId ?? "");
  const [settings, setSettings] = useState<Record<string, RecommendationSettings>>({});
  const component = components.find(item => item.componentId === selectedId) ?? components[0];
  const categories = useQuery({
    queryKey: ["retrofit-categories"], queryFn: ({ signal }) => getRetrofitCategories(signal), staleTime: catalogueStaleTime, retry: 1,
  });
  const relevantCategories = (categories.data ?? []).filter(item => components.some(component => component.kind === item.title.trim().toLowerCase()));
  const categoryIndex = relevantCategories.findIndex(item => item.title.trim().toLowerCase() === component?.kind);
  const productQueries = useQueries({
    queries: relevantCategories.map(category => ({
      queryKey: ["retrofit-products", category.id],
      queryFn: ({ signal }: { signal: AbortSignal }) => getRetrofitProducts(category.id, signal),
      staleTime: catalogueStaleTime,
      retry: 1,
    })),
  });
  const products = productQueries[categoryIndex];
  const selectedComponents = components.filter(item => selections[item.componentId]);

  if (!component) return null;

  return (
    <section className={`${panelClass} grid gap-4`} aria-label="Retrofit product recommendations">
      <div className="grid gap-1">
        <h2 className="text-xl font-semibold">Recommended retrofit products</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Choose one retrofit option per component. You can select options for multiple rooms and compare the combined savings.</p>
      </div>
      {selectedComponents.length > 0 && (
        <div className="grid gap-3 rounded-lg border border-[#27835d]/40 bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Selected retrofits ({selectedComponents.length})</h3>
            <a href="#retrofit-savings" className="text-sm font-medium text-[#237b57] underline underline-offset-2 dark:text-primary">View savings</a>
          </div>
          {selectedComponents.map(item => (
            <div key={item.componentId} className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{item.roomName} — {item.name}</p>
                <p className="break-words text-muted-foreground">{selections[item.componentId].products.map(product => `${product.name} (${product.sizeText})`).join(" + ")}</p>
              </div>
              <Button type="button" intent="outline" size="sm" onClick={() => onSelect(item.componentId, undefined)}>Remove</Button>
            </div>
          ))}
        </div>
      )}
      <label className="grid gap-2 text-sm font-medium">Room and component
        <select className={fieldClass} value={component.componentId} onChange={event => setSelectedId(event.target.value)}>
          {components.map(item => <option key={item.componentId} value={item.componentId}>{item.roomName} — {item.name} ({surfaceLabels[item.kind]})</option>)}
        </select>
      </label>
      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-3 text-sm sm:grid-cols-3">
        <div><dt className="text-muted-foreground">Measured area</dt><dd className="font-semibold">{format(component.area)} m²</dd></div>
        <div><dt className="text-muted-foreground">Temperature difference</dt><dd className="font-semibold">{format(component.deltaT)} K</dd></div>
        <div><dt className="text-muted-foreground">Current conduction</dt><dd className="font-semibold">{format(component.conductionWatts)} W</dd></div>
      </dl>
      {categories.isError ? (
        <div role="alert" className="grid gap-2 rounded-lg border border-border bg-card p-3 text-sm">
          <p>Could not load product categories.</p><Button type="button" intent="outline" size="fit" onClick={() => void categories.refetch()}>Retry</Button>
        </div>
      ) : categories.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading product categories…</p>
        : !products ? <p role="status" className="text-sm text-muted-foreground">No catalogue category is available for this component.</p>
          : products.isError ? (
            <div role="alert" className="grid gap-2 rounded-lg border border-border bg-card p-3 text-sm">
              <p>Could not load the complete product catalogue for this component.</p><Button type="button" intent="outline" size="fit" onClick={() => void products.refetch()}>Retry</Button>
            </div>
          ) : products.isPending ? <p role="status" className="text-sm text-muted-foreground">Loading all products for {surfaceLabels[component.kind].toLowerCase()}…</p>
            : <ProductOptions key={component.componentId} component={component} products={products.data ?? []}
                settings={settings[component.componentId] ?? defaultSettings}
                selection={selections[component.componentId]}
                onSelect={option => onSelect(component.componentId, option)}
                onChange={value => setSettings(current => ({ ...current, [component.componentId]: value }))} />}
    </section>
  );
}
