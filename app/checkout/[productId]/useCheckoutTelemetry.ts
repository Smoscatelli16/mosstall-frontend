// app/checkout/[productId]/useCheckoutTelemetry.ts
"use client";

import { useEffect, useRef, useCallback } from 'react';
import posthog from 'posthog-js';
import { CheckoutData, DeliveryType, PaymentGateway } from './types';

interface UseCheckoutTelemetryParams {
  checkoutData: CheckoutData | null;
  deliveryType: DeliveryType;
  shippingCost: number;
  shippingDistanceKm: number | null;
}

export function useCheckoutTelemetry({
  checkoutData,
  deliveryType,
  shippingCost,
  shippingDistanceKm,
}: UseCheckoutTelemetryParams) {
  const trackedStartId = useRef<string | null>(null);
  const hasCompletedCheckout = useRef(false);
  const hasTrackedAbandonment = useRef(false);

  // Inicio de Checkout (Brief #055)
  useEffect(() => {
    if (!checkoutData || trackedStartId.current === checkoutData.id) return;

    trackedStartId.current = checkoutData.id;
    posthog.capture('checkout_started', {
      product_id: checkoutData.id,
      product_type: checkoutData.type,
      price: checkoutData.price,
    });
  }, [checkoutData]);

  // Telemetría de abandono y sensibilidad logística (Task 56.3)
  const triggerAbandonmentTelemetry = useCallback(() => {
    if (!checkoutData || hasCompletedCheckout.current || hasTrackedAbandonment.current) {
      return;
    }
    hasTrackedAbandonment.current = true;

    const hasCalculatedShipping = deliveryType === 'SHIPPING' && shippingCost > 0;
    const subtotal = checkoutData.price;
    const logisticStressRatio =
      hasCalculatedShipping && subtotal > 0
        ? Number(((shippingCost / subtotal) * 100).toFixed(2))
        : 0;

    posthog.capture('checkout_abandoned', {
      product_id: checkoutData.id,
      stage_reached: hasCalculatedShipping ? 'shipping_calculated' : 'initial',
      ...(hasCalculatedShipping ? { logistic_stress_ratio: logisticStressRatio } : {}),
    });

    if (hasCalculatedShipping) {
      posthog.capture('logistic_abandonment', {
        product_id: checkoutData.id,
        shipping_cost: shippingCost,
        subtotal: subtotal,
        distance_km: shippingDistanceKm,
        logistic_stress_ratio: logisticStressRatio,
      });
    }
  }, [checkoutData, deliveryType, shippingCost, shippingDistanceKm]);

  useEffect(() => {
    window.addEventListener('beforeunload', triggerAbandonmentTelemetry);
    return () => {
      window.removeEventListener('beforeunload', triggerAbandonmentTelemetry);
      triggerAbandonmentTelemetry();
    };
  }, [triggerAbandonmentTelemetry]);

  const trackShippingCalculated = useCallback(
    (distanceKm: number | undefined, cost: number, lat: number, lng: number) => {
      posthog.capture('shipping_calculated', {
        distance_km: distanceKm,
        shipping_cost: cost,
        destination_lat: lat,
        destination_lng: lng,
      });
    },
    []
  );

  const trackPaymentMethodSelected = useCallback((method: PaymentGateway) => {
    posthog.capture('payment_method_selected', { method });
  }, []);

  const trackCheckoutCompleted = useCallback(
    (productId: string | undefined, totalAmount: number, gateway: PaymentGateway, delivery: DeliveryType) => {
      hasCompletedCheckout.current = true;
      posthog.capture('checkout_completed', {
        product_id: productId,
        total_amount: Number(totalAmount.toFixed(2)),
        payment_gateway: gateway,
        delivery_type: delivery,
      });
    },
    []
  );

  const resetCheckoutCompletion = useCallback(() => {
    hasCompletedCheckout.current = false;
  }, []);

  return {
    trackShippingCalculated,
    trackPaymentMethodSelected,
    trackCheckoutCompleted,
    resetCheckoutCompletion,
  };
}