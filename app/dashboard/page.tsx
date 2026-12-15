// app/dashboard/page.tsx
"use client";

import Link from 'next/link';
import FinancialHUD from './components/FinancialHUD';
import OrderList from './components/OrderList';
import InventoryList from './components/InventoryList';
import NotificationList from './components/NotificationList';
import NeedsTab from './components/NeedsTab';
import StoresTab from './components/StoresTab';
import StoreLeadsAnalyticsCard from './components/StoreLeadsAnalyticsCard';
import DashboardModals from './components/DashboardModals';
import MandatoryReviewModal from '../../components/MandatoryReviewModal';
import { DashboardTab, useDashboardController } from './useDashboardController';

export default function DashboardPage() {
  const {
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
  } = useDashboardController();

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
            <>
              <StoresTab
                stores={myStores}
                linkingStoreId={linkingStoreId}
                onLinkMercadoPago={(storeId) => void handleLinkMercadoPago(storeId)}
              />
              <StoreLeadsAnalyticsCard stores={myStores} />
            </>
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