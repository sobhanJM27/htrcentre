export type RetrofitCategory = {
  id: number;
  title: string;
  children?: RetrofitCategory[];
};

export type RetrofitProduct = {
  id: number;
  name: string;
  image?: string[];
  brand?: string;
  company?: { id: number; name: string } | null;
  isActive: boolean;
  typeProduct?: string;
  category?: RetrofitCategory | null;
  thickness?: {
    type?: string;
    differentSizes?: {
      size: string;
      size_text?: string;
      price: number | string;
      r_value: number | string;
    }[];
  } | null;
};

export type RetrofitProductPage = {
  success?: boolean;
  data: RetrofitProduct[];
  total: number | string;
  page: number | string;
  limit: number | string;
};
