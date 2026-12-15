// app/chat/[id]/page.tsx
"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import MandatoryReviewModal from '../../../components/MandatoryReviewModal';
import { useToast } from '../../../components/ui/ToastProvider';
import { API_BASE, authFetch, clearSession, getAccessToken } from '../../../lib/authSession';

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

  useEffect(() => {
    if (!chatData) return;
    if (
      chatData.transaction &&
      ['FUNDS_RELEASED', 'REFUNDED', 'DISPUTED'].includes(chatData.transaction.state)
    ) {
      return;
    }

    const interval = setInterval(() => {
      void loadMessages(chatData.id);
      if (chatData.transaction?.id) {
        void loadTransactionSecurity(chatData.transaction.id);
      }
    }, 3500);
    return () => clearInterval(interval);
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
          prev ? { ...prev, state: 'FUNDS_RELEASED', requiresDeliveryPin: false, deliveryPin: null } : prev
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

      <div className="bg-white border-b border-gray-200 p-3 shadow-sm">
        <div className="container mx-auto max-w-4xl space-y-2.5 text-sm">
          {!isTransaction ? (
            <div className="w-full flex items-center justify-between bg-purple-50 p-3 rounded-xl border border-purple-100">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🤝</span>
                <p className="text-purple-900 font-medium text-xs sm:text-sm">
                  <strong>Conexión Directa.</strong> Acuerden por chat.
                </p>
              </div>
              {!isBuyerOrCreator && (
                <button
                  type="button"
                  onClick={() => setShowOfferModal(true)}
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-md transition-transform hover:-translate-y-0.5 shrink-0"
                >
                  💳 Generar Oferta
                </button>
              )}
            </div>
          ) : chatData.transaction?.state === 'FUNDS_RELEASED' ? (
            <div className="w-full text-green-700 font-bold bg-green-50 p-3 rounded-xl text-center flex justify-between items-center px-4">
              <span>✅ Operación concluida exitosamente.</span>
              {isBuyerOrCreator && (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('forceReviewCheck'))}
                  className="text-green-800 text-xs font-black underline hover:text-green-900"
                >
                  Dejar una Reseña
                </button>
              )}
            </div>
          ) : chatData.transaction?.state === 'PENDING' ? (
            <div className="w-full flex justify-between items-center bg-yellow-50 p-3 rounded-xl border border-yellow-100 px-4">
              <div>
                <span className="font-bold text-yellow-800 block">
                  Acuerdo de pago por ${Number(chatData.transaction.amount).toLocaleString('es-AR')}
                </span>
                {isBuyerOrCreator && (
                  <span className="text-xs text-yellow-600">Asegura tu pago para avanzar.</span>
                )}
              </div>
              <div className="flex gap-2">
                {isBuyerOrCreator ? (
                  <a
                    href={`/checkout/${chatData.transaction.id}`}
                    className="bg-yellow-500 hover:bg-yellow-600 text-white font-black px-4 py-2 rounded-xl shadow-md transition-transform hover:-translate-y-0.5 whitespace-nowrap text-xs flex items-center justify-center"
                  >
                    💳 Ir a Pagar
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSimulatePayment()}
                    disabled={actionLoading}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black px-4 py-2 rounded-xl shadow-md transition-transform hover:-translate-y-0.5 whitespace-nowrap text-xs flex items-center justify-center"
                  >
                    💰 Dar de Alta Pago (Test)
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap justify-between items-center gap-2 w-full px-2">
                <span className="text-gray-700 font-bold text-xs sm:text-sm">
                  🛡️ Dinero protegido en fideicomiso.
                </span>
                {isBuyerOrCreator ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPinErrorText(null);
                        setDeliveryPinInput(buyerPin || '');
                        setShowConfirmModal(true);
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white text-xs px-4 py-2 rounded-lg font-bold shadow transition-colors"
                    >
                      {requiresPin ? '🔐 Confirmar Recepción con PIN' : 'Liberar Dinero'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDisputeModal(true)}
                      className="text-[#d50000] hover:text-red-800 text-xs font-bold px-2 transition-colors"
                    >
                      Problema
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {requiresPin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPinErrorText(null);
                          setDeliveryPinInput('');
                          setShowConfirmModal(true);
                        }}
                        className="bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-black px-3.5 py-2 rounded-lg shadow-xs transition-colors"
                      >
                        🔑 Ingresar PIN de Entrega
                      </button>
                    ) : (
                      <span className="bg-blue-50 text-[#1a237e] text-xs font-black px-3 py-1.5 rounded-lg border border-blue-100">
                        ENTREGA EL PRODUCTO
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Tarjeta exclusiva del comprador con su PIN de entrega de 4 dígitos (Task 66.2) */}
              {isBuyerOrCreator && buyerPin && (
                <div className="rounded-2xl bg-indigo-50 border border-indigo-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-slate-700">
                    <p className="font-black text-[#1a237e]">
                      🔐 Tu PIN personal de entrega (solo visible para vos)
                    </p>
                    <p className="text-slate-600 font-medium mt-0.5">
                      Entregá este código de 4 dígitos únicamente al recibir tu producto conforme.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xl font-black tracking-[0.35em] bg-white text-[#1a237e] border-2 border-[#1a237e]/20 px-4 py-1.5 rounded-xl select-all">
                      {buyerPin}
                    </span>
                  </div>
                </div>
              )}

              {txSecurity?.shipment?.trackingNumber && (
                <div className="px-2 text-[11px] font-bold text-slate-500 flex items-center justify-between">
                  <span>
                    🚚 Envío Neo Mandados • Tracking:{' '}
                    <span className="font-mono text-slate-800">
                      {txSecurity.shipment.trackingNumber}
                    </span>
                  </span>
                  <span>Estado: {txSecurity.shipment.status}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>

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

      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-md w-full shadow-2xl space-y-4">
            <h3 className="text-2xl font-black text-gray-900">
              {requiresPin ? '🔐 Validar PIN de Entrega' : '✅ Confirmar Recepción'}
            </h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              {requiresPin
                ? 'Ingresá el PIN de 4 dígitos generado para esta compra. Al validarlo, la entrega quedará confirmada y los fondos del fideicomiso se liberarán al vendedor.'
                : '¿Confirmás que recibiste el producto o servicio conforme a lo acordado? Los fondos retenidos se liberarán en la cuenta del vendedor.'}
            </p>

            {requiresPin && (
              <div className="space-y-1.5">
                <label className="block text-xs font-black uppercase text-slate-600">
                  PIN de 4 dígitos
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={deliveryPinInput}
                  onChange={(e) => {
                    setDeliveryPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setPinErrorText(null);
                  }}
                  placeholder="0000"
                  className="w-full bg-slate-50 border-2 border-slate-300 focus:border-[#1a237e] rounded-2xl p-4 text-center font-mono text-2xl font-black tracking-[0.4em] outline-none"
                />
                {pinErrorText && (
                  <p className="text-xs font-bold text-[#d50000] text-center pt-1">
                    {pinErrorText}
                  </p>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleConfirmDeliveryWithPin()}
                disabled={actionLoading || (requiresPin && deliveryPinInput.length !== 4)}
                className="flex-1 px-4 py-3 bg-green-600 hover:bg-green-700 text-white font-black rounded-xl shadow disabled:opacity-50"
              >
                {actionLoading ? '⏳ Validando...' : 'Confirmar y Liberar'}
              </button>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {showDisputeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h3 className="text-2xl font-black text-[#d50000] mb-2">⚖️ Iniciar Disputa</h3>
            <p className="text-gray-600 text-sm mb-4">
              Los fondos se mantendrán retenidos y un administrador de Mission Vende revisará el
              caso. Explica detalladamente el problema:
            </p>
            <textarea
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Ej: El producto llegó roto / El servicio no se prestó..."
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 min-h-[120px] outline-none focus:ring-2 focus:ring-[#d50000] mb-6 text-sm"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void handleOpenDispute()}
                disabled={actionLoading || disputeReason.trim().length < 20}
                className="flex-1 px-4 py-3 bg-[#d50000] hover:bg-red-700 text-white font-black rounded-xl shadow disabled:opacity-50"
              >
                {actionLoading ? '⏳' : 'Abrir Disputa'}
              </button>
              <button
                type="button"
                onClick={() => setShowDisputeModal(false)}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
            {disputeReason.length > 0 && disputeReason.length < 20 && (
              <p className="text-xs text-red-500 mt-3 text-center">
                Escribe al menos 20 caracteres explicando tu situación.
              </p>
            )}
          </div>
        </div>
      )}

      {showOfferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div className="bg-white border border-gray-100 rounded-3xl p-8 max-w-md w-full shadow-2xl">
            <h3 className="text-2xl font-black text-gray-900 mb-2">Crear Oferta de Pago</h3>
            <p className="text-gray-500 text-sm mb-6">
              El comprador recibirá un botón para pagarte a través de la pasarela segura. Tu anuncio
              dejará de recibir ofertas.
            </p>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Precio Total ($)
            </label>
            <input
              type="number"
              value={offerAmount}
              onChange={(e) => setOfferAmount(e.target.value)}
              placeholder="Ej: 50000"
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-xl font-black text-[#1a237e] outline-none focus:ring-2 focus:ring-[#1a237e] mb-4 text-center"
            />
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Concepto Breve
            </label>
            <input
              type="text"
              value={offerDescription}
              onChange={(e) => setOfferDescription(e.target.value)}
              placeholder="Mano de obra y materiales"
              className="w-full bg-slate-50 border border-gray-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-[#1a237e] mb-6"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void handleGenerateOffer()}
                disabled={actionLoading || !offerAmount}
                className="flex-1 px-4 py-3 bg-purple-600 hover:bg-purple-700 text-white font-black rounded-xl shadow disabled:opacity-50"
              >
                {actionLoading ? '⏳' : 'Generar Link'}
              </button>
              <button
                type="button"
                onClick={() => setShowOfferModal(false)}
                className="flex-1 px-4 py-3 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}