// src/app/product/[productId]/types.ts
export type StoreOwner = {
  id: string;
  name: string | null;
  email: string;
};

export type StoreInfo = {
  id: string;
  name: string;
  type: string;
  ratingAverage: number;
  totalReviews: number;
  totalSales: number;
  owner: StoreOwner;
  ownerId: string;
};

export type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';

export type Question = {
  id: string;
  content: string;
  askerId: string;
  answer?: string | null;
  createdAt: string;
  answeredAt?: string | null;
  asker: { name: string | null };
};

export type Product = {
  id: string;
  title: string;
  description: string;
  price: number;
  images: string[];
  createdAt: string;
  store: StoreInfo;
  storeId: string;
  status: string;
  type: ListingType;
  condition?: 'NUEVO' | 'USADO' | null;
  brand?: string | null;
  model?: string | null;
  year?: number | null;
  mileage?: number | null;
  stock: number;
  questions: Question[];
  category?: { name: string };
  suggestedCategory?: string | null;
};

export type TransactionResponse = {
  id: string;
  paymentUrl?: string | null;
  error?: string;
  message?: string;
};

export interface ProductDetailClientProps {
  initialProduct: Product | null;
  productId: string;
}