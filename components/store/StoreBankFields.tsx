// components/store/StoreBankFields.tsx
"use client";

import { CreateStoreFieldErrors, SavedBankAccount } from './types';

interface StoreBankFieldsProps {
  savedAccounts: SavedBankAccount[];
  paymentSourceMode: 'saved' | 'new';
  onPaymentSourceModeChange: (mode: 'saved' | 'new') => void;
  selectedBankAccountId: string;
  onSelectedBankAccountIdChange: (id: string) => void;
  holderName: string;
  onHolderNameChange: (val: string) => void;
  bankOrWallet: string;
  onBankOrWalletChange: (val: string) => void;
  newStoreCBU: string;
  onNewStoreCBUChange: (val: string) => void;
  newStoreAlias: string;
  onNewStoreAliasChange: (val: string) => void;
  cuitOrDni: string;
  onCuitOrDniChange: (val: string) => void;
  saveToWallet: boolean;
  onSaveToWalletChange: (val: boolean) => void;
  bankAccountLabel: string;
  onBankAccountLabelChange: (val: string) => void;
  errors: Pick<CreateStoreFieldErrors, 'payment' | 'holderName'>;
  onClearError: (field: 'payment' | 'holderName') => void;
}

export default function StoreBankFields({
  savedAccounts,
  paymentSourceMode,
  onPaymentSourceModeChange,
  selectedBankAccountId,
  onSelectedBankAccountIdChange,
  holderName,
  onHolderNameChange,
  bankOrWallet,
  onBankOrWalletChange,
  newStoreCBU,
  onNewStoreCBUChange,
  newStoreAlias,
  onNewStoreAliasChange,
  cuitOrDni,
  onCuitOrDniChange,
  saveToWallet,
  onSaveToWalletChange,
  bankAccountLabel,
  onBankAccountLabelChange,
  errors,
  onClearError,
}: StoreBankFieldsProps) {
  const cleanNewCbu = newStoreCBU.replace(/\D/g, '');

  return (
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
                onPaymentSourceModeChange('new');
              } else {
                onPaymentSourceModeChange('saved');
                onSelectedBankAccountIdChange(e.target.value);
                onClearError('payment');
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
            <label htmlFor="bank-holder" className="block text-xs font-bold text-slate-700 mb-1.5">
              Titular de la cuenta *
            </label>
            <input
              id="bank-holder"
              type="text"
              value={holderName}
              onChange={(e) => {
                onHolderNameChange(e.target.value);
                onClearError('holderName');
              }}
              placeholder="Ej: Juan Pérez"
              className={`w-full rounded-xl border bg-white p-3 text-sm text-slate-900 font-semibold outline-none ${
                errors.holderName ? 'border-[#d50000]' : 'border-slate-200 focus:border-[#1a237e]'
              }`}
            />
            {errors.holderName && (
              <p className="text-xs font-bold text-[#d50000]">{errors.holderName}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bank-entity" className="block text-xs font-bold text-slate-700 mb-1.5">
              Banco o Billetera Virtual
            </label>
            <input
              id="bank-entity"
              type="text"
              value={bankOrWallet}
              onChange={(e) => onBankOrWalletChange(e.target.value)}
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
                onNewStoreCBUChange(e.target.value.replace(/\D/g, ''));
                onClearError('payment');
              }}
              placeholder="Ej: 0000003100012345678901"
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-mono font-bold focus:border-[#1a237e] outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bank-alias" className="block text-xs font-bold text-slate-700 mb-1.5">
              Alias (si no cargás CBU/CVU)
            </label>
            <input
              id="bank-alias"
              type="text"
              maxLength={20}
              value={newStoreAlias}
              onChange={(e) => {
                onNewStoreAliasChange(e.target.value);
                onClearError('payment');
              }}
              placeholder="Ej: mi.tienda.mp"
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-bold focus:border-[#1a237e] outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bank-cuit" className="block text-xs font-bold text-slate-700 mb-1.5">
              CUIT / DNI del titular (Opcional)
            </label>
            <input
              id="bank-cuit"
              type="text"
              inputMode="numeric"
              maxLength={11}
              value={cuitOrDni}
              onChange={(e) => onCuitOrDniChange(e.target.value.replace(/\D/g, ''))}
              placeholder="Ej: 20345678901"
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
            />
          </div>

          <div className="pt-2 border-t border-slate-200/80 space-y-3">
            <label className="flex items-start gap-2.5 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={saveToWallet}
                onChange={(e) => onSaveToWalletChange(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded text-[#1a237e] shrink-0"
              />
              <span>
                Guardar estos datos para cobrar en tus próximas tiendas (sin volver a cargarlos)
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
                  onChange={(e) => onBankAccountLabelChange(e.target.value)}
                  placeholder="Ej: Cuenta Principal Mercado Pago"
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 font-semibold focus:border-[#1a237e] outline-none"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {errors.payment && <p className="text-xs font-bold text-[#d50000]">{errors.payment}</p>}
    </div>
  );
}