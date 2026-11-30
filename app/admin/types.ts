// src/app/admin/types.ts
export const API_BASE = 'https://mosstall-desa-production.up.railway.app/api';

export type OverviewKpis = {
  pendingStoresCount: number;
  verifiedStoresCount: number;
  heldOrdersCount: number;
  disputedOrdersCount: number;
  activeShipmentsCount: number;
  ivitAlertsCount: number;
  urgentNeedsCount: number;
};

export type KycStoreItem = {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  type: string;
  isMerchantVerified: boolean;
  payoutSummary: {
    hasPayoutAccount: boolean;
    cvuMasked: string | null;
    cbuMasked: string | null;
    alias: string | null;
  };
  metrics: {
    ratingAverage: number;
    totalSales: number;
    productsCount: number;
  };
  address: {
    street: string;
    number: string | null;
    city: string;
    province: string;
    reference: string | null;
  } | null;
  owner: {
    id: string;
    name: string | null;
    email: string;
    dni: string | null;
    phone: string | null;
    isEmailVerified: boolean;
    termsAccepted: boolean;
    termsVersion: string;
    createdAt: string;
  };
  createdAt: string;
};

export type EscrowOperation = {
  id: string;
  state: string;
  paymentGateway: string;
  amount: number;
  grossAmount: number;
  platformFee: number;
  sellerPayout: number;
  sellerFinalAmount: number;
  mercadoPagoId: string | null;
  isReverseMarket: boolean;
  createdAt: string;
  updatedAt: string;
  buyer: { id: string; name: string | null; email: string; phone: string | null };
  seller: { id: string; name: string | null; email: string; phone: string | null };
  product: {
    id: string;
    title: string;
    images: string[];
    store: {
      id: string;
      name: string;
      isMerchantVerified: boolean;
      cvu: string | null;
      cbu: string | null;
      alias: string | null;
    };
  } | null;
  shipment: {
    id: string;
    status: string;
    trackingNumber: string | null;
    distanceKm: number | null;
    shippingCost: number;
    estimatedDelivery: string | null;
    updatedAt: string;
    originAddress: { street: string; number: string | null; city: string; reference: string | null };
    destinationAddress: { street: string; number: string | null; city: string; reference: string | null };
  } | null;
  history: {
    id: string;
    oldState: string | null;
    newState: string;
    actorId: string | null;
    createdAt: string;
  }[];
  chatRoom: {
    id: string;
    messages: {
      id: string;
      senderId: string;
      content: string;
      createdAt: string;
      sender: { name: string | null };
    }[];
  } | null;
};

export type IntelligencePayload = {
  posthogDashboardUrl: string;
  ivit: {
    windowType: 'DAILY' | 'WEEKLY';
    records: {
      id: string;
      zone: string;
      category: string;
      windowType: string;
      signalCount: number;
      baselineAvg: number;
      relativeVolume: number;
      baselineVariation: number;
      ivitScore: number;
      level: 'NORMAL' | 'ELEVATED' | 'ALERT' | 'CRITICAL';
      windowStart: string;
    }[];
  };
  reverseMarketNlp: {
    records: {
      id: string;
      title: string;
      status: string;
      estimatedBudget: number | null;
      sentimentLabel: 'URGENT' | 'FRUSTRATED' | 'NEUTRAL' | 'OPPORTUNITY';
      urgencyScore: number;
      detectedTopics: string[];
      zone: string;
      createdAt: string;
    }[];
  };
  stateLiquidity: {
    records: {
      id: string;
      municipality: string;
      windowLabel: string;
      cycleType: string;
      isStatePaydayWindow: boolean;
      orderCount: number;
      totalVolume: number;
      avgTicket: number;
      relativeVolume: number;
      variationVsBaseline: number;
    }[];
  };
  socialGraph: {
    totalEdges: number;
    topEdges: {
      id: string;
      sourceNode: string;
      targetNode: string;
      weight: number;
      lastInteractionAt: string;
    }[];
  };
  spatialAddresses: {
    HOME_ADDRESS: number;
    WORK_ADDRESS: number;
    OTHER: number;
    UNCLASSIFIED: number;
  };
};