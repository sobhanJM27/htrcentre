import type { RetrofitCategory, RetrofitProductPage } from "@/types/retrofit";
import { collectProducts, pageMetadata } from "@/utils/retrofit";
import api from "../axiosInstance";

const baseURL = "https://retrofit-1.onrender.com/";

export async function getRetrofitCategories(signal?: AbortSignal): Promise<RetrofitCategory[]> {
  const { data } = await api.get<{ success: boolean; data: RetrofitCategory[] }>("categories/getAll", { baseURL, signal, timeout: 60000 });
  if (!data.success || !Array.isArray(data.data)) throw new Error("Could not load retrofit categories.");
  return data.data;
}

export async function getRetrofitProducts(category: number, signal?: AbortSignal) {
  const body = new URLSearchParams({ category: String(category), sort: "newest" });
  async function getPage(page: number) {
    const { data } = await api.post<RetrofitProductPage>("products/getAll", body, {
      baseURL, signal, timeout: 60000,
      params: { page, limit: 10 },
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    });
    return data;
  }
  const first = await getPage(1);
  const { pageCount } = pageMetadata(first);
  const pages = [first];
  for (let page = 2; page <= pageCount; page++) pages.push(await getPage(page));
  return collectProducts(pages);
}

export function retrofitImageUrl(path?: string) {
  if (!path) return undefined;
  try {
    const url = new URL(path, baseURL);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
