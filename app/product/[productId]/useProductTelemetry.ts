// src/app/product/[productId]/useProductTelemetry.ts
"use client";

import { useEffect, useRef } from 'react';
import posthog from 'posthog-js';
import { Product } from './types';

const SCROLL_THRESHOLDS = [50, 75, 100] as const;

export function useProductTelemetry(productId: string, product: Product | null) {
  const trackedProductId = useRef<string | null>(null);
  const activeSeconds = useRef(0);
  const lastActiveTimestamp = useRef(Date.now());
  const reachedScrollThresholds = useRef<Set<number>>(new Set());

  // 1. Vista de Producto (Task 55.3)
  useEffect(() => {
    if (!product || trackedProductId.current === product.id) return;

    posthog.capture('product_viewed', {
      product_id: product.id,
      category: product.category?.name || product.suggestedCategory,
      price: product.price,
      store_id: product.storeId,
      type: product.type,
    });
    trackedProductId.current = product.id;
  }, [product]);

  // 2. Tiempo de Permanencia Activo / Dwell Time (Task 55.3)
  useEffect(() => {
    activeSeconds.current = 0;
    lastActiveTimestamp.current = Date.now();

    const handleVisibilityChange = () => {
      if (document.hidden) {
        const timeSpent = Math.floor((Date.now() - lastActiveTimestamp.current) / 1000);
        activeSeconds.current += timeSpent;
      } else {
        lastActiveTimestamp.current = Date.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      if (!document.hidden) {
        const finalTimeSpent = Math.floor((Date.now() - lastActiveTimestamp.current) / 1000);
        activeSeconds.current += finalTimeSpent;
      }

      if (activeSeconds.current >= 3) {
        posthog.capture('product_dwell_time', {
          product_id: productId,
          seconds_active: activeSeconds.current,
        });
      }
    };
  }, [productId]);

  // 3. Scroll Depth Tracker Pasivo (Task 56.2)
  useEffect(() => {
    reachedScrollThresholds.current.clear();

    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) return;

      const scrollPercent = Math.round((scrollTop / docHeight) * 100);

      for (const threshold of SCROLL_THRESHOLDS) {
        if (scrollPercent >= threshold && !reachedScrollThresholds.current.has(threshold)) {
          reachedScrollThresholds.current.add(threshold);
          posthog.capture('scroll_depth_reached', {
            page_type: 'product_detail',
            product_id: productId,
            depth_percentage: threshold,
          });
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [productId]);
}