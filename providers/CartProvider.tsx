// providers/CartProvider.tsx
"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export interface CartItem {
  productId: string;
  variantId: string | null;
  variantLabel: string | null;
  title: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
  image: string | null;
  storeId: string;
  storeName: string;
  deliveryMode?: 'BOTH' | 'DELIVERY_ONLY' | 'PICKUP_ONLY';
}

export type AddCartResult =
  | { ok: true }
  | { ok: false; reason: 'DIFFERENT_STORE'; currentStoreName: string; incomingStoreName: string };

interface CartContextValue {
  items: CartItem[];
  storeId: string | null;
  storeName: string | null;
  totalUnits: number;
  subtotal: number;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: CartItem) => AddCartResult;
  replaceCartWithItem: (item: CartItem) => void;
  updateQuantity: (productId: string, variantId: string | null, nextQty: number) => void;
  removeItem: (productId: string, variantId: string | null) => void;
  clearCart: () => void;
}

const STORAGE_KEY = 'mv_store_cart_v1';
const MAX_QTY_PER_ITEM = 20;

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed.slice(0, 25));
        }
      }
    } catch {
      // Ignora estado corrupto en localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignora cuota llena en modo incógnito
    }
  }, [items, hydrated]);

  const storeId = items[0]?.storeId || null;
  const storeName = items[0]?.storeName || null;

  const addItem = useCallback(
    (incoming: CartItem): AddCartResult => {
      if (items.length > 0 && items[0].storeId !== incoming.storeId) {
        return {
          ok: false,
          reason: 'DIFFERENT_STORE',
          currentStoreName: items[0].storeName,
          incomingStoreName: incoming.storeName,
        };
      }

      setItems((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === incoming.productId && (i.variantId || null) === (incoming.variantId || null)
        );
        const cap = Math.max(1, Math.min(incoming.maxStock || 1, MAX_QTY_PER_ITEM));
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            unitPrice: incoming.unitPrice,
            maxStock: incoming.maxStock,
            quantity: Math.min(cap, copy[idx].quantity + incoming.quantity),
          };
          return copy;
        }
        return [
          ...prev,
          {
            ...incoming,
            quantity: Math.max(1, Math.min(cap, incoming.quantity)),
          },
        ];
      });

      return { ok: true };
    },
    [items]
  );

  const replaceCartWithItem = useCallback((incoming: CartItem) => {
    const cap = Math.max(1, Math.min(incoming.maxStock || 1, MAX_QTY_PER_ITEM));
    setItems([
      {
        ...incoming,
        quantity: Math.max(1, Math.min(cap, incoming.quantity)),
      },
    ]);
  }, []);

  const updateQuantity = useCallback(
    (productId: string, variantId: string | null, nextQty: number) => {
      setItems((prev) =>
        prev
          .map((item) => {
            if (item.productId !== productId || (item.variantId || null) !== (variantId || null)) {
              return item;
            }
            const cap = Math.max(1, Math.min(item.maxStock || 1, MAX_QTY_PER_ITEM));
            return { ...item, quantity: Math.max(0, Math.min(cap, Math.floor(nextQty))) };
          })
          .filter((item) => item.quantity > 0)
      );
    },
    []
  );

  const removeItem = useCallback((productId: string, variantId: string | null) => {
    setItems((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && (item.variantId || null) === (variantId || null))
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalUnits = useMemo(() => items.reduce((acc, i) => acc + i.quantity, 0), [items]);
  const subtotal = useMemo(
    () => Math.round(items.reduce((acc, i) => acc + i.unitPrice * i.quantity, 0) * 100) / 100,
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      storeId,
      storeName,
      totalUnits,
      subtotal,
      isDrawerOpen,
      setDrawerOpen,
      addItem,
      replaceCartWithItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [
      items,
      storeId,
      storeName,
      totalUnits,
      subtotal,
      isDrawerOpen,
      addItem,
      replaceCartWithItem,
      updateQuantity,
      removeItem,
      clearCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = (): CartContextValue => {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart debe utilizarse dentro de CartProvider.');
  }
  return ctx;
};