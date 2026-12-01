// app/profile/edit/components/BankAccountsSection.tsx
"use client";

import { useState } from 'react';
import { API_BASE, authFetch } from '../../../../lib/authSession';
import { useToast } from '../../../../components/ui/ToastProvider';

export interface BankAccountItem {
  id: string;
  label: string;
  bankOrWallet: string | null;
  cbuOrCvu: string | null;
  alias: string | null;
  holderName: string;
  cuitOrDni: string | null;
  isDefault: boolean;
}

interface BankAccountsSectionProps {
  initialAccounts: BankAccountItem[];
  defaultHolderName: string;
  defaultCuitOrDni: string;
}

export default function BankAccountsSection({
  initialAccounts,
  defaultHolderName,
  defaultCuitOrDni,
}: BankAccountsSectionProps) {
  const { toast, confirm } = useToast();

  const [bankAccounts, setBankAccounts] = useState<BankAccountItem[]>(initialAccounts);
  const [savingAccount, setSavingAccount] = useState(false);
  const [deletingAccountId, setDeletingAccountId] = useState<string | null>(null);

  const [acctLabel, setAcctLabel] = useState('');
  const [acctBankOrWallet, setAcctBankOrWallet] = useState('');
  const [acctCbuOrCvu, setAcctCbuOrCvu] = useState('');
  const [acctAlias, setAcctAlias] = useState('');
  const [acctHolderName, setAcctHolderName] = useState(defaultHolderName);
  const [acctCuitOrDni, setAcctCuitOrDni] = useState(defaultCuitOrDni);
  const [acctIsDefault, setAcctIsDefault] = useState(false);

  const [bankErrors, setBankErrors] = useState<{
    label?: string;
    holderName?: string;
    account?: string;
  }>({});

  const handleAddBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanCbu = acctCbuOrCvu.replace(/\D/g, '');
    const cleanAlias = acctAlias.trim();
    const nextErrors: typeof bankErrors = {};

    if (!acctLabel.trim()) {
      nextErrors.label = 'Poné un nombre identificador (ej. Mercado Pago Principal).';
    }
    if (!acctHolderName.trim()) {
      nextErrors.holderName = 'Ingresá el nombre y apellido del titular de la cuenta.';
    }
    if (!cleanCbu && !cleanAlias) {
      nextErrors.account = 'Ingresá un CBU/CVU de 22 dígitos o un Alias.';
    } else if (cleanCbu && cleanCbu.length !== 22) {
      nextErrors.account = 'El CBU/CVU debe tener exactamente 22 dígitos numéricos.';
    }

    setBankErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.warning('Revisá los campos marcados de la cuenta bancaria.');
      return;
    }

    setSavingAccount(true);
    try {
      const res = await authFetch(`${API_BASE}/user/bank-accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: acctLabel.trim(),
          bankOrWallet: acctBankOrWallet.trim() || undefined,
          cbuOrCvu: cleanCbu || undefined,
          alias: cleanAlias || undefined,
          holderName: acctHolderName.trim(),
          cuitOrDni: acctCuitOrDni.replace(/\D/g, '') || undefined,
          isDefault: acctIsDefault,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'No se pudo guardar la cuenta.');
        return;
      }

      setBankAccounts((prev) => {
        const updated = data.isDefault ? prev.map((a) => ({ ...a, isDefault: false })) : prev;
        return [data, ...updated];
      });
      setAcctLabel('');
      setAcctBankOrWallet('');
      setAcctCbuOrCvu('');
      setAcctAlias('');
      setAcctIsDefault(false);
      setBankErrors({});
      toast.success('Cuenta de cobro guardada en tu billetera.');
    } catch {
      toast.error('Error de conexión al guardar la cuenta de cobro.');
    } finally {
      setSavingAccount(false);
    }
  };

  const handleDeleteBankAccount = async (id: string) => {
    const confirmed = await confirm({
      title: 'Eliminar cuenta de cobro',
      description:
        '¿Estás seguro de eliminar esta cuenta de tu billetera guardada? Las tiendas ya creadas conservarán sus datos actuales.',
      confirmLabel: 'Eliminar cuenta',
      cancelLabel: 'Cancelar',
      variant: 'danger',
    });
    if (!confirmed) return;

    setDeletingAccountId(id);
    try {
      const res = await authFetch(`${API_BASE}/user/bank-accounts/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setBankAccounts((prev) => prev.filter((a) => a.id !== id));
        toast.success('Cuenta eliminada correctamente.');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'No se pudo eliminar la cuenta.');
      }
    } catch {
      toast.error('Error de conexión al eliminar la cuenta.');
    } finally {
      setDeletingAccountId(null);
    }
  };

  return (
    <section className="pt-10 border-t-2 border-gray-100 space-y-6">
      <div>
        <h2 className="text-2xl font-black text-[#1a237e]">
          Billetera de Cuentas de Cobro (CBU / CVU / Alias)
        </h2>
        <p className="text-gray-500 text-sm mt-1 font-medium">
          Guardá tus cuentas una vez para elegirlas en un clic al crear o editar tus tiendas. Esta
          información es privada y nunca se muestra públicamente en el catálogo.
        </p>
      </div>

      {bankAccounts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bankAccounts.map((acc) => (
            <div
              key={acc.id}
              className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black text-slate-900 text-sm">{acc.label}</h3>
                  {acc.isDefault && (
                    <span className="text-[10px] font-black uppercase bg-[#1a237e] text-white px-2 py-0.5 rounded-full">
                      Principal
                    </span>
                  )}
                </div>
                {acc.bankOrWallet && (
                  <p className="text-xs font-bold text-slate-500 mt-0.5">{acc.bankOrWallet}</p>
                )}
                <p className="text-xs text-slate-700 mt-2">
                  <span className="font-bold">Titular:</span> {acc.holderName}
                </p>
                {acc.cbuOrCvu && (
                  <p className="text-xs font-mono text-slate-600 mt-1 break-all">
                    CBU/CVU: •••• {acc.cbuOrCvu.slice(-6)}
                  </p>
                )}
                {acc.alias && (
                  <p className="text-xs font-semibold text-indigo-800 mt-0.5">Alias: {acc.alias}</p>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleDeleteBankAccount(acc.id)}
                  disabled={deletingAccountId === acc.id}
                  className="text-xs font-bold text-[#d50000] hover:underline disabled:opacity-50"
                >
                  {deletingAccountId === acc.id ? 'Eliminando...' : 'Eliminar cuenta'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs font-semibold text-slate-500 text-center">
          Todavía no tenés cuentas de cobro guardadas. Agregá tu primera cuenta abajo.
        </div>
      )}

      <form
        onSubmit={handleAddBankAccount}
        noValidate
        className="bg-slate-50/70 p-5 md:p-6 rounded-2xl border border-slate-200 space-y-4"
      >
        <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
          + Agregar nueva cuenta de cobro
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase">
              Nombre de la cuenta *
            </label>
            <input
              type="text"
              value={acctLabel}
              onChange={(e) => {
                setAcctLabel(e.target.value);
                if (bankErrors.label) setBankErrors((prev) => ({ ...prev, label: undefined }));
              }}
              placeholder="Ej: Mercado Pago Principal / Banco Macro"
              className={`w-full bg-white border rounded-xl p-3 text-sm text-gray-900 font-medium outline-none ${
                bankErrors.label
                  ? 'border-[#d50000]'
                  : 'border-gray-200 focus:ring-2 focus:ring-[#1a237e]'
              }`}
            />
            {bankErrors.label && (
              <p className="text-xs font-bold text-[#d50000]">{bankErrors.label}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase">
              Banco o Billetera
            </label>
            <input
              type="text"
              value={acctBankOrWallet}
              onChange={(e) => setAcctBankOrWallet(e.target.value)}
              placeholder="Ej: Mercado Pago, Banco Macro, Brubank"
              className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="flex justify-between text-xs font-bold text-gray-600 mb-1.5 uppercase">
              <span>CBU / CVU (22 dígitos)</span>
              <span
                className={
                  acctCbuOrCvu.length === 22 ? 'text-green-600 font-black' : 'text-gray-400'
                }
              >
                {acctCbuOrCvu.length}/22
              </span>
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={22}
              value={acctCbuOrCvu}
              onChange={(e) => {
                setAcctCbuOrCvu(e.target.value.replace(/\D/g, ''));
                if (bankErrors.account) {
                  setBankErrors((prev) => ({ ...prev, account: undefined }));
                }
              }}
              placeholder="Ej: 0000003100012345678901"
              className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-900 font-mono font-medium focus:ring-2 focus:ring-[#1a237e] outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase">
              Alias (6 a 20 caracteres)
            </label>
            <input
              type="text"
              maxLength={20}
              value={acctAlias}
              onChange={(e) => {
                setAcctAlias(e.target.value);
                if (bankErrors.account) {
                  setBankErrors((prev) => ({ ...prev, account: undefined }));
                }
              }}
              placeholder="Ej: mi.tienda.mp"
              className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none"
            />
          </div>
        </div>

        {bankErrors.account && (
          <p className="text-xs font-bold text-[#d50000]">{bankErrors.account}</p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase">
              Titular de la cuenta *
            </label>
            <input
              type="text"
              value={acctHolderName}
              onChange={(e) => {
                setAcctHolderName(e.target.value);
                if (bankErrors.holderName) {
                  setBankErrors((prev) => ({ ...prev, holderName: undefined }));
                }
              }}
              placeholder="Ej: Juan Pérez"
              className={`w-full bg-white border rounded-xl p-3 text-sm text-gray-900 font-medium outline-none ${
                bankErrors.holderName
                  ? 'border-[#d50000]'
                  : 'border-gray-200 focus:ring-2 focus:ring-[#1a237e]'
              }`}
            />
            {bankErrors.holderName && (
              <p className="text-xs font-bold text-[#d50000]">{bankErrors.holderName}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase">
              CUIT / DNI del titular (Opcional)
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={11}
              value={acctCuitOrDni}
              onChange={(e) => setAcctCuitOrDni(e.target.value.replace(/\D/g, ''))}
              placeholder="Ej: 20345678901"
              className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={acctIsDefault}
            onChange={(e) => setAcctIsDefault(e.target.checked)}
            className="h-4 w-4 rounded text-[#1a237e]"
          />
          Marcar como cuenta principal por defecto
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={savingAccount}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-black shadow-sm disabled:opacity-50 transition-colors"
          >
            {savingAccount ? 'Guardando cuenta...' : 'Guardar en mi billetera'}
          </button>
        </div>
      </form>
    </section>
  );
}