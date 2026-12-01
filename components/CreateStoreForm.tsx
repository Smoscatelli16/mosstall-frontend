// components/CreateStoreForm.tsx
"use client";

import { useState, useRef, useEffect } from 'react';
import Tesseract from 'tesseract.js';
import {
  API_BASE,
  authFetch,
  fetchCurrentUserProfile,
  getStoredUser,
  getSupabaseClient,
} from '../lib/authSession';
import { compressImageToWebP, uploadImageAsset } from '../lib/imageUpload';
import StoreAvatar from './StoreAvatar';
import { useToast } from './ui/ToastProvider';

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

const CLOUDINARY_UPLOAD_URL = 'https://api.cloudinary.com/v1_1/dpydplv3x/image/upload';
const CLOUDINARY_PRESET = 'mosstall_uploads';

const uploadKycEvidenceFile = async (rawFile: File, label: string): Promise<string> => {
  let processedFile: File = rawFile;
  try {
    processedFile = await compressImageToWebP(rawFile, {
      maxSize: 1280,
      squareCrop: false,
      quality: 0.85,
    });
  } catch {
    processedFile = rawFile;
  }

  try {
    const supabase = getSupabaseClient();
    const bucket = process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || 'avatars';
    const filePath = `kyc-docs/${label}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}.webp`;
    const { error } = await supabase.storage.from(bucket).upload(filePath, processedFile, {
      contentType: processedFile.type || 'image/webp',
      upsert: true,
    });
    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
      if (data?.publicUrl) return data.publicUrl;
    }
  } catch {
    // Respaldo automático a Cloudinary
  }

  const formData = new FormData();
  formData.append('file', processedFile);
  formData.append('upload_preset', CLOUDINARY_PRESET);
  formData.append('folder', 'mosstall_kyc_docs');

  const cloudRes = await fetch(CLOUDINARY_UPLOAD_URL, {
    method: 'POST',
    body: formData,
  });

  if (!cloudRes.ok) {
    throw new Error('No se pudo subir la imagen de verificación.');
  }

  const cloudData = await cloudRes.json();
  if (!cloudData.secure_url) {
    throw new Error('Respuesta inválida al subir documento KYC.');
  }
  return cloudData.secure_url as string;
};

