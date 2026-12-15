// app/chat/[id]/page.tsx
"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import MandatoryReviewModal from '../../../components/MandatoryReviewModal';
import { useToast } from '../../../components/ui/ToastProvider';
import { API_BASE, authFetch, clearSession, getAccessToken } from '../../../lib/authSession';
import ChatStatusBanner from './components/ChatStatusBanner';
import ChatActionModals from './components/ChatActionModals';

type User = {
  id: string;
  name: string | null;
  email: string;
};

type Message = {
  id: string;
  content: string;
  createdAt: string;
  sender: { id: string; name: string | null };
};

type TransactionSecurityDetail = {
  id: string;
  state: string;
  requiresDeliveryPin?: boolean;
  deliveryPin?: string | null;
  deliveryPinVerifiedAt?: string | null;
  shipment?: {
    id: string;
    status: string;
    trackingNumber?: string | null;
    dispatchStatus?: string;
    distanceKm?: number | null;
    shippingCost?: number;
  } | null;
};

type ChatRoomData = {
  id: string;
  transaction?: {
    id: string;
    state: string;
    amount: number;
    product: { title: string; type: string; price: number; images: string[] } | null;
    buyer: User;
    seller: User;
  };
  needListing?: {
    id: string;
    title: string;
    description: string;
    userId: string;
    user: User;
  };
};

