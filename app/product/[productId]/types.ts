// app/product/[productId]/types.ts
import type { CurrencyCode } from '../../../lib/currency';
import type { DeliveryMode } from '../../../lib/categoryTree';

export type CategoryBreadcrumbItem = {
  id: string;
  name: string;
  slug: string;
  level: number;
};

export type SellerReview = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: { name: string | null; avatarUrl?: string | null };
};

export type StoreOwner = {
  id: string;
  name: string | null;
  email?: string;
  avatarUrl?: string | null;
  ratingAverage?: number;
  totalReviews?: number;
  reviewsReceived?: SellerReview[];
};

export type StoreInfo = {
  id: string;
  name: string;
  logoUrl?: string | null;
  type: string;
  isMerchantVerified?: boolean;
  ratingAverage: number;
  totalReviews: number;
  totalSales: number;
  isMpConnected?: boolean;
  hasWhatsappContact?: boolean;
  contactPhone?: string | null;
  address?: {
    city: string;
    province: string;
  } | null;
  owner: StoreOwner;
  ownerId: string;
};

export type ListingType = 'PRODUCTO' | 'SERVICIO' | 'INFOPRODUCTO';

export type ProductVariant = {
  id: string;
  label: string;
  sku?: string | null;
  price?: number | null;
  stock: number;
  isActive?: boolean;
};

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
  currency?: CurrencyCode;
  deliveryMode?: DeliveryMode;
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
  soldCount?: number;
  variants?: ProductVariant[];
  questions: Question[];
  categoryId?: string | null;
  category?: {
    id?: string;
    name: string;
    slug?: string;
    level?: number;
    parent?: {
      id: string;
      name: string;
      slug: string;
      level?: number;
      parent?: {
        id: string;
        name: string;
        slug: string;
        level?: number;
      } | null;
    } | null;
  };
  categoryBreadcrumb?: CategoryBreadcrumbItem[];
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