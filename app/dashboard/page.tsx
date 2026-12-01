// app/dashboard/page.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import FinancialHUD from './components/FinancialHUD';
import OrderList from './components/OrderList';
import InventoryList from './components/InventoryList';
import NotificationList from './components/NotificationList';
import NeedsTab from './components/NeedsTab';
import StoresTab from './components/StoresTab';
import DashboardModals from './components/DashboardModals';
import MandatoryReviewModal from '../../components/MandatoryReviewModal';
import { useToast } from '../../components/ui/ToastProvider';
import { API_BASE, authFetch, getAccessToken, getStoredUser } from '../../lib/authSession';

type DashboardData = {
  metrics: { retained: number; released: number };
  orders: { purchases: any[]; sales: any[] };
  notifications: { pendingQuestions: any[]; answersReceived: any[]; pendingReviews: any[] };
};

type DashboardTab =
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
      const payload = JSON.parse(atob(parts[1]));
      return payload.userId || null;
    }
  } catch {
    // Ignorar error de decodificación
  }
  return null;
};

export default function DashboardPage() {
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

      // 1. Ruta crítica mínima para habilitar el panel (métricas, compras/ventas y tiendas)
      await Promise.all([fetchDashboard(), fetchMyStores()]);
      setLoading(false);

      // 2. Carga diferida en segundo plano para pestañas secundarias sin saturar la DB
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

  const handleExportCSV = () => {
    if (!data) return;
    const rows = [['Tipo', 'ID Transacción', 'Fecha', 'Producto/Servicio', 'Monto', 'Estado']];

    if (data.orders.sales) {
      data.orders.sales.forEach((sale: any) => {
        rows.push([
          'Venta',
          sale.id,
          new Date(sale.createdAt).toLocaleDateString(),
          `"${sale.product?.title || 'N/A'}"`,
          sale.amount,
          sale.state,
        ]);
      });
    }

    if (data.orders.purchases) {
      data.orders.purchases.forEach((purchase: any) => {
        rows.push([
          'Compra',
          purchase.id,
          new Date(purchase.createdAt).toLocaleDateString(),
          `"${purchase.product?.title || 'N/A'}"`,
          purchase.amount,
          purchase.state,
        ]);
      });
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `reporte_metricas_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Reporte CSV descargado.');
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
        <div className="container mx-auto max-w-5xl space-y-8 animate-pulse">
          <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div>
              <div className="h-8 bg-gray-200 rounded-md w-64 mb-2" />
              <div className="h-4 bg-gray-200 rounded-md w-48" />
            </div>
            <div className="flex gap-2">
              <div className="h-10 bg-gray-200 rounded-full w-24" />
              <div className="h-10 bg-gray-200 rounded-full w-24" />
              <div className="h-10 bg-gray-200 rounded-full w-24" />
            </div>
          </div>
          <div className="h-32 bg-gray-200 rounded-3xl w-full" />
          <div className="flex gap-4 border-b border-gray-200 pb-3 overflow-hidden">
            <div className="h-6 bg-gray-200 rounded-md w-24" />
            <div className="h-6 bg-gray-200 rounded-md w-28" />
            <div className="h-6 bg-gray-200 rounded-md w-24" />
            <div className="h-6 bg-gray-200 rounded-md w-32" />
          </div>
          <div className="h-64 bg-white border border-gray-100 rounded-3xl w-full" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 text-center font-sans">
        <p className="text-[#d50000] font-bold text-xl">{error}</p>
      </main>
    );
  }
  if (!data) return null;

  const totalQuestions =
    (data.notifications.pendingQuestions?.length || 0) +
    (data.notifications.answersReceived?.length || 0);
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

  const tabClass = (tab: DashboardTab) =>
    `pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors ${
      activeTab === tab
        ? 'text-[#1a237e] border-[#1a237e]'
        : 'text-gray-400 border-transparent hover:text-gray-700'
    }`;

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-4 md:p-8 font-sans">
      <MandatoryReviewModal />

      <div className="container mx-auto max-w-5xl">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">
              Mi Panel de Control
            </h1>
            <p className="text-gray-500 font-medium mt-1">
              Gestiona tus operaciones y métricas financieras
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-full font-bold transition-all shadow-md hover:-translate-y-0.5 text-sm"
            >
              📊 Exportar Reporte
            </button>
            <Link
              href="/publicar"
              className="bg-[#1a237e] hover:bg-[#121858] text-white px-5 py-2.5 rounded-full font-bold transition-all shadow-md hover:-translate-y-0.5 text-sm"
            >
              📦 Vender
            </Link>
            <Link
              href="/se-busca"
              className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2.5 rounded-full font-bold transition-all shadow-md hover:-translate-y-0.5 text-sm"
            >
              🔄 Pedir
            </Link>
          </div>
        </div>

        {oauthNotice && (
          <div
            className={`mb-6 p-4 rounded-2xl border text-sm font-bold flex items-center justify-between gap-3 ${
              oauthNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-[#d50000]'
            }`}
          >
            <span>{oauthNotice.text}</span>
            <button
              type="button"
              onClick={() => setOauthNotice(null)}
              className="text-xs opacity-70 hover:opacity-100 font-black"
            >
              ✕
            </button>
          </div>
        )}

        <FinancialHUD metrics={data.metrics} />

        {/* Navegación por Pestañas */}
        <div className="flex border-b border-gray-200 mb-6 overflow-x-auto scrollbar-hide">
          <button type="button" onClick={() => setActiveTab('compras')} className={tabClass('compras')}>
            🛍️ Mis Compras ({data.orders.purchases.length})
          </button>

          {hasCommercialProfile && (
            <>
              <button type="button" onClick={() => setActiveTab('ventas')} className={tabClass('ventas')}>
                💰 Mis Ventas ({data.orders.sales.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('publicaciones')}
                className={tabClass('publicaciones')}
              >
                📦 Publicaciones ({myProducts.length})
              </button>
              <button type="button" onClick={() => setActiveTab('tiendas')} className={tabClass('tiendas')}>
                🏪 Mis Tiendas ({myStores.length})
              </button>
            </>
          )}

          <button type="button" onClick={() => setActiveTab('pedidos')} className={tabClass('pedidos')}>
            🔄 Pedidos ({myNeeds.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preguntas')}
            className={`${tabClass('preguntas')} relative`}
          >
            💬 Preguntas{' '}
            {totalQuestions > 0 && (
              <span className="ml-2 bg-[#d50000] text-white text-[10px] px-2 py-0.5 rounded-full shadow-sm">
                {totalQuestions}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mensajes')}
            className={`${tabClass('mensajes')} relative`}
          >
            📩 Mensajes{' '}
            {totalUnreadMessages > 0 && (
              <span className="ml-2 bg-[#d50000] text-white text-[10px] px-2 py-0.5 rounded-full shadow-sm">
                {totalUnreadMessages}
              </span>
            )}
          </button>
        </div>

        {/* Contenido de la Pestaña Activa */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[400px]">
          {activeTab === 'compras' && (
            <div className="cursor-pointer" onClick={handleOrderListDelegatedClick}>
              <OrderList
                orders={data.orders.purchases}
                type="purchases"
                processingId={processingId}
                actions={orderActions}
              />
            </div>
          )}

          {hasCommercialProfile && activeTab === 'ventas' && (
            <div className="cursor-pointer" onClick={handleOrderListDelegatedClick}>
              <OrderList
                orders={data.orders.sales}
                type="sales"
                processingId={processingId}
                actions={orderActions}
              />
            </div>
          )}

          {hasCommercialProfile && activeTab === 'publicaciones' && (
            <InventoryList
              products={myProducts}
              processingId={processingId}
              actions={inventoryActions}
            />
          )}

          {activeTab === 'pedidos' && (
            <NeedsTab
              needs={myNeeds}
              processingId={processingId}
              onDeleteNeed={(id) => void handleDeleteNeed(id)}
            />
          )}

          {hasCommercialProfile && activeTab === 'tiendas' && (
            <StoresTab
              stores={myStores}
              linkingStoreId={linkingStoreId}
              onLinkMercadoPago={(storeId) => void handleLinkMercadoPago(storeId)}
            />
          )}

          {(activeTab === 'preguntas' || activeTab === 'mensajes') && (
            <NotificationList
              activeTab={activeTab}
              pendingQuestions={data.notifications.pendingQuestions}
              answersReceived={data.notifications.answersReceived}
              chats={chats}
              currentUserId={currentUserId}
              onMarkAsRead={handleMarkAsRead}
            />
          )}
        </div>
      </div>

      {/* Modales Corporativos Desacoplados */}
      <DashboardModals
        isReviewModalOpen={isReviewModalOpen}
        reviewProductTitle={reviewProductTitle}
        rating={rating}
        comment={comment}
        isSubmittingReview={isSubmittingReview}
        onRatingChange={setRating}
        onCommentChange={setComment}
        onCloseReviewModal={() => setIsReviewModalOpen(false)}
        onSubmitReview={() => void handleSubmitReview()}
        isPosModalOpen={isPosModalOpen}
        posStep={posStep}
        posAmount={posAmount}
        posPaymentUrl={posPaymentUrl}
        onPosAmountChange={setPosAmount}
        onClosePosModal={() => setIsPosModalOpen(false)}
        onGeneratePayment={() => void handleGeneratePayment()}
        disputeTxId={disputeTxId}
        disputeReason={disputeReason}
        onDisputeReasonChange={setDisputeReason}
        onCloseDisputeModal={() => setDisputeTxId(null)}
        onConfirmDispute={() => void handleConfirmDispute()}
        stockTargetProduct={stockTargetProduct}
        stockInputValue={stockInputValue}
        onStockInputChange={setStockInputValue}
        onCloseStockModal={() => setStockTargetProduct(null)}
        onConfirmStockUpdate={() => void handleConfirmStockUpdate()}
      />
    </main>
  );
}