export default function ChatRoomPage() {
  const params = useParams();
  const router = useRouter();
  const { toast, confirm } = useToast();

  const transactionId = (params?.id || params?.transactionId) as string;

  const [chatData, setChatData] = useState<ChatRoomData | null>(null);
  const [txSecurity, setTxSecurity] = useState<TransactionSecurityDetail | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [deliveryPinInput, setDeliveryPinInput] = useState('');
  const [pinErrorText, setPinErrorText] = useState<string | null>(null);

  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');

  const [showOfferModal, setShowOfferModal] = useState(false);
  const [offerAmount, setOfferAmount] = useState('');
  const [offerDescription, setOfferDescription] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleSessionExpired = useCallback(
    (showToastNotice = true) => {
      if (showToastNotice) {
        toast.warning(
          'Por motivos de seguridad, debés iniciar sesión nuevamente.',
          'Tu sesión ha expirado'
        );
      }
      clearSession();
      router.push('/login');
    },
    [router, toast]
  );

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      router.push('/login');
      return;
    }
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      setCurrentUserId(payload.userId);
    } catch {
      router.push('/login');
    }
  }, [router]);

  const loadTransactionSecurity = useCallback(async (txId: string) => {
    try {
      const res = await authFetch(
        `${API_BASE}/transactions/${encodeURIComponent(txId)}`,
        {},
        { redirectOnAuthFailure: false }
      );
      if (res.ok) {
        const detail: TransactionSecurityDetail = await res.json();
        setTxSecurity(detail);
      }
    } catch {
      // Mantiene datos actuales si falla el refresco puntual
    }
  }, []);

  const loadMessages = useCallback(
    async (roomId: string) => {
      try {
        const res = await authFetch(
          `${API_BASE}/chat/room/${encodeURIComponent(roomId)}/messages`,
          {},
          { redirectOnAuthFailure: false }
        );
        if (res.status === 403 || res.status === 401) {
          handleSessionExpired(false);
          return;
        }
        if (res.ok) setMessages(await res.json());
      } catch (e) {
        console.error(e);
      }
    },
    [handleSessionExpired]
  );

  const initChat = useCallback(async () => {
    const token = getAccessToken();
    if (!token) return;

    try {
      const res = await authFetch(
        `${API_BASE}/chat/${encodeURIComponent(transactionId)}`,
        { method: 'GET' },
        { redirectOnAuthFailure: false }
      );

      if (res.status === 403 || res.status === 401) {
        handleSessionExpired(true);
        return;
      }
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'No se pudo acceder.');
      }

      const room = await res.json();
      if (!room || (!room.transaction && !room.needListing)) throw new Error('Datos incompletos.');

      if (room.transaction) {
        room.transaction.state = room.transaction.state || room.transaction.status;
      }

      setChatData(room);
      await Promise.all([
        loadMessages(room.id),
        room.transaction?.id ? loadTransactionSecurity(room.transaction.id) : Promise.resolve(),
      ]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [transactionId, handleSessionExpired, loadMessages, loadTransactionSecurity]);

  useEffect(() => {
    if (transactionId) void initChat();
    else if (params && Object.keys(params).length > 0) {
      setError('Error de Ruta: No se encuentra el ID.');
      setLoading(false);
    }
  }, [transactionId, params, initChat]);

  // TASK 67.4: Polling consciente de visibilidad (pausa cuando la pestaña está oculta)
  useEffect(() => {
    if (!chatData) return;
    if (
      chatData.transaction &&
      ['FUNDS_RELEASED', 'REFUNDED', 'DISPUTED'].includes(chatData.transaction.state)
    ) {
      return;
    }

    const syncRoomNow = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      void loadMessages(chatData.id);
      if (chatData.transaction?.id) {
        void loadTransactionSecurity(chatData.transaction.id);
      }
    };

    const interval = setInterval(syncRoomNow, 3500);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncRoomNow();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [chatData, loadMessages, loadTransactionSecurity]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !chatData) return;
    setSending(true);
    try {
      const res = await authFetch(
        `${API_BASE}/chat/message`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatRoomId: chatData.id, content: newMessage }),
        },
        { redirectOnAuthFailure: false }
      );
      if (res.status === 403 || res.status === 401) {
        handleSessionExpired(true);
        return;
      }
      if (res.ok) {
        setNewMessage('');
        await loadMessages(chatData.id);
      } else {
        toast.error('Error al enviar. Es posible que el chat esté cerrado.');
      }
    } catch (error) {
      console.error(error);
      toast.error('Error de conexión al enviar el mensaje.');
    } finally {
      setSending(false);
    }
  };

  const handleGenerateOffer = async () => {
    if (!offerAmount || Number.isNaN(Number(offerAmount)) || Number(offerAmount) <= 0) {
      toast.warning('Ingresá un monto válido mayor a 0.');
      return;
    }
    setActionLoading(true);
    try {
      const res = await authFetch(`${API_BASE}/chat/offer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatRoomId: chatData?.id,
          amount: offerAmount,
          description: offerDescription,
        }),
      });
      if (res.ok) {
        setShowOfferModal(false);
        toast.success('Oferta generada y anuncio cerrado. Ahora el comprador puede pagar.');
        void initChat();
      } else {
        const d = await res.json();
        toast.error(d.error || 'No se pudo generar la oferta.');
      }
    } catch {
      toast.error('Error de conexión al generar la oferta.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSimulatePayment = async () => {
    if (!chatData?.transaction) return;
    const confirmed = await confirm({
      title: 'Simular pago (Modo Test)',
      description: '¿Simular que el comprador ya pagó para probar la liberación y calificación?',
      confirmLabel: 'Simular pago',
      cancelLabel: 'Cancelar',
      variant: 'primary',
    });
    if (!confirmed) return;

    setActionLoading(true);
    try {
      const res = await authFetch(
        `${API_BASE}/transactions/${encodeURIComponent(chatData.transaction.id)}/simulate-payment`,
        { method: 'PATCH' }
      );

      if (res.ok) {
        toast.success('Pago simulado con éxito.');
        void initChat();
      } else {
        toast.error('No se pudo simular el pago en el servidor.');
      }
    } catch {
      toast.error('Error de conexión.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDeliveryWithPin = async () => {
    if (!chatData?.transaction) return;
    const mustProvidePin = Boolean(txSecurity?.requiresDeliveryPin);

    if (mustProvidePin && !/^\d{4}$/.test(deliveryPinInput.trim())) {
      setPinErrorText('Ingresá el código PIN numérico de 4 dígitos.');
      return;
    }

    setPinErrorText(null);
    setActionLoading(true);
    try {
      const endpoint = mustProvidePin
        ? `${API_BASE}/transactions/${encodeURIComponent(chatData.transaction.id)}/verify-pin`
        : `${API_BASE}/transactions/${encodeURIComponent(chatData.transaction.id)}/confirm-delivery`;

      const res = await authFetch(endpoint, {
        method: mustProvidePin ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mustProvidePin ? { pin: deliveryPinInput.trim() } : {}),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setShowConfirmModal(false);
        setDeliveryPinInput('');
        setChatData({
          ...chatData,
          transaction: { ...chatData.transaction, state: 'FUNDS_RELEASED' },
        });
        setTxSecurity((prev) =>
          prev
            ? { ...prev, state: 'FUNDS_RELEASED', requiresDeliveryPin: false, deliveryPin: null }
            : prev
        );
        toast.success(data.message || 'Entrega confirmada y fondos liberados al vendedor.');
        window.dispatchEvent(new Event('forceReviewCheck'));
      } else {
        const msg = data.error || 'No se pudo validar la entrega.';
        setPinErrorText(msg);
        toast.error(msg);
      }
    } catch {
      toast.error('Error de conexión al confirmar la entrega.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenDispute = async () => {
    if (!chatData?.transaction || disputeReason.trim().length < 20) return;
    setActionLoading(true);
    try {
      const res = await authFetch(
        `${API_BASE}/transactions/${encodeURIComponent(chatData.transaction.id)}/dispute`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: disputeReason.trim() }),
        }
      );
      if (res.ok) {
        setShowDisputeModal(false);
        setChatData({
          ...chatData,
          transaction: { ...chatData.transaction, state: 'DISPUTED' },
        });
        toast.info('Disputa abierta. Un administrador revisará el caso.');
      } else {
        toast.error('No se pudo abrir la disputa.');
      }
    } catch {
      toast.error('Error de conexión al abrir la disputa.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-[#1a237e]">
        Cargando sala...
      </main>
    );
  }
  if (error) {
    return (
      <main className="min-h-screen bg-slate-50 flex items-center justify-center font-bold text-[#d50000]">
        {error}
      </main>
    );
  }
  if (!chatData) return null;

  const isTransaction = !!chatData.transaction;
  const isNeed = !!chatData.needListing;

  let otherUser: User | null = null;
  let isBuyerOrCreator = false;
  let displayTitle = '';
  let displayRole = '';
  let isClosed = false;

  if (isTransaction && chatData.transaction) {
    isBuyerOrCreator = chatData.transaction.buyer.id === currentUserId;
    otherUser = isBuyerOrCreator ? chatData.transaction.seller : chatData.transaction.buyer;
    displayTitle = chatData.transaction.product?.title || 'Acuerdo Privado';
    displayRole = isBuyerOrCreator ? 'Vendedor / Oferente' : 'Comprador / Cliente';
    isClosed = ['FUNDS_RELEASED', 'REFUNDED', 'DISPUTED'].includes(chatData.transaction.state);
  } else if (isNeed && chatData.needListing) {
    isBuyerOrCreator = chatData.needListing.userId === currentUserId;
    const offererFromMessages = messages.find(
      (m) => m.sender.id !== chatData.needListing?.userId
    )?.sender;
    otherUser = isBuyerOrCreator
      ? (offererFromMessages as User) || { id: 'offerer', name: 'Oferente', email: '' }
      : chatData.needListing.user;

    displayTitle = chatData.needListing.title;
    displayRole = isBuyerOrCreator ? 'Oferente' : 'Buscando';
    isClosed = false;
  }

  const buyerPin = isBuyerOrCreator ? txSecurity?.deliveryPin : null;
  const requiresPin = Boolean(txSecurity?.requiresDeliveryPin);

  return (
    <main className="flex flex-col h-screen bg-slate-50 text-gray-900 font-sans relative">
      <MandatoryReviewModal />

      <header className="bg-white border-b border-gray-200 p-4 shadow-sm z-10">
        <div className="container mx-auto max-w-4xl flex justify-between items-center">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="text-gray-400 hover:text-[#1a237e] text-xl transition-colors font-bold"
            >
              ←
            </Link>
            <div className="h-12 w-12 rounded-full bg-[#1a237e]/10 flex items-center justify-center font-black text-[#1a237e] text-xl shrink-0">
              {otherUser?.name?.charAt(0) || '?'}
            </div>
            <div>
              <h1 className="font-black text-gray-900 text-lg flex items-center gap-2">
                {otherUser?.name || 'Usuario'}
                <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded-md text-gray-600 uppercase tracking-widest font-black border border-gray-200">
                  {displayRole}
                </span>
              </h1>
              <p className="text-xs text-gray-500 font-medium truncate max-w-[200px] md:max-w-[400px]">
                {displayTitle}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            {isTransaction && chatData.transaction ? (
              <>
                {chatData.transaction.state === 'PENDING' && (
                  <span className="px-3 py-1 rounded-md text-[10px] font-black uppercase bg-yellow-100 text-yellow-700">
                    ⏳ ESPERANDO PAGO
                  </span>
                )}
                {chatData.transaction.state === 'PAID_HELD' && (
                  <span className="px-3 py-1 rounded-md text-[10px] font-black uppercase bg-blue-100 text-[#1a237e]">
                    🛡️ PAGO RETENIDO
                  </span>
                )}
                {chatData.transaction.state === 'FUNDS_RELEASED' && (
                  <span className="px-3 py-1 rounded-md text-[10px] font-black uppercase bg-green-100 text-green-700">
                    ✅ FINALIZADO
                  </span>
                )}
              </>
            ) : (
              <span className="px-3 py-1 rounded-md text-[10px] font-black uppercase bg-purple-100 text-purple-800">
                🔄 MERCADO INVERSO
              </span>
            )}
          </div>
        </div>
      </header>

      <ChatStatusBanner
        isTransaction={isTransaction}
        transaction={chatData.transaction}
        isBuyerOrCreator={isBuyerOrCreator}
        buyerPin={buyerPin}
        requiresPin={requiresPin}
        shipment={txSecurity?.shipment}
        actionLoading={actionLoading}
        onOpenOfferModal={() => setShowOfferModal(true)}
        onSimulatePayment={() => void handleSimulatePayment()}
        onOpenConfirmModal={(prefillPin) => {
          setPinErrorText(null);
          setDeliveryPinInput(prefillPin);
          setShowConfirmModal(true);
        }}
        onOpenDisputeModal={() => setShowDisputeModal(true)}
      />

      <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50 scroll-smooth">
        <div className="container mx-auto max-w-4xl flex flex-col gap-4">
          <div className="text-center py-6 text-gray-400 text-xs font-bold uppercase tracking-widest">
            Inicio de la conversación
          </div>
          {messages.map((msg) => {
            const isMe = msg.sender.id === currentUserId;
            return (
              <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-5 py-3 text-[15px] font-medium shadow-sm ${
                    isMe
                      ? 'bg-[#1a237e] text-white rounded-br-sm'
                      : 'bg-white text-gray-800 border border-gray-100 rounded-bl-sm'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  <span
                    className={`text-[10px] block text-right mt-2 font-bold uppercase ${
                      isMe ? 'text-blue-200' : 'text-gray-400'
                    }`}
                  >
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="bg-white border-t border-gray-200 p-4 pb-6 md:pb-4 shadow-sm">
        {isClosed ? (
          <div className="container mx-auto max-w-4xl text-center text-gray-400 font-bold py-3 bg-slate-50 rounded-xl border border-dashed border-gray-200">
            Chat finalizado.
          </div>
        ) : (
          <form onSubmit={handleSend} className="container mx-auto max-w-4xl flex gap-3">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Escribe un mensaje..."
              className="flex-1 bg-slate-50 border border-gray-200 rounded-xl px-5 py-3.5 outline-none focus:ring-2 focus:ring-[#1a237e]"
            />
            <button
              type="submit"
              disabled={sending || !newMessage.trim()}
              className="bg-[#1a237e] text-white font-black rounded-xl px-6 hover:-translate-y-0.5 disabled:opacity-50"
            >
              Enviar
            </button>
          </form>
        )}
      </div>

      <ChatActionModals
        showConfirmModal={showConfirmModal}
        requiresPin={requiresPin}
        deliveryPinInput={deliveryPinInput}
        pinErrorText={pinErrorText}
        actionLoading={actionLoading}
        onDeliveryPinChange={(val) => {
          setDeliveryPinInput(val);
          setPinErrorText(null);
        }}
        onConfirmDelivery={() => void handleConfirmDeliveryWithPin()}
        onCloseConfirmModal={() => setShowConfirmModal(false)}
        showDisputeModal={showDisputeModal}
        disputeReason={disputeReason}
        onDisputeReasonChange={setDisputeReason}
        onOpenDispute={() => void handleOpenDispute()}
        onCloseDisputeModal={() => setShowDisputeModal(false)}
        showOfferModal={showOfferModal}
        offerAmount={offerAmount}
        offerDescription={offerDescription}
        onOfferAmountChange={setOfferAmount}
        onOfferDescriptionChange={setOfferDescription}
        onGenerateOffer={() => void handleGenerateOffer()}
        onCloseOfferModal={() => setShowOfferModal(false)}
      />
    </main>
  );
}