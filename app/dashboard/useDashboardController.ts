// app/dashboard/useDashboardController.ts
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '../../components/ui/ToastProvider';
import { API_BASE, authFetch, getAccessToken, getStoredUser } from '../../lib/authSession';

export type DashboardData = {
  metrics: { retained: number; released: number };
  orders: { purchases: any[]; sales: any[] };
  notifications: { pendingQuestions: any[]; answersReceived: any[]; pendingReviews: any[] };
};

export type DashboardTab =
  | 'compras'
  | 'ventas'
  | 'publicaciones'
  | 'pedidos'
  | 'preguntas'
  | 'mensajes'
  | 'tiendas';

type DashboardCacheSnapshot = {
  data: DashboardData | null;
  myProducts: any[];
  myNeeds: any[];
  chats: any[];
  myStores: any[];
};

const getDashboardCacheKey = (uid: string) => `mv_dashboard_snapshot_${uid}`;

const resolveCurrentUserId = (token: string): string | null => {
  const stored = getStoredUser();
  if (stored?.id) return stored.id;
  try {
    const parts = token.split('.');
    if (parts.length === 3) {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded));
      return payload.userId || null;
    }
  } catch {
    // Ignorar error de decodificación
  }
  return null;
};

export function useDashboardController() {
  const router = useRouter();
  const { toast, confirm } = useToast();

  const [data, setData] = useState<DashboardData | null>(null);
  const [myProducts, setMyProducts] = useState<any[]>([]);
  const [myNeeds, setMyNeeds] = useState<any[]>([]);
  const [chats, setChats] = useState<any[]>([]);
  const [myStores, setMyStores] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);

  const [activeTab, setActiveTab] = useState<DashboardTab>('compras');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [linkingStoreId, setLinkingStoreId] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Estados de modales corporativos
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewTxId, setReviewTxId] = useState<string | null>(null);
  const [reviewProductTitle, setReviewProductTitle] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [isPosModalOpen, setIsPosModalOpen] = useState(false);
  const [posTxId, setPosTxId] = useState<string | null>(null);
  const [posAmount, setPosAmount] = useState('');
  const [posDescription, setPosDescription] = useState('');
  const [posStep, setPosStep] = useState<'INPUT' | 'QR'>('INPUT');
  const [posPaymentUrl, setPosPaymentUrl] = useState<string | null>(null);

  const [disputeTxId, setDisputeTxId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  const [stockTargetProduct, setStockTargetProduct] = useState<any | null>(null);
  const [stockInputValue, setStockInputValue] = useState('1');

  const persistSnapshot = useCallback((patch: Partial<DashboardCacheSnapshot>) => {
    const uid = userIdRef.current;
    if (!uid || typeof window === 'undefined') return;
    try {
      const key = getDashboardCacheKey(uid);
      const raw = sessionStorage.getItem(key);
      const prev: DashboardCacheSnapshot = raw
        ? JSON.parse(raw)
        : { data: null, myProducts: [], myNeeds: [], chats: [], myStores: [] };
      sessionStorage.setItem(key, JSON.stringify({ ...prev, ...patch }));
    } catch {
      // Ignorar cuotas de almacenamiento
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      const response = await authFetch(`${API_BASE}/user/dashboard`);

      if (!response.ok) {
        if (response.status === 401) return;
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Fallo del servidor (HTTP ${response.status}).`);
      }

      const dashboardData: DashboardData = await response.json();
      setData(dashboardData);
      setError('');
      persistSnapshot({ data: dashboardData });
    } catch (err: any) {
      setError(err.message);
    }
  }, [router, persistSnapshot]);

  const fetchChats = useCallback(async () => {
    try {
      const chatRes = await authFetch(
        `${API_BASE}/chat/inbox`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (chatRes.ok) {
        const list = await chatRes.json();
        setChats(list);
        persistSnapshot({ chats: list });
      }
    } catch (err) {
      console.error('Error cargando mensajes', err);
    }
  }, [persistSnapshot]);

  const fetchMyProducts = useCallback(async () => {
    try {
      const response = await authFetch(
        `${API_BASE}/user/products`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (response.ok) {
        const list = await response.json();
        setMyProducts(list);
        persistSnapshot({ myProducts: list });
      }
    } catch (err) {
      console.error('Error cargando productos', err);
    }
  }, [persistSnapshot]);

  const fetchMyNeeds = useCallback(async () => {
    try {
      const response = await authFetch(
        `${API_BASE}/user/needs`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (response.ok) {
        const list = await response.json();
        setMyNeeds(list);
        persistSnapshot({ myNeeds: list });
      }
    } catch (err) {
      console.error('Error cargando necesidades', err);
    }
  }, [persistSnapshot]);

  const fetchMyStores = useCallback(async () => {
    try {
      const response = await authFetch(
        `${API_BASE}/user/stores`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (response.ok) {
        const list = await response.json();
        setMyStores(list);
        persistSnapshot({ myStores: list });
      }
    } catch (err) {
      console.error('Error cargando tiendas', err);
    }
  }, [persistSnapshot]);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      router.push('/login');
      return;
    }

    const uid = resolveCurrentUserId(token);
    userIdRef.current = uid;
    setCurrentUserId(uid);

    let hydratedFromCache = false;
    if (uid && typeof window !== 'undefined') {
      try {
        const cachedRaw = sessionStorage.getItem(getDashboardCacheKey(uid));
        if (cachedRaw) {
          const cached: DashboardCacheSnapshot = JSON.parse(cachedRaw);
          if (cached.data) {
            setData(cached.data);
            setMyStores(Array.isArray(cached.myStores) ? cached.myStores : []);
            setMyProducts(Array.isArray(cached.myProducts) ? cached.myProducts : []);
            setMyNeeds(Array.isArray(cached.myNeeds) ? cached.myNeeds : []);
            setChats(Array.isArray(cached.chats) ? cached.chats : []);
            setLoading(false);
            hydratedFromCache = true;
          }
        }
      } catch {
        // Ignorar cache corrupta
      }
    }

    const loadProgressive = async () => {
      if (!hydratedFromCache) setLoading(true);
      await Promise.all([fetchDashboard(), fetchMyStores()]);
      setLoading(false);
      void Promise.all([fetchChats(), fetchMyProducts(), fetchMyNeeds()]);
    };

    void loadProgressive();
  }, [router, fetchDashboard, fetchMyStores, fetchChats, fetchMyProducts, fetchMyNeeds]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const mpOauthStatus = params.get('mp_oauth');
    if (mpOauthStatus === 'connected') {
      setOauthNotice({
        type: 'success',
        text: 'Tu cuenta de Mercado Pago quedó vinculada correctamente para cobros con Split automático.',
      });
      setActiveTab('tiendas');
      void fetchMyStores();
    } else if (mpOauthStatus === 'error') {
      setOauthNotice({
        type: 'error',
        text: 'No pudimos completar la vinculación con Mercado Pago. Intentá nuevamente.',
      });
      setActiveTab('tiendas');
    }
  }, [fetchMyStores]);

  const handleLinkMercadoPago = async (storeId: string) => {
    setLinkingStoreId(storeId);
    try {
      const res = await authFetch(
        `${API_BASE}/mercadopago/oauth/url?storeId=${encodeURIComponent(storeId)}`
      );
      const result = await res.json();
      if (!res.ok || !result.url) {
        throw new Error(result.error || 'No se pudo generar el enlace de vinculación.');
      }
      window.location.href = result.url;
    } catch (err: any) {
      toast.error(`Error vinculando Mercado Pago: ${err?.message || 'Error inesperado'}`);
      setLinkingStoreId(null);
    }
  };

  const handleCardClick = (transactionId: string) => {
    router.push(`/chat/${transactionId}`);
  };

  const handleOrderListDelegatedClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('a')) return;
    const card = target.closest('[data-txid]');
    if (card) {
      const txId = card.getAttribute('data-txid');
      if (txId) handleCardClick(txId);
    }
  };

  const handleReleaseFunds = async (transactionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const ok = await confirm({
      title: 'Confirmar recepción y liberar fondos',
      description:
        '¿Confirmás que recibiste el producto en buenas condiciones?\nEl dinero será transferido al vendedor y esta acción no se puede deshacer.',
      confirmLabel: 'Sí, liberar fondos',
      cancelLabel: 'Cancelar',
      variant: 'primary',
    });
    if (!ok) return;

    setProcessingId(transactionId);
    try {
      const res = await authFetch(`${API_BASE}/transactions/${transactionId}/confirm-delivery`, {
        method: 'PATCH',
      });
      if (res.ok) {
        toast.success('¡Gracias por confirmar! Fondos liberados.');
        await fetchDashboard();
        window.dispatchEvent(new Event('forceReviewCheck'));
      } else {
        const d = await res.json();
        toast.error(d.error || 'No se pudieron liberar los fondos.');
      }
    } catch {
      toast.error('Error de conexión al liberar fondos.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenDisputeModal = (transactionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDisputeTxId(transactionId);
    setDisputeReason('');
  };

  const handleConfirmDispute = async () => {
    if (!disputeTxId) return;
    if (disputeReason.trim().length < 20) {
      toast.warning('Describí el problema con al menos 20 caracteres.');
      return;
    }

    const targetId = disputeTxId;
    setDisputeTxId(null);
    setProcessingId(targetId);
    try {
      const res = await authFetch(`${API_BASE}/transactions/${targetId}/dispute`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: disputeReason.trim() }),
      });
      if (res.ok) {
        toast.info('Transacción en disputa. Nuestro equipo te contactará pronto.');
        await fetchDashboard();
      } else {
        const d = await res.json();
        toast.error(d.error || 'No se pudo abrir la disputa.');
      }
    } catch {
      toast.error('Error de conexión al abrir disputa.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCancelOrder = async (transactionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const ok = await confirm({
      title: 'Cancelar operación',
      description: '¿Seguro que querés cancelar esta operación pendiente?',
      confirmLabel: 'Sí, cancelar',
      cancelLabel: 'Volver',
      variant: 'danger',
    });
    if (!ok) return;

    setProcessingId(transactionId);
    try {
      const res = await authFetch(`${API_BASE}/transactions/${transactionId}/cancel`, {
        method: 'PATCH',
      });
      if (res.ok) {
        toast.info('Operación cancelada.');
        await fetchDashboard();
      } else {
        toast.error('No se pudo cancelar la operación.');
      }
    } catch {
      toast.error('Error de conexión al cancelar.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteTransaction = async (transactionId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const ok = await confirm({
      title: 'Eliminar del historial',
      description: '¿Eliminar esta operación de tu vista de historial?',
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;

    setProcessingId(transactionId);
    try {
      const res = await authFetch(`${API_BASE}/transactions/${transactionId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success('Operación eliminada del historial.');
        await fetchDashboard();
      } else {
        toast.error('No se pudo eliminar del historial.');
      }
    } catch {
      toast.error('Error de conexión al eliminar.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleStatus = async (product: any) => {
    const newStatus = product.status === 'DISPONIBLE' ? 'PAUSADO' : 'DISPONIBLE';
    if (newStatus === 'DISPONIBLE' && product.stock <= 0 && product.type === 'PRODUCTO') {
      toast.warning('No podés reactivar un producto sin stock. Primero agregá unidades.');
      return;
    }

    setProcessingId(product.id);
    try {
      const res = await authFetch(`${API_BASE}/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        toast.success(
          newStatus === 'DISPONIBLE' ? 'Publicación activada.' : 'Publicación pausada.'
        );
        await fetchMyProducts();
      } else {
        toast.error('Error actualizando estado.');
      }
    } catch {
      toast.error('Error de conexión al actualizar estado.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const ok = await confirm({
      title: 'Borrar publicación',
      description: '¿Estás seguro de borrar esta publicación de forma permanente?',
      confirmLabel: 'Sí, borrar',
      cancelLabel: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;

    setProcessingId(productId);
    try {
      const res = await authFetch(`${API_BASE}/products/${productId}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Publicación eliminada.');
        await fetchMyProducts();
      } else {
        const d = await res.json();
        toast.error(d.error || 'No se pudo eliminar la publicación.');
      }
    } catch {
      toast.error('Error de conexión al eliminar.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteNeed = async (needId: string) => {
    const ok = await confirm({
      title: 'Cerrar pedido',
      description:
        '¿Marcar este pedido como completado o cancelado? El anuncio dejará de ser visible.',
      confirmLabel: 'Cerrar pedido',
      cancelLabel: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;

    setProcessingId(needId);
    try {
      const res = await authFetch(`${API_BASE}/needs/${needId}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Pedido cerrado correctamente.');
        await fetchMyNeeds();
      } else {
        const d = await res.json();
        toast.error(d.error || 'No se pudo cerrar el pedido.');
      }
    } catch {
      toast.error('Error de conexión al cerrar pedido.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenStockModal = (product: any) => {
    setStockTargetProduct(product);
    setStockInputValue(String(product.stock ?? 1));
  };

  const handleConfirmStockUpdate = async () => {
    if (!stockTargetProduct) return;
    const newStock = parseInt(stockInputValue, 10);
    if (Number.isNaN(newStock) || newStock < 0) {
      toast.warning('Ingresá una cantidad de stock válida (0 o mayor).');
      return;
    }

    const targetId = stockTargetProduct.id;
    setStockTargetProduct(null);
    setProcessingId(targetId);
    try {
      const res = await authFetch(`${API_BASE}/products/${targetId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: newStock }),
      });
      if (res.ok) {
        toast.success('Stock actualizado.');
        await fetchMyProducts();
      } else {
        toast.error('No se pudo actualizar el stock.');
      }
    } catch {
      toast.error('Error de conexión al actualizar stock.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkAsRead = (questionId: string) => {
    void authFetch(
      `${API_BASE}/questions/${questionId}/read`,
      { method: 'PATCH' },
      { redirectOnAuthFailure: false }
    ).catch((err) => console.error('Error marking as read', err));
  };

  const openReviewModal = (txId: string, title?: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setReviewTxId(txId);
    setReviewProductTitle(title || '');
    setRating(5);
    setComment('');
    setIsReviewModalOpen(true);
  };

  const handleSubmitReview = async () => {
    if (!reviewTxId) return;
    setIsSubmittingReview(true);
    try {
      const res = await authFetch(`${API_BASE}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: reviewTxId, rating, comment }),
      });
      if (res.ok || res.status === 409) {
        toast.success(
          res.status === 409
            ? 'Ya habías calificado esta compra.'
            : '¡Gracias por tu calificación!'
        );
        setIsReviewModalOpen(false);
        setReviewTxId(null);
        await fetchDashboard();
      } else {
        toast.error('Error al enviar reseña.');
      }
    } catch {
      toast.error('Error de conexión al enviar reseña.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const openPosModal = (tx: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setPosTxId(tx.id);
    setPosAmount(Number(tx.amount || 0).toString());
    setPosDescription(`Servicio: ${tx.product?.title}`);
    setPosStep('INPUT');
    setPosPaymentUrl(null);
    setIsPosModalOpen(true);
  };

  const handleGeneratePayment = async () => {
    if (!posTxId || !posAmount || Number(posAmount) <= 0) {
      toast.warning('Ingresá un monto válido mayor a 0.');
      return;
    }
    try {
      const res = await authFetch(`${API_BASE}/transactions/${posTxId}/checkout-dynamic`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parseFloat(posAmount), description: posDescription }),
      });
      if (res.ok) {
        const d = await res.json();
        setPosPaymentUrl(d.paymentUrl);
        setPosStep('QR');
        void fetchDashboard();
      } else {
        const d = await res.json();
        toast.error(d.error || 'No se pudo generar el link de pago.');
      }
    } catch {
      toast.error('Error de conexión al generar el cobro.');
    }
  };

  const totalQuestions =
    (data?.notifications.pendingQuestions?.length || 0) +
    (data?.notifications.answersReceived?.length || 0);
  const totalUnreadMessages = chats.reduce((acc, chat) => acc + (chat._count?.messages || 0), 0);
  const hasCommercialProfile = myStores.length > 0;

  const orderActions = {
    onRelease: (id: string) => void handleReleaseFunds(id),
    onDispute: (id: string) => handleOpenDisputeModal(id),
    onReview: openReviewModal,
    onCancel: (id: string) => void handleCancelOrder(id),
    onDelete: (id: string) => void handleDeleteTransaction(id),
    onPos: openPosModal,
    onCardClick: handleCardClick,
  };

  const inventoryActions = {
    onUpdateStock: handleOpenStockModal,
    onToggleStatus: (prod: any) => void handleToggleStatus(prod),
    onDelete: (id: string) => void handleDeleteProduct(id),
  };

  return {
    data,
    myProducts,
    myNeeds,
    chats,
    myStores,
    loading,
    error,
    currentUserId,
    activeTab,
    setActiveTab,
    processingId,
    linkingStoreId,
    oauthNotice,
    setOauthNotice,
    totalQuestions,
    totalUnreadMessages,
    hasCommercialProfile,
    orderActions,
    inventoryActions,
    handleOrderListDelegatedClick,
    handleDeleteNeed,
    handleLinkMercadoPago,
    handleMarkAsRead,
    isReviewModalOpen,
    setIsReviewModalOpen,
    reviewProductTitle,
    rating,
    setRating,
    comment,
    setComment,
    isSubmittingReview,
    handleSubmitReview,
    isPosModalOpen,
    setIsPosModalOpen,
    posStep,
    posAmount,
    setPosAmount,
    posPaymentUrl,
    handleGeneratePayment,
    disputeTxId,
    setDisputeTxId,
    disputeReason,
    setDisputeReason,
    handleConfirmDispute,
    stockTargetProduct,
    setStockTargetProduct,
    stockInputValue,
    setStockInputValue,
    handleConfirmStockUpdate,
  };
}