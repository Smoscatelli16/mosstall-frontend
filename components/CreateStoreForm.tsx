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

  // Billetera y campos bancarios propios de la tienda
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

  // Verificación de Identidad KYC (heredable en tiendas adicionales del mismo titular)
  const [hasVerifiedIdentity, setHasVerifiedIdentity] = useState(false);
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
          const inheritedOrVerified =
            Array.isArray(existingStores) &&
            existingStores.some((s) =>
              Boolean(s.canInheritIdentityForNewStore || s.isMerchantVerified || s.hasKycDocuments)
            );
          setHasVerifiedIdentity(inheritedOrVerified);
        }
      } catch {
        // Por defecto mantiene el bloque de carga KYC disponible sin bloquear creación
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
        'Elegí una cuenta guardada o ingresá un CBU/CVU de 22 dígitos (o un Alias de 6 a 20 caracteres) propio de esta tienda.';
    }

    if (paymentSourceMode === 'new' && saveToWallet && !holderName.trim()) {
      nextErrors.holderName = 'Ingresá el nombre y apellido del titular de la cuenta.';
    }

    const cleanIdentityDigits = cuil.replace(/\D/g, '');
    const partialKycSelected = Boolean(dniFront || selfie || dniBack);

    if (partialKycSelected) {
      if (cleanIdentityDigits.length < 7 || cleanIdentityDigits.length > 11) {
        nextErrors.cuil = 'Ingresá tu DNI (7-8 dígitos) o CUIT/CUIL (11 dígitos) sin guiones.';
      }
      if (!dniFront) {
        nextErrors.dniFront = 'Subí o capturá el frente de tu DNI para completar el envío.';
      }
      if (!selfie) {
        nextErrors.selfie = 'Subí o capturá una foto de tu rostro para completar el envío.';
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
      let kycFallbackReason: string | undefined;

      if (!hasVerifiedIdentity && dniFront && selfie) {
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
        if (!ocrOk) {
          kycFallbackReason =
            'Guía OCR: imagen con baja nitidez o reflejo. Derivada a revisión manual.';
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
              kycFallbackReason,
              termsAccepted: true,
              termsVersion: '1.0',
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
              kycFallbackReason,
              termsAccepted: true,
              termsVersion: '1.0',
            };

      const res = await authFetch(`${API_BASE}/stores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        if (data.inheritedIdentity || data.kycReviewStatus === 'VERIFIED') {
          toast.success(
            '¡Tienda creada! Heredamos tu identidad ya verificada y configuramos los datos propios de tu nueva tienda.'
          );
        } else {
          toast.info(
            'Podés ir armando tu tienda y cargando productos desde ahora; por seguridad se harán visibles al público al aprobar la verificación.',
            'Tienda lista para preparar'
          );
        }
        onSuccess(data);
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
      <p className="text-slate-500 mb-5 max-w-md text-center font-medium text-sm leading-relaxed">
        {hasVerifiedIdentity
          ? 'Tu identidad personal ya está verificada. Completá los datos y medio de cobro propios de esta nueva tienda.'
          : 'Armá tu tienda y cargá tus productos desde ahora. Por seguridad de compradores y vendedores, se mostrarán al público al aprobarse la verificación.'}
      </p>

      {hasVerifiedIdentity && (
        <div className="w-full max-w-lg mb-5 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900 font-medium leading-relaxed">
          <strong>✓ Identidad personal ya verificada:</strong> no necesitás volver a enviar tu
          DNI ni selfie para esta tienda adicional.
        </div>
      )}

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

        {/* Datos Bancarios / Cuenta de Cobro de la Tienda */}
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

        {/* Verificación de Identidad KYC (opcional al crear para poder armar catálogo sin trabas) */}
        {!hasVerifiedIdentity && (
          <div className="space-y-2">
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3 leading-relaxed">
              Podés crear tu tienda ahora mismo sin adjuntar documentos todavía (tendrá un tope de
              hasta 20 publicaciones ocultas al público hasta verificar) o subir DNI y selfie ya para
              dejar lista la validación.
            </p>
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
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmittingStore || uploadingLogo}
          className="w-full bg-[#1a237e] hover:bg-[#121858] disabled:bg-slate-400 text-white font-black py-4 rounded-xl shadow-lg transition-all mt-2"
        >
          {isSubmittingStore
            ? submitStatusLabel || 'Guardando tienda...'
            : 'Crear Tienda y Preparar Catálogo 🚀'}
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