export default function CreateStoreForm({ onSuccess, onCancel, canCancel }: CreateStoreFormProps) {
  const { toast } = useToast();

  // Datos base de la Tienda
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreType, setNewStoreType] = useState<StoreType>('PRODUCT_STORE');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Billetera y campos bancarios con jerarquía visual clara (Task 62A.3)
  const [savedAccounts, setSavedAccounts] = useState<SavedBankAccount[]>([]);
  const [paymentSourceMode, setPaymentSourceMode] = useState<'saved' | 'new'>('new');
  const [selectedBankAccountId, setSelectedBankAccountId] = useState<string>('');
  const [holderName, setHolderName] = useState('');
  const [bankOrWallet, setBankOrWallet] = useState('');
  const [newStoreCBU, setNewStoreCBU] = useState('');
  const [newStoreAlias, setNewStoreAlias] = useState('');
  const [cuitOrDni, setCuitOrDni] = useState('');
  const [saveToWallet, setSaveToWallet] = useState(true);
  const [bankAccountLabel, setBankAccountLabel] = useState('');

  // Verificación de Identidad KYC (Task 62A.4: obligatoria al crear primera tienda)
  const [requiresKycStep, setRequiresKycStep] = useState(true);
  const [checkingKycStatus, setCheckingKycStatus] = useState(true);
  const [cuil, setCuil] = useState('');
  const [dniFront, setDniFront] = useState<File | null>(null);
  const [dniBack, setDniBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);

  // Validación en línea por campo
  const [fieldErrors, setFieldErrors] = useState<{
    storeName?: string;
    payment?: string;
    holderName?: string;
    cuil?: string;
    dniFront?: string;
    selfie?: string;
  }>({});

  const [isSubmittingStore, setIsSubmittingStore] = useState(false);
  const [submitStatusLabel, setSubmitStatusLabel] = useState('');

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
    const initStoreSetup = async () => {
      try {
        const stored = getStoredUser();
        if (stored?.name) setHolderName(stored.name);
        if (stored?.dni) {
          setCuil(stored.dni);
          setCuitOrDni(stored.dni);
        }

        const [accountsRes, storesRes, me] = await Promise.all([
          authFetch(`${API_BASE}/user/bank-accounts`, {}, { redirectOnAuthFailure: false }),
          authFetch(`${API_BASE}/user/stores`, {}, { redirectOnAuthFailure: false }),
          fetchCurrentUserProfile(false),
        ]);

        if (me) {
          if (me.name && !stored?.name) setHolderName(me.name);
          if (me.dni) {
            setCuil(me.dni);
            setCuitOrDni(me.dni);
          }
        }

        if (accountsRes.ok) {
          const list: SavedBankAccount[] = await accountsRes.json();
          if (Array.isArray(list) && list.length > 0) {
            setSavedAccounts(list);
            const defaultAcc = list.find((a) => a.isDefault) || list[0];
            setSelectedBankAccountId(defaultAcc.id);
            setPaymentSourceMode('saved');
          }
        }

        if (storesRes.ok) {
          const existingStores: any[] = await storesRes.json();
          const alreadyValidated =
            Array.isArray(existingStores) &&
            existingStores.some((s) => Boolean(s.isMerchantVerified && s.hasKycDocuments));
          setRequiresKycStep(!alreadyValidated);
        }
      } catch {
        // Mantiene requiresKycStep en true por seguridad
      } finally {
        setCheckingKycStatus(false);
      }
    };

    void initStoreSetup();

    return () => {
      stopCamera();
    };
  }, []);

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const url = await uploadImageAsset(file, 'store-logos');
      setLogoUrl(url);
      toast.success('Logo de tienda cargado.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo subir el logo.');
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
    } catch {
      setCameraState({ isOpen: false, target: null });
      toast.warning(
        'No pudimos abrir la cámara del dispositivo. Podés subir una foto desde tu galería usando el botón "📁 Archivo".'
      );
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

              if (cameraState.target === 'dniFront') {
                setDniFront(file);
                setFieldErrors((prev) => ({ ...prev, dniFront: undefined }));
              } else if (cameraState.target === 'dniBack') {
                setDniBack(file);
              } else if (cameraState.target === 'selfie') {
                setSelfie(file);
                setFieldErrors((prev) => ({ ...prev, selfie: undefined }));
              }

              stopCamera();
              toast.success('Captura guardada correctamente.');
            }
          },
          'image/jpeg',
          0.9
        );
      }
    }
  };

  const validateDocumentOCR = async (file: File, cuilOrDniStr: string): Promise<boolean> => {
    try {
      const {
        data: { text },
      } = await Tesseract.recognize(file, 'spa');
      const upperText = text.toUpperCase();

      const digitsOnly = cuilOrDniStr.replace(/\D/g, '');
      const coreDNI = digitsOnly.length === 11 ? digitsOnly.substring(2, 10) : digitsOnly;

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
    } catch {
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

    const nextErrors: typeof fieldErrors = {};

    if (!newStoreName.trim()) {
      nextErrors.storeName = 'Completá el nombre de tu tienda o perfil comercial.';
    }

    if (!hasValidPaymentSource) {
      nextErrors.payment =
        'Elegí una cuenta guardada o ingresá un CBU/CVU de 22 dígitos (o un Alias de 6 a 20 caracteres).';
    }

    if (paymentSourceMode === 'new' && saveToWallet && !holderName.trim()) {
      nextErrors.holderName = 'Ingresá el nombre y apellido del titular de la cuenta.';
    }

    const cleanIdentityDigits = cuil.replace(/\D/g, '');
    if (requiresKycStep) {
      if (cleanIdentityDigits.length < 7 || cleanIdentityDigits.length > 11) {
        nextErrors.cuil = 'Ingresá tu DNI (7-8 dígitos) o CUIT/CUIL (11 dígitos) sin guiones.';
      }
      if (!dniFront) {
        nextErrors.dniFront = 'Subí o capturá la foto del frente de tu DNI.';
      }
      if (!selfie) {
        nextErrors.selfie = 'Subí o capturá una foto de tu rostro para validar tu identidad.';
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.warning('Completá los campos obligatorios marcados antes de continuar.');
      return;
    }

    setIsSubmittingStore(true);

    try {
      let kycDniFrontUrl: string | undefined;
      let kycDniBackUrl: string | undefined;
      let kycSelfieUrl: string | undefined;
      let kycOcrPassed = false;
      let kycFallbackReason: string | undefined;

      if (requiresKycStep && dniFront && selfie) {
        setSubmitStatusLabel('Subiendo documentación de identidad de forma segura...');
        const [frontUrl, selfieUrl, backUrl] = await Promise.all([
          uploadKycEvidenceFile(dniFront, 'dni_front'),
          uploadKycEvidenceFile(selfie, 'selfie'),
          dniBack ? uploadKycEvidenceFile(dniBack, 'dni_back') : Promise.resolve(undefined),
        ]);

        kycDniFrontUrl = frontUrl;
        kycDniBackUrl = backUrl;
        kycSelfieUrl = selfieUrl;

        setSubmitStatusLabel('Verificando legibilidad del documento...');
        const ocrOk = await validateDocumentOCR(dniFront, cleanIdentityDigits);
        kycOcrPassed = ocrOk;

        if (!ocrOk) {
          kycFallbackReason =
            'OCR automático no concluyó con certeza (iluminación/cámara). Derivado a cola de revisión manual.';
        }
      }

      setSubmitStatusLabel('Creando tu perfil comercial...');

      const isCvu = cleanNewCbu.startsWith('000');
      const payload =
        paymentSourceMode === 'saved'
          ? {
              name: newStoreName.trim(),
              type: newStoreType,
              logoUrl,
              bankAccountId: selectedBankAccountId,
              dni: cleanIdentityDigits || undefined,
              kycDniFrontUrl,
              kycDniBackUrl,
              kycSelfieUrl,
              kycOcrPassed,
              kycFallbackReason,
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
              holderName: holderName.trim() || undefined,
              cuitOrDni: cuitOrDni.replace(/\D/g, '') || cleanIdentityDigits || undefined,
              dni: cleanIdentityDigits || undefined,
              kycDniFrontUrl,
              kycDniBackUrl,
              kycSelfieUrl,
              kycOcrPassed,
              kycFallbackReason,
            };

      const res = await authFetch(`${API_BASE}/stores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        if (data.kycReviewStatus === 'PENDING_MANUAL_REVIEW') {
          toast.info(
            'Tu tienda ya está creada. Nuestro equipo revisará manualmente tu DNI y selfie en breve.',
            'Tienda creada · Verificación en curso'
          );
        } else {
          toast.success('¡Tu perfil comercial quedó creado y verificado!');
        }
        onSuccess(data);
      } else if (res.status === 403 && data.error === 'KYC_REQUIRED') {
        setRequiresKycStep(true);
        toast.warning(
          data.message || 'Necesitamos la foto de tu DNI y una selfie para habilitar tu tienda.'
        );
      } else if (res.status === 403 && data.error?.includes('profesional')) {
        toast.warning(data.error, 'Perfil Profesional requerido');
        window.location.assign('/profile/edit');
      } else {
        toast.error(data.error || 'No se pudo crear el perfil comercial.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Error de conexión al crear tu perfil comercial.');
    } finally {
      setIsSubmittingStore(false);
      setSubmitStatusLabel('');
    }
  };

  if (checkingKycStatus) {
    return (
      <div className="rounded-3xl bg-white p-8 shadow-xl border border-slate-200 text-center">
        <p className="text-sm font-bold text-[#1a237e] animate-pulse">
          Preparando configuración de tienda...
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-3xl bg-white p-6 sm:p-8 shadow-xl border border-slate-200 flex flex-col items-center animate-in fade-in zoom-in duration-200">
        <div className="mb-4 flex flex-col items-center gap-2">
          <StoreAvatar logoUrl={logoUrl} name={newStoreName || 'Mi Tienda'} size="xl" shape="rounded" />
          <label className="text-xs font-bold text-[#1a237e] hover:underline cursor-pointer">
            {uploadingLogo
              ? 'Procesando logo...'
              : logoUrl
                ? 'Cambiar logo (1:1)'
                : '+ Subir logo de tienda (Opcional)'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleLogoFileChange}
              disabled={uploadingLogo}
              className="hidden"
            />
          </label>
        </div>

        <h2 className="text-2xl font-black text-[#1a237e] text-center mb-1.5">
          Crear Perfil Comercial
        </h2>
        <p className="text-slate-500 mb-6 max-w-md text-center font-medium text-sm leading-relaxed">
          Configurá tu tienda y tus datos de cobro. Si no subís logo, mostraremos un avatar limpio
          con tus iniciales.
        </p>

        <form onSubmit={handleCreateStore} noValidate className="w-full max-w-lg text-left space-y-5">
          {/* Nombre de Tienda */}
          <div className="space-y-1.5">
            <label
              htmlFor="store-name"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
            >
              Nombre de tu Tienda / Perfil *
            </label>
            <input
              id="store-name"
              type="text"
              value={newStoreName}
              onChange={(e) => {
                setNewStoreName(e.target.value);
                if (fieldErrors.storeName) {
                  setFieldErrors((prev) => ({ ...prev, storeName: undefined }));
                }
              }}
              placeholder="Ej: Electrónica Posadas / Electricista Matriculado"
              className={`w-full rounded-xl border bg-slate-50 p-3.5 text-slate-900 font-bold outline-none transition-colors ${
                fieldErrors.storeName
                  ? 'border-[#d50000] focus:ring-2 focus:ring-red-200'
                  : 'border-slate-200 focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/20'
              }`}
            />
            {fieldErrors.storeName && (
              <p className="text-xs font-bold text-[#d50000]">{fieldErrors.storeName}</p>
            )}
          </div>

          {/* Tipo de Actividad */}
          <div className="space-y-1.5">
            <label
              htmlFor="store-type"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider"
            >
              Tipo de Actividad *
            </label>
            <select
              id="store-type"
              value={newStoreType}
              onChange={(e) => setNewStoreType(e.target.value as StoreType)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[#1a237e] font-black focus:border-[#1a237e] focus:ring-2 focus:ring-[#1a237e]/20 outline-none cursor-pointer"
            >
              <option value="PRODUCT_STORE">Venta de Productos Físicos</option>
              <option value="SERVICE_PROFESSIONAL">Servicios Profesionales</option>
              <option value="DIGITAL_CREATOR">Venta de Infoproductos / Creador</option>
            </select>
          </div>

          {/* Datos Bancarios / Cuenta de Cobro (Task 62A.3: Jerarquía visual y copy claro) */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div>
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Cuenta donde vas a recibir tus cobros *
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Seleccioná una cuenta guardada o cargá los datos de tu banco o billetera virtual.
              </p>
            </div>

            {savedAccounts.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="saved-bank-select"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  Elegir cuenta de cobro guardada
                </label>
                <select
                  id="saved-bank-select"
                  value={paymentSourceMode === 'saved' ? selectedBankAccountId : 'NEW'}
                  onChange={(e) => {
                    if (e.target.value === 'NEW') {
                      setPaymentSourceMode('new');
                    } else {
                      setPaymentSourceMode('saved');
                      setSelectedBankAccountId(e.target.value);
                      if (fieldErrors.payment) {
                        setFieldErrors((prev) => ({ ...prev, payment: undefined }));
                      }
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
              <div className="space-y-4 bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200">
                <div className="space-y-1.5">
                  <label
                    htmlFor="bank-holder"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Titular de la cuenta *
                  </label>
                  <input
                    id="bank-holder"
                    type="text"
                    value={holderName}
                    onChange={(e) => {
                      setHolderName(e.target.value);
                      if (fieldErrors.holderName) {
                        setFieldErrors((prev) => ({ ...prev, holderName: undefined }));
                      }
                    }}
                    placeholder="Ej: Juan Pérez"
                    className={`w-full rounded-xl border bg-white p-3 text-sm text-slate-900 font-semibold outline-none ${
                      fieldErrors.holderName
                        ? 'border-[#d50000]'
                        : 'border-slate-200 focus:border-[#1a237e]'
                    }`}
                  />
                  {fieldErrors.holderName && (
                    <p className="text-xs font-bold text-[#d50000]">{fieldErrors.holderName}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="bank-entity"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Banco o Billetera Virtual
                  </label>
                  <input
                    id="bank-entity"
                    type="text"
                    value={bankOrWallet}
                    onChange={(e) => setBankOrWallet(e.target.value)}
                    placeholder="Ej: Mercado Pago, Banco Macro, Brubank"
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bank-cbu" className="block text-xs font-bold text-slate-700">
                      CBU / CVU (22 dígitos)
                    </label>
                    <span
                      className={`text-[11px] font-bold ${
                        cleanNewCbu.length === 22 ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {cleanNewCbu.length}/22 dígitos
                    </span>
                  </div>
                  <input
                    id="bank-cbu"
                    type="text"
                    inputMode="numeric"
                    maxLength={22}
                    value={newStoreCBU}
                    onChange={(e) => {
                      setNewStoreCBU(e.target.value.replace(/\D/g, ''));
                      if (fieldErrors.payment) {
                        setFieldErrors((prev) => ({ ...prev, payment: undefined }));
                      }
                    }}
                    placeholder="Ej: 0000003100012345678901"
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-mono font-bold focus:border-[#1a237e] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="bank-alias"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Alias (si no cargás CBU/CVU)
                  </label>
                  <input
                    id="bank-alias"
                    type="text"
                    maxLength={20}
                    value={newStoreAlias}
                    onChange={(e) => {
                      setNewStoreAlias(e.target.value);
                      if (fieldErrors.payment) {
                        setFieldErrors((prev) => ({ ...prev, payment: undefined }));
                      }
                    }}
                    placeholder="Ej: mi.tienda.mp"
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-bold focus:border-[#1a237e] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="bank-cuit"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    CUIT / DNI del titular (Opcional)
                  </label>
                  <input
                    id="bank-cuit"
                    type="text"
                    inputMode="numeric"
                    maxLength={11}
                    value={cuitOrDni}
                    onChange={(e) => setCuitOrDni(e.target.value.replace(/\D/g, ''))}
                    placeholder="Ej: 20345678901"
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200/80 space-y-3">
                  <label className="flex items-start gap-2.5 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveToWallet}
                      onChange={(e) => setSaveToWallet(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded text-[#1a237e] shrink-0"
                    />
                    <span>
                      Guardar estos datos para cobrar en tus próximas tiendas (sin volver a
                      cargarlos)
                      <span className="block text-[11px] font-medium text-slate-500 mt-0.5">
                        Quedarán disponibles en tu perfil para elegirlos con un clic.
                      </span>
                    </span>
                  </label>

                  {saveToWallet && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="bank-label"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        Nombre para identificar esta cuenta
                      </label>
                      <input
                        id="bank-label"
                        type="text"
                        value={bankAccountLabel}
                        onChange={(e) => setBankAccountLabel(e.target.value)}
                        placeholder="Ej: Cuenta Principal Mercado Pago"
                        className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {fieldErrors.payment && (
              <p className="text-xs font-bold text-[#d50000]">{fieldErrors.payment}</p>
            )}
          </div>

          {/* Verificación de Identidad KYC del Titular (Task 62A.4 — Obligatoria 1 sola vez) */}
          {requiresKycStep && (
            <div className="space-y-4 pt-4 border-t border-slate-200">
              <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-4">
                <h3 className="text-xs font-black text-[#1a237e] uppercase tracking-wider flex items-center gap-1.5">
                  <span>🛡️</span> Verificación de Identidad del Titular (Única vez)
                </h3>
                <p className="text-xs text-slate-600 font-medium mt-1 leading-relaxed">
                  Por seguridad del Fideicomiso Mission Vende, validamos tu identidad una sola vez
                  al abrir tu primera tienda. Si tu cámara falla o hay poca luz, igual podés
                  adjuntar las fotos y nuestro equipo las revisará manualmente.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="kyc-cuil"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  DNI o CUIT / CUIL del titular (sin puntos ni guiones) *
                </label>
                <input
                  id="kyc-cuil"
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  value={cuil}
                  onChange={(e) => {
                    setCuil(e.target.value.replace(/\D/g, ''));
                    if (fieldErrors.cuil) setFieldErrors((prev) => ({ ...prev, cuil: undefined }));
                  }}
                  placeholder="Ej: 40123456 o 20401234567"
                  className={`w-full rounded-xl border bg-slate-50 p-3 text-sm text-slate-900 font-bold outline-none ${
                    fieldErrors.cuil
                      ? 'border-[#d50000]'
                      : 'border-slate-200 focus:border-[#1a237e]'
                  }`}
                />
                {fieldErrors.cuil && (
                  <p className="text-xs font-bold text-[#d50000]">{fieldErrors.cuil}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Frente DNI */}
                <div
                  className={`flex flex-col justify-between border-2 border-dashed rounded-2xl p-3.5 bg-slate-50 ${
                    fieldErrors.dniFront ? 'border-[#d50000]' : 'border-indigo-200'
                  }`}
                >
                  <div className="text-center mb-2.5">
                    <span className="text-2xl block mb-1">🪪</span>
                    <span className="text-xs font-black text-slate-800 block">
                      Foto del DNI (Frente) *
                    </span>
                    <span
                      className={`text-[11px] font-bold mt-0.5 block ${
                        dniFront ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {dniFront ? `✓ ${dniFront.name.slice(0, 20)}` : 'Pendiente de carga'}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => startCamera('dniFront')}
                      className="flex-1 bg-[#1a237e] hover:bg-[#121858] text-white text-[11px] font-bold py-2 rounded-lg transition-colors"
                    >
                      📸 Cámara
                    </button>
                    <label className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold py-2 rounded-lg text-center cursor-pointer transition-colors">
                      📁 Archivo
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          setDniFront(f);
                          if (f) setFieldErrors((prev) => ({ ...prev, dniFront: undefined }));
                        }}
                      />
                    </label>
                  </div>
                  {fieldErrors.dniFront && (
                    <p className="text-[11px] font-bold text-[#d50000] mt-1.5 text-center">
                      {fieldErrors.dniFront}
                    </p>
                  )}
                </div>

                {/* Dorso DNI (Opcional) */}
                <div className="flex flex-col justify-between border-2 border-dashed border-slate-200 rounded-2xl p-3.5 bg-slate-50">
                  <div className="text-center mb-2.5">
                    <span className="text-2xl block mb-1">🪪</span>
                    <span className="text-xs font-black text-slate-800 block">
                      Foto del DNI (Dorso · Opcional)
                    </span>
                    <span
                      className={`text-[11px] font-bold mt-0.5 block ${
                        dniBack ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {dniBack ? `✓ ${dniBack.name.slice(0, 20)}` : 'Opcional'}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => startCamera('dniBack')}
                      className="flex-1 bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold py-2 rounded-lg transition-colors"
                    >
                      📸 Cámara
                    </button>
                    <label className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold py-2 rounded-lg text-center cursor-pointer transition-colors">
                      📁 Archivo
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => setDniBack(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Selfie del Titular */}
              <div
                className={`border-2 border-dashed rounded-2xl p-4 bg-slate-50 ${
                  fieldErrors.selfie ? 'border-[#d50000]' : 'border-indigo-300'
                }`}
              >
                <div className="text-center mb-3">
                  <span className="text-2xl block mb-1">🤳</span>
                  <span className="text-xs font-black text-slate-800 block">
                    Foto del Rostro (Selfie del Titular) *
                  </span>
                  <span
                    className={`text-[11px] font-bold mt-0.5 block ${
                      selfie ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {selfie
                      ? `✓ Selfie lista (${selfie.name.slice(0, 22)})`
                      : 'Tomate una selfie frontal o subí una foto clara de tu rostro'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startCamera('selfie')}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white transition-colors ${
                      selfie ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-[#1a237e] hover:bg-[#121858]'
                    }`}
                  >
                    {selfie ? '📸 Repetir Selfie' : '📸 Tomar Selfie'}
                  </button>
                  <label className="flex-1 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold py-2.5 rounded-xl text-center cursor-pointer transition-colors">
                    📁 Subir Foto
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setSelfie(f);
                        if (f) setFieldErrors((prev) => ({ ...prev, selfie: undefined }));
                      }}
                    />
                  </label>
                </div>
                {fieldErrors.selfie && (
                  <p className="text-[11px] font-bold text-[#d50000] mt-2 text-center">
                    {fieldErrors.selfie}
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmittingStore || uploadingLogo}
            className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:bg-slate-400 text-white font-black py-4 rounded-xl shadow-lg transition-all mt-2"
          >
            {isSubmittingStore
              ? submitStatusLabel || 'Validando y creando tienda...'
              : 'Crear Tienda y Comenzar a Vender 🚀'}
          </button>

          {canCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-full text-center text-slate-400 hover:text-slate-600 text-sm font-bold mt-2 transition-colors"
            >
              Cancelar y usar perfil existente
            </button>
          )}
        </form>
      </div>

      {/* Visor de Cámara WebRTC */}
      {cameraState.isOpen && (
        <div className="fixed inset-0 z-9999 flex flex-col bg-black/95 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full p-4 flex justify-between items-center text-white z-10 bg-gradient-to-b from-black/80 to-transparent">
            <span className="font-black text-lg">Mission Vende KYC</span>
            <button
              type="button"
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
                  <span className="absolute -top-10 text-white font-bold text-sm bg-black/60 px-4 py-1 rounded-full text-center">
                    Encuadrá tu rostro sin lentes ni accesorios
                  </span>
                </div>
              ) : (
                <div className="relative w-full max-w-md aspect-[85/54] border-4 border-indigo-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.8)] flex items-center justify-center">
                  <span className="absolute -top-10 text-white font-bold text-sm bg-black/60 px-4 py-1 rounded-full text-center">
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
              type="button"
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