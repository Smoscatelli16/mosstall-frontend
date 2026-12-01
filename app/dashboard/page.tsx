// app/dashboard/page.tsx
"use client";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import FinancialHUD from './components/FinancialHUD';
import OrderList from './components/OrderList';
import InventoryList from './components/InventoryList';
import NotificationList from './components/NotificationList';
import MandatoryReviewModal from '../../components/MandatoryReviewModal';
import StoreAvatar from '../../components/StoreAvatar';
import { useToast } from '../../components/ui/ToastProvider';
import { API_BASE, authFetch, getAccessToken, getStoredUser } from '../../lib/authSession';

type DashboardData = {
  metrics: { retained: number; released: number };
  orders: { purchases: any[]; sales: any[] };
  notifications: { pendingQuestions: any[]; answersReceived: any[]; pendingReviews: any[] };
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

  const [activeTab, setActiveTab] = useState<
    'compras' | 'ventas' | 'publicaciones' | 'pedidos' | 'preguntas' | 'mensajes' | 'tiendas'
  >('compras');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [linkingStoreId, setLinkingStoreId] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Modales propios (reemplazan window.alert, window.confirm y window.prompt)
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

  const fetchDashboard = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      router.push('/login');
      return;
    }

    try {
      const stored = getStoredUser();
      if (stored?.id) {
        setCurrentUserId(stored.id);
      } else {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          setCurrentUserId(payload.userId || null);
        }
      }

      const [response, chatRes] = await Promise.all([
        authFetch(`${API_BASE}/user/dashboard`),
        authFetch(`${API_BASE}/chat/inbox`, {}, { redirectOnAuthFailure: false }),
      ]);

      if (!response.ok) {
        if (response.status === 401) return;
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Fallo del servidor (HTTP ${response.status}).`);
      }

      const dashboardData = await response.json();
      setData(dashboardData);

      if (chatRes.ok) {
        setChats(await chatRes.json());
      }
    } catch (err: any) {
      setError(err.message);
    }
  }, [router]);

  const fetchMyProducts = useCallback(async () => {
    try {
      const response = await authFetch(`${API_BASE}/user/products`, {}, { redirectOnAuthFailure: false });
      if (response.ok) setMyProducts(await response.json());
    } catch (err) {
      console.error('Error cargando productos', err);
    }
  }, []);

  const fetchMyNeeds = useCallback(async () => {
    try {
      const response = await authFetch(`${API_BASE}/user/needs`, {}, { redirectOnAuthFailure: false });
      if (response.ok) setMyNeeds(await response.json());
    } catch (err) {
      console.error('Error cargando necesidades', err);
    }
  }, []);

  const fetchMyStores = useCallback(async () => {
    try {
      const response = await authFetch(`${API_BASE}/user/stores`, {}, { redirectOnAuthFailure: false });
      if (response.ok) setMyStores(await response.json());
    } catch (err) {
      console.error('Error cargando tiendas', err);
    }
  }, []);

  useEffect(() => {
    const loadAllData = async () => {
      setLoading(true);
      await Promise.all([fetchDashboard(), fetchMyProducts(), fetchMyNeeds(), fetchMyStores()]);
      setLoading(false);
    };
    void loadAllData();
  }, [fetchDashboard, fetchMyProducts, fetchMyNeeds, fetchMyStores]);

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

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 p-4 md:p-8 font-sans">
      <MandatoryReviewModal />

      <div className="container mx-auto max-w-5xl">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">Mi Panel de Control</h1>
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

        <div className="flex border-b border-gray-200 mb-6 overflow-x-auto scrollbar-hide">
          <button
            type="button"
            onClick={() => setActiveTab('compras')}
            className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors ${
              activeTab === 'compras'
                ? 'text-[#1a237e] border-[#1a237e]'
                : 'text-gray-400 border-transparent hover:text-gray-700'
            }`}
          >
            🛍️ Mis Compras ({data.orders.purchases.length})
          </button>

          {hasCommercialProfile && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('ventas')}
                className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors ${
                  activeTab === 'ventas'
                    ? 'text-[#1a237e] border-[#1a237e]'
                    : 'text-gray-400 border-transparent hover:text-gray-700'
                }`}
              >
                💰 Mis Ventas ({data.orders.sales.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('publicaciones')}
                className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors ${
                  activeTab === 'publicaciones'
                    ? 'text-[#1a237e] border-[#1a237e]'
                    : 'text-gray-400 border-transparent hover:text-gray-700'
                }`}
              >
                📦 Publicaciones ({myProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tiendas')}
                className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors ${
                  activeTab === 'tiendas'
                    ? 'text-[#1a237e] border-[#1a237e]'
                    : 'text-gray-400 border-transparent hover:text-gray-700'
                }`}
              >
                🏪 Mis Tiendas ({myStores.length})
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('pedidos')}
            className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors ${
              activeTab === 'pedidos'
                ? 'text-[#1a237e] border-[#1a237e]'
                : 'text-gray-400 border-transparent hover:text-gray-700'
            }`}
          >
            🔄 Pedidos ({myNeeds.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preguntas')}
            className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors relative ${
              activeTab === 'preguntas'
                ? 'text-[#1a237e] border-[#1a237e]'
                : 'text-gray-400 border-transparent hover:text-gray-700'
            }`}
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
            className={`pb-3 px-6 text-sm font-bold whitespace-nowrap border-b-[3px] transition-colors relative ${
              activeTab === 'mensajes'
                ? 'text-[#1a237e] border-[#1a237e]'
                : 'text-gray-400 border-transparent hover:text-gray-700'
            }`}
          >
            📩 Mensajes{' '}
            {totalUnreadMessages > 0 && (
              <span className="ml-2 bg-[#d50000] text-white text-[10px] px-2 py-0.5 rounded-full shadow-sm">
                {totalUnreadMessages}
              </span>
            )}
          </button>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[400px]">
          {activeTab === 'compras' && (
            <div
              className="cursor-pointer"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest('button') || target.closest('a')) return;
                const card = target.closest('[data-txid]');
                if (card) {
                  const txId = card.getAttribute('data-txid');
                  if (txId) handleCardClick(txId);
                }
              }}
            >
              <OrderList
                orders={data.orders.purchases}
                type="purchases"
                processingId={processingId}
                actions={orderActions}
              />
            </div>
          )}

          {hasCommercialProfile && activeTab === 'ventas' && (
            <div
              className="cursor-pointer"
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest('button') || target.closest('a')) return;
                const card = target.closest('[data-txid]');
                if (card) {
                  const txId = card.getAttribute('data-txid');
                  if (txId) handleCardClick(txId);
                }
              }}
            >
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
            <div className="p-6">
              {myNeeds.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-gray-200">
                  <p className="text-4xl mb-4">🔍</p>
                  <p className="text-gray-500 font-medium">
                    No has publicado ningún pedido en el Mercado Inverso.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {myNeeds.map((need) => (
                    <div
                      key={need.id}
                      className="flex justify-between items-center bg-white p-5 rounded-2xl border border-gray-200 shadow-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="bg-purple-100 text-purple-800 text-[10px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider">
                            Buscando
                          </span>
                          <span className="text-xs text-gray-400 font-bold">
                            {new Date(need.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h3 className="font-bold text-gray-900 text-lg">{need.title}</h3>
                        <p className="text-sm text-gray-500 mt-1 line-clamp-1">
                          {need.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleDeleteNeed(need.id)}
                          disabled={processingId === need.id}
                          className="text-xs font-bold text-red-600 hover:text-red-800 bg-red-50 hover:bg-red-100 px-4 py-2 rounded-lg transition-colors"
                        >
                          {processingId === need.id ? 'Cerrando...' : 'Borrar / Cerrar Pedido'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {hasCommercialProfile && activeTab === 'tiendas' && (
            <div className="p-6 md:p-8">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-black text-gray-900">Perfiles Comerciales</h2>
                <Link
                  href="/publicar"
                  className="text-sm font-bold text-[#1a237e] bg-blue-50 px-4 py-2 rounded-xl hover:bg-blue-100 transition-colors shadow-sm"
                >
                  + Crear Nuevo Perfil
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {myStores.map((store) => {
                  const isMpLinked = Boolean(store.isMpConnected || store.mpCollectorId);
                  return (
                    <div
                      key={store.id}
                      className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group"
                    >
                      <div
                        className={`absolute top-0 left-0 w-full h-1.5 ${
                          store.type === 'PRODUCT_STORE'
                            ? 'bg-[#1a237e]'
                            : store.type === 'SERVICE_PROFESSIONAL'
                              ? 'bg-slate-800'
                              : 'bg-purple-600'
                        }`}
                      />

                      <div className="flex justify-between items-start gap-3 mb-5 pt-2">
                        <div className="flex items-center gap-3 min-w-0">
                          <StoreAvatar
                            logoUrl={store.logoUrl}
                            name={store.name}
                            size="md"
                            shape="rounded"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1 block">
                              {store.type === 'PRODUCT_STORE' && '🛍️ Tienda de Productos'}
                              {store.type === 'SERVICE_PROFESSIONAL' && '🛠️ Servicios Profesionales'}
                              {store.type === 'DIGITAL_CREATOR' && '💻 Creador Digital'}
                            </span>
                            <h3 className="text-xl font-black text-gray-900 tracking-tight truncate">
                              {store.name}
                            </h3>
                          </div>
                        </div>
                        <Link
                          href={`/tienda/${store.id}`}
                          className="text-[#1a237e] bg-blue-50 hover:bg-[#1a237e] hover:text-white h-10 w-10 flex items-center justify-center rounded-full transition-colors shadow-sm shrink-0"
                          title="Ver Tienda pública"
                        >
                          👁️
                        </Link>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-4 mb-3 border border-gray-100 flex flex-col gap-1">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">
                          Datos de Cobro Recaudación
                        </p>
                        <div className="flex items-center gap-2">
                          <span className="text-lg">🏦</span>
                          <p className="font-bold text-sm text-gray-800">
                            {store.maskedCbuOrCvu ? (
                              `CBU/CVU: ${store.maskedCbuOrCvu}`
                            ) : store.cbu ? (
                              `CBU/CVU: ${store.cbu}`
                            ) : store.cvu ? (
                              `CVU: ${store.cvu}`
                            ) : store.alias ? (
                              `Alias: ${store.alias}`
                            ) : (
                              <span className="text-[#d50000]">⚠️ Sin configurar (Requerido)</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="bg-slate-50 rounded-xl p-4 mb-4 border border-gray-100 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider">
                            Cobro con Tarjeta / Mercado Pago
                          </p>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              isMpLinked
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isMpLinked ? 'Vinculada ✓' : 'Pendiente'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleLinkMercadoPago(store.id)}
                          disabled={linkingStoreId === store.id}
                          className={`w-full py-2.5 px-3 rounded-xl text-xs font-black transition-colors ${
                            isMpLinked
                              ? 'bg-white border border-slate-200 text-slate-700 hover:border-[#1a237e] hover:text-[#1a237e]'
                              : 'bg-[#1a237e] hover:bg-[#121858] text-white shadow-sm'
                          }`}
                        >
                          {linkingStoreId === store.id
                            ? 'Redirigiendo a Mercado Pago...'
                            : isMpLinked
                              ? '↻ Re-vincular cuenta de Mercado Pago'
                              : '🔗 Vincular cuenta de Mercado Pago para cobros'}
                        </button>
                      </div>

                      <div className="flex justify-between items-center text-xs font-bold text-gray-400 border-t border-gray-50 pt-3">
                        <span>Creada el: {new Date(store.createdAt).toLocaleDateString()}</span>
                        <span className="text-green-600 bg-green-50 px-2 py-1 rounded-md">
                          Perfil Activo
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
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

      {/* Modal de Reseña */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-8 rounded-[2rem] w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button
              type="button"
              onClick={() => setIsReviewModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-[#d50000] font-black text-xl"
            >
              ×
            </button>
            <h2 className="text-2xl font-black mb-1 text-center text-gray-900">
              Calificar Experiencia
            </h2>
            {reviewProductTitle && (
              <p className="text-xs font-semibold text-gray-500 text-center truncate">
                {reviewProductTitle}
              </p>
            )}
            <div className="flex justify-center gap-2 mb-6 mt-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`text-4xl transition-transform hover:scale-110 focus:outline-none ${
                    rating >= star ? 'text-yellow-400' : 'text-gray-200'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none mb-6 h-28 resize-none shadow-inner"
              placeholder="Escribe un comentario sobre tu experiencia..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setIsReviewModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleSubmitReview()}
                disabled={isSubmittingReview}
                className="flex-1 py-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black shadow-md flex justify-center items-center"
              >
                {isSubmittingReview ? <span className="animate-spin">⏳</span> : 'Enviar Reseña'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal POS Digital */}
      {isPosModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-8 rounded-[2rem] w-full max-w-md shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <button
              type="button"
              onClick={() => setIsPosModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-[#d50000] font-black text-xl"
            >
              ×
            </button>
            <div className="text-center mb-6">
              <h2 className="text-2xl font-black text-gray-900 mb-1">POS Digital 💲</h2>
              <p className="text-sm font-medium text-gray-500">Genera un cobro presencial</p>
            </div>
            {posStep === 'INPUT' ? (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs text-gray-500 mb-2 font-bold uppercase tracking-wider">
                    MONTO A COBRAR ($)
                  </label>
                  <input
                    type="number"
                    className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-[#1a237e] text-2xl font-black focus:ring-2 focus:ring-[#1a237e] outline-none text-center shadow-inner"
                    value={posAmount}
                    onChange={(e) => setPosAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleGeneratePayment()}
                  className="w-full py-4 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black shadow-lg mt-2 text-lg transition-transform hover:-translate-y-0.5"
                >
                  Generar QR de Pago ➜
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center animate-in slide-in-from-right duration-300">
                <div className="bg-white p-4 rounded-2xl mb-6 shadow-md border border-gray-100">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
                      posPaymentUrl || ''
                    )}`}
                    alt="QR de Pago"
                    className="w-52 h-52"
                  />
                </div>
                <a
                  href={posPaymentUrl || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black shadow-lg text-center block mb-2 transition-transform hover:-translate-y-0.5"
                >
                  🔗 Abrir Link de Pago
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Disputa (reemplaza prompt nativo) */}
      {disputeTxId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-7 rounded-3xl w-full max-w-md shadow-2xl space-y-4">
            <h2 className="text-xl font-black text-[#d50000]">Iniciar Disputa</h2>
            <p className="text-xs text-gray-600 font-medium">
              Describí brevemente el problema (mínimo 20 caracteres). Retendremos los fondos mientras
              nuestro equipo revisa el caso.
            </p>
            <textarea
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Ej: El producto llegó dañado o no coincide con lo publicado..."
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3.5 text-sm outline-none focus:border-[#d50000] h-28 resize-none"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setDisputeTxId(null)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDispute()}
                className="flex-1 py-3 rounded-xl bg-[#d50000] hover:bg-[#b30000] text-white font-black text-sm"
              >
                Abrir Disputa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Stock (reemplaza prompt nativo) */}
      {stockTargetProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 p-7 rounded-3xl w-full max-w-sm shadow-2xl space-y-4">
            <h2 className="text-xl font-black text-gray-900">Actualizar Stock</h2>
            <p className="text-xs text-gray-500 font-semibold truncate">
              {stockTargetProduct.title}
            </p>
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1.5">
                Unidades disponibles
              </label>
              <input
                type="number"
                min="0"
                value={stockInputValue}
                onChange={(e) => setStockInputValue(e.target.value)}
                className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3.5 text-xl font-black text-[#1a237e] text-center outline-none focus:border-[#1a237e]"
              />
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStockTargetProduct(null)}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmStockUpdate()}
                className="flex-1 py-3 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black text-sm"
              >
                Guardar Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}