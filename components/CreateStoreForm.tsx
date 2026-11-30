// components/CreateStoreForm.tsx
"use client";

import { useState, useRef, useEffect } from 'react';
import Tesseract from 'tesseract.js';
import { API_BASE, authFetch } from '../lib/authSession';
import { uploadImageAsset } from '../lib/imageUpload';
import StoreAvatar from './StoreAvatar';

type StoreType = 'PRODUCT_STORE' | 'SERVICE_PROFESSIONAL' | 'DIGITAL_CREATOR';

interface SavedBankAccount {
  id: string;
  label: string;
  bankOrWallet: string | null;
  cbuOrCvu: string | null;
  alias: string | null;
  holderName: string;
  isDefault: boolean;
}

type CreateStoreFormProps = {
  onSuccess: (store: any) => void;
  onCancel?: () => void;
  canCancel: boolean;
};

export default function CreateStoreForm({ onSuccess, onCancel, canCancel }: CreateStoreFormProps) {
  // Datos base de la Tienda
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreType, setNewStoreType] = useState<StoreType>('PRODUCT_STORE');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Billetera de cuentas guardadas (Task 61B.3)
  const [savedAccounts, setSavedAccounts] = useState<SavedBankAccount[]>([]);
  const [paymentSourceMode, setPaymentSourceMode] = useState<'saved' | 'new'>('new');
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>('');
  const [newStoreCBU, setNewStoreCBU] = useState('');
  const [newStoreAlias, setNewStoreAlias] = useState('');
  const [saveToWallet, setSaveToWallet] = useState(true);
  const [bankAccountLabel, setBankAccountLabel] = useState('');
  const [bankOrWallet, setBankOrWallet] = useState('');

  // Estados del Muro KYC (Task 53.4)
  const [needsKyc, setNeedsKyc] = useState(false);
  const [cuil, setCuil] = useState('');
  const [dniFront, setDniFront] = useState<File | null>(null);
  const [dniBack, setDniBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);

  const [isSubmittingStore, setIsSubmittingStore] = useState(false);
  const [storeMessage, setStoreMessage] = useState('');

  // Cámara WebRTC Biométrica
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraState, setCameraState] = useState<{
    isOpen: boolean;
    target: 'dniFront' | 'dniBack' | 'selfie' | null;
  }>({
    isOpen: false,
    target: null,
  });

  useEffect(() => {
    const loadSavedAccounts = async () => {
      try {
        const res = await authFetch(`${API_BASE}/user/bank-accounts`, {}, { redirectOnAuthFailure: false });
        if (res.ok) {
          const list: SavedBankAccount[] = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            setSavedAccounts(list);
            const defaultAcc = list.find((a) => a.isDefault) || list[0];
            setSelectedBankAccountId(defaultAcc.id);
            setPaymentSourceMode('saved');
          }
        }
      } catch {
        // Fallback silencioso a carga manual
      }
    };
    void loadSavedAccounts();

    return () => {
      stopCamera();
    };
  }, []);

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setStoreMessage('');
    try {
      const url = await uploadImageAsset(file, 'store-logos');
      setLogoUrl(url);
    } catch (err: any) {
      setStoreMessage(`Error: ${err?.message || 'No se pudo subir el logo.'}`);
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const startCamera = async (target: 'dniFront' | 'dniBack' | 'selfie') => {
    setCameraState({ isOpen: true, target });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: target === 'selfie' ? 'user' : 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Error accediendo a la cámara:', err);
      alert('No se pudo acceder a la cámara. Por favor, verifica los permisos de tu navegador.');
      setCameraState({ isOpen: false, target: null });
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setCameraState({ isOpen: false, target: null });
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current && cameraState.target) {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (cameraState.target === 'selfie') {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(
          (blob) => {
            if (blob) {
              const file = new File([blob], `${cameraState.target}_${Date.now()}.jpg`, {
                type: 'image/jpeg',
              });

              if (cameraState.target === 'dniFront') setDniFront(file);
              else if (cameraState.target === 'dniBack') setDniBack(file);
              else if (cameraState.target === 'selfie') setSelfie(file);

              stopCamera();
            }
          },
          'image/jpeg',
          0.9
        );
      }
    }
  };

  const validateDocumentOCR = async (file: File, cuilStr: string): Promise<boolean> => {
    try {
      const {
        data: { text },
      } = await Tesseract.recognize(file, 'spa');
      const upperText = text.toUpperCase();

      let coreDNI = cuilStr;
      if (cuilStr.length === 11) {
        coreDNI = cuilStr.substring(2, 10);
      }

      const keywords = [
        'REPÚBLICA',
        'REPUBLICA',
        'ARGENTINA',
        'MERCOSUR',
        'REGISTRO',
        'TRAMITE',
        'NACIONAL',
        'DNI',
      ];
      const hasKeyword = keywords.some((kw) => upperText.includes(kw));
      const hasDNI = coreDNI.length >= 7 && upperText.includes(coreDNI);

      return hasKeyword || hasDNI;
    } catch (error) {
      console.error('Error en motor OCR:', error);
      return false;
    }
  };

  const cleanNewCbu = newStoreCBU.replace(/\D/g, '');
  const cleanNewAlias = newStoreAlias.trim();
  const hasValidPaymentSource =
    paymentSourceMode === 'saved'
      ? Boolean(selectedBankAccountId)
      : cleanNewCbu.length === 22 || (cleanNewAlias.length >= 6 && cleanNewAlias.length <= 20);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreMessage('');

    if (!newStoreName.trim()) {
      setStoreMessage('Error: Completá el nombre de tu tienda o perfil.');
      return;
    }

    if (!hasValidPaymentSource) {
      setStoreMessage(
        'Error: Elegí una cuenta guardada o ingresá un CBU/CVU de 22 dígitos (o un Alias de 6 a 20 caracteres).'
      );
      return;
    }

    if (needsKyc) {
      if (!cuil || cuil.length < 10) {
        setStoreMessage('Error: Debes ingresar un CUIT/CUIL válido.');
        return;
      }
      if (!dniFront || !dniBack || !selfie) {
        setStoreMessage(
          'Error: Debes capturar las 3 imágenes (Frente, Dorso y Selfie Biométrica) para verificar tu identidad.'
        );
        return;
      }

      setIsSubmittingStore(true);
      setStoreMessage('Analizando legibilidad del DNI... No cierres esta ventana.');

      const isValidDni = await validateDocumentOCR(dniFront, cuil);
      if (!isValidDni) {
        setStoreMessage(
          'Error: La imagen subida no parece ser un DNI argentino válido o no es legible. Verificá la iluminación e intentá de nuevo.'
        );
        setIsSubmittingStore(false);
        return;
      }
    }

    setIsSubmittingStore(true);
    setStoreMessage(
      needsKyc ? 'Documento validado. Creando tu perfil comercial...' : 'Creando tu perfil comercial...'
    );

    const isCvu = cleanNewCbu.startsWith('000');
    const payload =
      paymentSourceMode === 'saved'
        ? {
            name: newStoreName.trim(),
            type: newStoreType,
            logoUrl,
            bankAccountId: selectedBankAccountId,
            dni: needsKyc ? cuil.replace(/\D/g, '') : undefined,
          }
        : {
            name: newStoreName.trim(),
            type: newStoreType,
            logoUrl,
            cbu: cleanNewCbu && !isCvu ? cleanNewCbu : undefined,
            cvu: cleanNewCbu && isCvu ? cleanNewCbu : undefined,
            alias: cleanNewAlias || undefined,
            saveToWallet,
            bankAccountLabel: bankAccountLabel.trim() || `Cuenta ${newStoreName.trim()}`,
            bankOrWallet: bankOrWallet.trim() || undefined,
            dni: needsKyc ? cuil.replace(/\D/g, '') : undefined,
          };

    try {
      const res = await authFetch(`${API_BASE}/stores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        onSuccess(data);
      } else {
        if (res.status === 403 && data.error === 'KYC_REQUIRED') {
          setNeedsKyc(true);
          setStoreMessage('Requerimiento legal: Validá tu identidad para proteger el ecosistema.');
        } else if (res.status === 403 && data.error?.includes('profesional')) {
          alert(data.error);
          window.location.href = '/profile/edit';
        } else {
          setStoreMessage(`Error: ${data.error || 'No se pudo crear el perfil.'}`);
        }
      }
    } catch {
      setStoreMessage('Error de conexión al crear perfil.');
    } finally {
      setIsSubmittingStore(false);
    }
  };

  return (
    <>
      <div className="rounded-3xl bg-white p-8 shadow-xl border border-gray-100 text-center flex flex-col items-center animate-in fade-in zoom-in duration-300">
        {!needsKyc ? (
          <div className="mb-4 flex flex-col items-center gap-2">
            <StoreAvatar logoUrl={logoUrl} name={newStoreName || 'Mi Tienda'} size="xl" shape="rounded" />
            <label className="text-xs font-bold text-[#1a237e] hover:underline cursor-pointer">
              {uploadingLogo ? 'Procesando logo...' : logoUrl ? 'Cambiar logo (1:1)' : '+ Subir logo de tienda (Opcional)'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLogoFileChange}
                disabled={uploadingLogo}
                className="hidden"
              />
            </label>
          </div>
        ) : (
          <span className="text-6xl mb-4">📸</span>
        )}

        <h2 className="text-2xl font-black text-[#1a237e] mb-2">
          {needsKyc ? 'Verificación de Identidad (KYC)' : 'Crear Perfil Comercial'}
        </h2>
        <p className="text-gray-500 mb-6 max-w-md font-medium text-sm leading-relaxed">
          {needsKyc
            ? 'Por normativas de prevención de fraude y Fideicomiso, necesitamos validar tu identidad con captura biométrica.'
            : 'Antes de publicar, configurá tu tienda. Si no subís logo, mostraremos un avatar limpio con tus iniciales.'}
        </p>

        <form onSubmit={handleCreateStore} className="w-full max-w-md text-left space-y-5">
          {!needsKyc && (
            <div className="space-y-5 animate-in slide-in-from-left duration-300">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Nombre de tu Tienda / Perfil
                </label>
                <input
                  type="text"
                  value={newStoreName}
                  onChange={(e) => setNewStoreName(e.target.value)}
                  required
                  placeholder="Ej: Electrónica Juan / Electricista Matriculado"
                  className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-gray-900 font-bold focus:border-[#1a237e] focus:ring-2 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Tipo de Actividad
                </label>
                <select
                  value={newStoreType}
                  onChange={(e) => setNewStoreType(e.target.value as StoreType)}
                  className="w-full rounded-xl border border-gray-200 bg-slate-50 p-3.5 text-[#1a237e] font-black focus:border-[#1a237e] focus:ring-2 outline-none cursor-pointer"
                >
                  <option value="PRODUCT_STORE">Venta de Productos Físicos</option>
                  <option value="SERVICE_PROFESSIONAL">Servicios Profesionales</option>
                  <option value="DIGITAL_CREATOR">Venta de Infoproductos / Creador</option>
                </select>
              </div>

              {/* Selector de Billetera de Cuentas de Cobro (Task 61B.3) */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest">
                  Cuenta de Cobro (CBU / CVU / Alias)
                </label>

                {savedAccounts.length > 0 && (
                  <div className="space-y-2">
                    <select
                      value={paymentSourceMode === 'saved' ? selectedBankAccountId : 'NEW'}
                      onChange={(e) => {
                        if (e.target.value === 'NEW') {
                          setPaymentSourceMode('new');
                        } else {
                          setPaymentSourceMode('saved');
                          setSelectedBankAccountId(e.target.value);
                        }
                      }}
                      className="w-full rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-3.5 text-sm text-[#1a237e] font-bold focus:border-[#1a237e] outline-none cursor-pointer"
                    >
                      {savedAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.label}
                          {acc.cbuOrCvu ? ` (•••• ${acc.cbuOrCvu.slice(-4)})` : ''}
                          {acc.alias ? ` · ${acc.alias}` : ''}
                        </option>
                      ))}
                      <option value="NEW">+ Cargar nueva cuenta</option>
                    </select>
                  </div>
                )}

                {paymentSourceMode === 'new' && (
                  <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-bold text-gray-500 uppercase">
                        <span>CBU / CVU (22 dígitos)</span>
                        <span
                          className={`text-[10px] ${
                            cleanNewCbu.length === 22 ? 'text-green-600' : 'text-slate-400'
                          }`}
                        >
                          {cleanNewCbu.length}/22 dígitos
                        </span>
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={22}
                        value={newStoreCBU}
                        onChange={(e) => setNewStoreCBU(e.target.value.replace(/\D/g, ''))}
                        placeholder="Ej: 0000003100000000000000"
                        className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900 font-bold focus:border-[#1a237e] outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-gray-500 uppercase">
                        Alias (Opcional si cargás CBU/CVU)
                      </label>
                      <input
                        type="text"
                        maxLength={20}
                        value={newStoreAlias}
                        onChange={(e) => setNewStoreAlias(e.target.value)}
                        placeholder="Ej: mi.tienda.mp"
                        className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm text-gray-900 font-bold focus:border-[#1a237e] outline-none"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={saveToWallet}
                        onChange={(e) => setSaveToWallet(e.target.checked)}
                        className="h-4 w-4 rounded text-[#1a237e]"
                      />
                      Guardar esta cuenta en mi billetera para futuras tiendas
                    </label>

                    {saveToWallet && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <input
                          type="text"
                          value={bankAccountLabel}
                          onChange={(e) => setBankAccountLabel(e.target.value)}
                          placeholder="Etiqueta (Ej: MP Principal)"
                          className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-xs text-gray-900 font-medium outline-none"
                        />
                        <input
                          type="text"
                          value={bankOrWallet}
                          onChange={(e) => setBankOrWallet(e.target.value)}
                          placeholder="Banco/Billetera (Ej: Macro)"
                          className="w-full rounded-lg border border-gray-200 bg-white p-2.5 text-xs text-gray-900 font-medium outline-none"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {needsKyc && (
            <div className="space-y-4 animate-in slide-in-from-right duration-500 bg-indigo-50/50 p-5 rounded-2xl border border-indigo-100 shadow-sm">
              <div>
                <label className="mb-1 block text-xs font-black text-[#1a237e] uppercase tracking-widest">
                  CUIT / CUIL
                </label>
                <input
                  type="text"
                  maxLength={11}
                  value={cuil}
                  onChange={(e) => setCuil(e.target.value.replace(/\D/g, ''))}
                  required
                  placeholder="Sin guiones (Ej: 20123456789)"
                  className="w-full rounded-xl border border-indigo-200 bg-white p-3 text-gray-900 font-bold focus:border-[#1a237e] focus:ring-2 focus:ring-indigo-200 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col items-center justify-between border-2 border-dashed border-indigo-200 bg-white rounded-xl p-3 h-full">
                  <span className="text-xl mb-1">🪪</span>
                  <span className="text-[10px] font-bold text-indigo-900 text-center">Frente DNI</span>
                  <span className={`text-[9px] mt-0.5 mb-2 font-bold ${dniFront ? 'text-green-600' : 'text-gray-400'}`}>
                    {dniFront ? '✅ Capturado' : 'Pendiente'}
                  </span>
                  <div className="flex w-full gap-1 mt-auto">
                    <button
                      type="button"
                      onClick={() => startCamera('dniFront')}
                      className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold py-1.5 rounded-lg transition-colors"
                    >
                      📸 Cámara
                    </button>
                    <label className="flex-1 bg-gray-50 hover:bg-gray-100 text-gray-600 text-[10px] font-bold py-1.5 rounded-lg text-center cursor-pointer transition-colors">
                      📁 Archivo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setDniFront(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-col items-center justify-between border-2 border-dashed border-indigo-200 bg-white rounded-xl p-3 h-full">
                  <span className="text-xl mb-1">🪪</span>
                  <span className="text-[10px] font-bold text-indigo-900 text-center">Dorso DNI</span>
                  <span className={`text-[9px] mt-0.5 mb-2 font-bold ${dniBack ? 'text-green-600' : 'text-gray-400'}`}>
                    {dniBack ? '✅ Capturado' : 'Pendiente'}
                  </span>
                  <div className="flex w-full gap-1 mt-auto">
                    <button
                      type="button"
                      onClick={() => startCamera('dniBack')}
                      className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold py-1.5 rounded-lg transition-colors"
                    >
                      📸 Cámara
                    </button>
                    <label className="flex-1 bg-gray-50 hover:bg-gray-100 text-gray-600 text-[10px] font-bold py-1.5 rounded-lg text-center cursor-pointer transition-colors">
                      📁 Archivo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setDniBack(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center border-2 border-dashed border-indigo-300 bg-white rounded-xl p-4">
                <span className="text-2xl mb-1">🤳</span>
                <span className="text-xs font-black text-indigo-900 text-center">
                  Selfie (Prueba de vida)
                </span>
                <span className={`text-[10px] font-bold mt-1 mb-3 ${selfie ? 'text-green-600' : 'text-red-500'}`}>
                  {selfie ? '✅ Verificación biométrica lista' : '⚠️ Obligatorio usar cámara web'}
                </span>
                <button
                  type="button"
                  onClick={() => startCamera('selfie')}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold text-white transition-colors shadow-sm ${
                    selfie ? 'bg-green-600 hover:bg-green-700' : 'bg-[#1a237e] hover:bg-[#121858]'
                  }`}
                >
                  {selfie ? '📸 Repetir Captura' : '📸 Iniciar Captura Facial'}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmittingStore || uploadingLogo || !hasValidPaymentSource}
            className={`w-full text-white font-black py-4 rounded-xl shadow-lg transition-transform mt-2 ${
              isSubmittingStore || uploadingLogo || !hasValidPaymentSource
                ? 'bg-gray-400 cursor-not-allowed opacity-50'
                : 'bg-[#1a237e] hover:bg-[#121858] hover:-translate-y-0.5 active:scale-[0.98]'
            }`}
          >
            {isSubmittingStore
              ? 'Validando y creando...'
              : needsKyc
                ? 'Subir Documentos y Crear Tienda 🔐'
                : 'Comenzar a Vender 🚀'}
          </button>

          {storeMessage && (
            <div
              className={`p-3 rounded-lg text-center text-xs font-bold animate-in zoom-in duration-200 ${
                storeMessage.includes('Error')
                  ? 'bg-red-50 text-[#d50000] border border-red-100'
                  : 'bg-indigo-50 text-[#1a237e] border border-indigo-100'
              }`}
            >
              {storeMessage}
            </div>
          )}

          {canCancel && onCancel && !needsKyc && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full text-center text-gray-400 hover:text-gray-600 text-sm font-bold mt-4 transition-colors"
            >
              Cancelar y usar perfil existente
            </button>
          )}
        </form>
      </div>

      {cameraState.isOpen && (
        <div className="fixed inset-0 z-9999 flex flex-col bg-black/95 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full p-4 flex justify-between items-center text-white z-10 bg-gradient-to-b from-black/80 to-transparent">
            <span className="font-black text-lg">Mission Vende KYC</span>
            <button
              onClick={stopCamera}
              className="text-white bg-white/20 hover:bg-white/30 rounded-full w-10 h-10 flex items-center justify-center transition-colors"
            >
              ✕
            </button>
          </div>

          <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className={`w-full h-full object-cover ${cameraState.target === 'selfie' ? 'scale-x-[-1]' : ''}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6">
              {cameraState.target === 'selfie' ? (
                <div className="relative w-full max-w-sm aspect-[3/4] border-[6px] border-indigo-500 border-dashed rounded-[50%] shadow-[0_0_0_9999px_rgba(0,0,0,0.7)] flex flex-col items-center justify-center">
                  <span className="absolute -top-10 text-white font-bold text-sm bg-black/50 px-4 py-1 rounded-full text-center">
                    Encuadrá tu rostro sin lentes ni accesorios
                  </span>
                </div>
              ) : (
                <div className="relative w-full max-w-md aspect-[85/54] border-4 border-indigo-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.8)] flex items-center justify-center">
                  <span className="absolute -top-10 text-white font-bold text-sm bg-black/50 px-4 py-1 rounded-full text-center">
                    Ubicá el DNI claro y legible dentro del marco
                  </span>
                  <div className="w-16 h-16 border-t-4 border-l-4 border-white absolute top-0 left-0 -mt-1 -ml-1" />
                  <div className="w-16 h-16 border-t-4 border-r-4 border-white absolute top-0 right-0 -mt-1 -mr-1" />
                  <div className="w-16 h-16 border-b-4 border-l-4 border-white absolute bottom-0 left-0 -mb-1 -ml-1" />
                  <div className="w-16 h-16 border-b-4 border-r-4 border-white absolute bottom-0 right-0 -mb-1 -mr-1" />
                </div>
              )}
            </div>
          </div>

          <div className="w-full p-6 pb-10 flex justify-center bg-gradient-to-t from-black to-transparent z-10">
            <button
              onClick={capturePhoto}
              className="w-20 h-20 bg-white/20 rounded-full border-4 border-white flex items-center justify-center hover:bg-white/40 active:scale-95 transition-all shadow-[0_0_20px_rgba(255,255,255,0.3)]"
            >
              <div className="w-14 h-14 bg-white rounded-full" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}