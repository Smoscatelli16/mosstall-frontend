// components/CreateStoreForm.tsx
"use client";

import { useState, useEffect } from 'react';
import {
  API_BASE,
  authFetch,
  fetchCurrentUserProfile,
  getStoredUser,
} from '../lib/authSession';
import { uploadImageAsset } from '../lib/imageUpload';
import StoreAvatar from './StoreAvatar';
import { useToast } from './ui/ToastProvider';
import { CreateStoreFieldErrors, SavedBankAccount, StoreType } from './store/types';
import { uploadKycEvidenceFile, validateDocumentOCR } from './store/kycUtils';
import StoreBankFields from './store/StoreBankFields';
import KycBiometricStep from './store/KycBiometricStep';

type CreateStoreFormProps = {
  onSuccess: (store: any) => void;
  onCancel?: () => void;
  canCancel: boolean;
};

export default function CreateStoreForm({ onSuccess, onCancel, canCancel }: CreateStoreFormProps) {
  const { toast } = useToast();

  // Datos base de la Tienda
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreType, setNewStoreType] = useState<StoreType>('PRODUCT_STORE');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Billetera y campos bancarios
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

  // Verificación de Identidad KYC (única vez en la cuenta)
  const [requiresKycStep, setRequiresKycStep] = useState(true);
  const [checkingKycStatus, setCheckingKycStatus] = useState(true);
  const [cuil, setCuil] = useState('');
  const [dniFront, setDniFront] = useState<File | null>(null);
  const [dniBack, setDniBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);

  const [fieldErrors, setFieldErrors] = useState<CreateStoreFieldErrors>({});
  const [isSubmittingStore, setIsSubmittingStore] = useState(false);
  const [submitStatusLabel, setSubmitStatusLabel] = useState('');

  const clearFieldError = (field: keyof CreateStoreFieldErrors) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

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
          const alreadySubmittedKyc =
            Array.isArray(existingStores) &&
            existingStores.some((s) => Boolean(s.hasKycDocuments));
          setRequiresKycStep(!alreadySubmittedKyc);
        }
      } catch {
        // Mantiene requiresKycStep en true por seguridad
      } finally {
        setCheckingKycStatus(false);
      }
    };

    void initStoreSetup();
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

  const cleanNewCbu = newStoreCBU.replace(/\D/g, '');
  const cleanNewAlias = newStoreAlias.trim();
  const hasValidPaymentSource =
    paymentSourceMode === 'saved'
      ? Boolean(selectedBankAccountId)
      : cleanNewCbu.length === 22 || (cleanNewAlias.length >= 6 && cleanNewAlias.length <= 20);

  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: CreateStoreFieldErrors = {};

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
        Configurá tu tienda y tus datos de cobro. Si no subís logo, mostraremos un avatar limpio con
        tus iniciales.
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
              clearFieldError('storeName');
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

        {/* Datos Bancarios / Cuenta de Cobro */}
        <StoreBankFields
          savedAccounts={savedAccounts}
          paymentSourceMode={paymentSourceMode}
          onPaymentSourceModeChange={setPaymentSourceMode}
          selectedBankAccountId={selectedBankAccountId}
          onSelectedBankAccountIdChange={setSelectedBankAccountId}
          holderName={holderName}
          onHolderNameChange={setHolderName}
          bankOrWallet={bankOrWallet}
          onBankOrWalletChange={setBankOrWallet}
          newStoreCBU={newStoreCBU}
          onNewStoreCBUChange={setNewStoreCBU}
          newStoreAlias={newStoreAlias}
          onNewStoreAliasChange={setNewStoreAlias}
          cuitOrDni={cuitOrDni}
          onCuitOrDniChange={setCuitOrDni}
          saveToWallet={saveToWallet}
          onSaveToWalletChange={setSaveToWallet}
          bankAccountLabel={bankAccountLabel}
          onBankAccountLabelChange={setBankAccountLabel}
          errors={{ payment: fieldErrors.payment, holderName: fieldErrors.holderName }}
          onClearError={clearFieldError}
        />

        {/* Verificación de Identidad KYC (única vez) */}
        {requiresKycStep && (
          <KycBiometricStep
            cuil={cuil}
            onCuilChange={setCuil}
            dniFront={dniFront}
            onDniFrontChange={setDniFront}
            dniBack={dniBack}
            onDniBackChange={setDniBack}
            selfie={selfie}
            onSelfieChange={setSelfie}
            errors={{
              cuil: fieldErrors.cuil,
              dniFront: fieldErrors.dniFront,
              selfie: fieldErrors.selfie,
            }}
            onClearError={clearFieldError}
          />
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
  );
}