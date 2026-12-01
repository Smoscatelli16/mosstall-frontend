// app/profile/edit/page.tsx
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import {
  API_BASE,
  authFetch,
  getAccessToken,
  getStoredUser,
  saveSession,
} from '../../../lib/authSession';
import { uploadImageAsset } from '../../../lib/imageUpload';
import { useToast } from '../../../components/ui/ToastProvider';

interface BankAccount {
  id: string;
  label: string;
  bankOrWallet: string | null;
  cbuOrCvu: string | null;
  alias: string | null;
  holderName: string;
  cuitOrDni: string | null;
  isDefault: boolean;
}

export default function EditProfilePage() {
  const router = useRouter();
  const { toast, confirm } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  // Foto de perfil (Task 61B.2)
  const [userName, setUserName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Perfil Profesional
  const [profession, setProfession] = useState('');
  const [biography, setBiography] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [education, setEducation] = useState('');
  const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
  const [certifications, setCertifications] = useState<string[]>([]);

  // Billetera de Cuentas de Cobro Guardadas (Task 61B.3)
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [savingAccount, setSavingAccount] = useState(false);
  const [deletingAccountId, setDeletingAccountId] = useState<string | null>(null);

  const [acctLabel, setAcctLabel] = useState('');
  const [acctBankOrWallet, setAcctBankOrWallet] = useState('');
  const [acctCbuOrCvu, setAcctCbuOrCvu] = useState('');
  const [acctAlias, setAcctAlias] = useState('');
  const [acctHolderName, setAcctHolderName] = useState('');
  const [acctCuitOrDni, setAcctCuitOrDni] = useState('');
  const [acctIsDefault, setAcctIsDefault] = useState(false);

  const [bankErrors, setBankErrors] = useState<{
    label?: string;
    holderName?: string;
    account?: string;
  }>({});

  useEffect(() => {
    const fetchAll = async () => {
      const token = getAccessToken();
      if (!token) {
        router.push('/login');
        return;
      }

      const stored = getStoredUser();
      if (stored?.id) setUserId(stored.id);

      try {
        const [meRes, profileRes, accountsRes] = await Promise.all([
          authFetch(`${API_BASE}/user/me`),
          authFetch(`${API_BASE}/user/profile`),
          authFetch(`${API_BASE}/user/bank-accounts`),
        ]);

        if (meRes.ok) {
          const me = await meRes.json();
          if (me.id) setUserId(me.id);
          setUserName(me.name || '');
          setAvatarUrl(me.avatarUrl || null);
          setAcctHolderName(me.name || '');
          if (me.dni) setAcctCuitOrDni(me.dni);
        }

        if (profileRes.ok) {
          const data = await profileRes.json();
          if (data) {
            setProfession(data.profession || '');
            setBiography(data.biography || '');
            setExperienceYears(data.experienceYears ? String(data.experienceYears) : '');
            setEducation(data.education || '');
            setPortfolioImages(data.portfolioImages || []);
            setCertifications(data.certifications || []);
          }
        }

        if (accountsRes.ok) {
          const list = await accountsRes.json();
          setBankAccounts(Array.isArray(list) ? list : []);
        }
      } catch (error) {
        console.error('Error cargando datos del perfil:', error);
        toast.error('No pudimos cargar todos los datos de tu perfil.');
      } finally {
        setLoading(false);
      }
    };

    void fetchAll();
  }, [router, toast]);

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    try {
      const uploadedUrl = await uploadImageAsset(file, 'user-avatars');
      const res = await authFetch(`${API_BASE}/user/avatar`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: uploadedUrl }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar tu foto.');

      setAvatarUrl(uploadedUrl);
      if (data.user) {
        saveSession({ user: data.user });
      }
      toast.success('Foto de perfil actualizada correctamente.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo subir la imagen.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleUpload = (
    stateSetter: React.Dispatch<React.SetStateAction<string[]>>,
    folderName: string
  ) => {
    // @ts-ignore
    if (!window.cloudinary) {
      toast.warning('El cargador de imágenes aún está inicializando. Intentá de nuevo en un segundo.');
      return;
    }

    // @ts-ignore
    const widget = window.cloudinary.createUploadWidget(
      {
        cloudName: 'dpydplv3x',
        uploadPreset: 'mosstall_uploads',
        sources: ['local', 'url', 'camera'],
        multiple: true,
        folder: folderName,
      },
      (error: any, result: any) => {
        if (!error && result && result.event === 'success') {
          const newUrl = result.info.secure_url;
          stateSetter((prev) => [...prev, newUrl]);
          toast.success('Imagen agregada.');
        }
      }
    );
    widget.open();
  };

  const removeImage = (
    indexToRemove: number,
    stateSetter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    stateSetter((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const missingFields: string[] = [];
    if (!profession.trim()) missingFields.push('Profesión / Título');
    if (!biography.trim()) missingFields.push('Biografía');
    if (!experienceYears) missingFields.push('Años de experiencia');
    if (portfolioImages.length === 0) missingFields.push('Fotos de portafolio');

    if (missingFields.length > 0) {
      const proceed = await confirm({
        title: 'Tu perfil tiene campos sin completar',
        description: `Los siguientes campos están vacíos:\n• ${missingFields.join('\n• ')}\n\nUn perfil completo genera mayor confianza en los compradores. ¿Querés guardar de todas formas?`,
        confirmLabel: 'Guardar igual',
        cancelLabel: 'Completar campos',
        variant: 'primary',
      });
      if (!proceed) return;
    }

    setSaving(true);
    try {
      const res = await authFetch(`${API_BASE}/user/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profession,
          biography,
          experienceYears,
          education,
          portfolioImages,
          certifications,
        }),
      });

      if (res.ok) {
        toast.success('Perfil actualizado correctamente');
        const targetId = userId || getStoredUser()?.id;
        router.replace(targetId ? `/profile/${targetId}` : '/dashboard');
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || 'No se pudo guardar el perfil.');
        setSaving(false);
      }
    } catch {
      toast.error('Error de conexión al guardar tu perfil.');
      setSaving(false);
    }
  };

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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-[#1a237e] font-bold text-xl animate-pulse">
        Cargando tu perfil...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-gray-900 p-4 md:p-8 font-sans">
      <Script src="https://upload-widget.cloudinary.com/global/all.js" />

      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-gray-100 p-6 md:p-12 shadow-sm space-y-12">
        {/* SECCIÓN 0: FOTO DE PERFIL (TASK 61B.2) */}
        <section className="flex flex-col sm:flex-row items-center gap-6 pb-8 border-b border-gray-100">
          <div className="h-24 w-24 rounded-full bg-[#1a237e] text-white overflow-hidden border-2 border-slate-200 flex items-center justify-center shrink-0">
            {avatarUrl ? (
              <img src={avatarUrl} alt={userName || 'Avatar'} className="h-full w-full object-cover" />
            ) : (
              <span className="text-2xl font-black">
                {(userName || 'MV').slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div className="text-center sm:text-left flex-1">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">
              {userName || 'Tu Perfil en Mission Vende'}
            </h1>
            <p className="text-sm text-gray-500 font-medium mt-1">
              Subí una foto cuadrada (JPG, PNG o WebP). Se comprime automáticamente antes de guardarse.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-bold cursor-pointer transition-colors">
                {uploadingAvatar ? 'Subiendo...' : '📷 Cambiar foto de perfil'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileChange}
                  disabled={uploadingAvatar}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>

        {/* SECCIÓN A: PERFIL PROFESIONAL (PÚBLICO) */}
        <section>
          <h2 className="text-2xl font-black mb-2 text-gray-900 tracking-tight">
            Editar Perfil Profesional
          </h2>
          <p className="text-gray-500 mb-8 font-medium text-sm">
            Completá tu información. Lo que dejes vacío no se mostrará públicamente.
          </p>

          <form onSubmit={handleProfileSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">
                  Profesión / Título
                </label>
                <input
                  type="text"
                  value={profession}
                  onChange={(e) => setProfession(e.target.value)}
                  placeholder="Ej: Electricista Matriculado"
                  className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">
                  Años de Experiencia
                </label>
                <input
                  type="number"
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  placeholder="Ej: 5"
                  className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">
                Biografía (Sobre mí)
              </label>
              <textarea
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
                placeholder="Contale a tus clientes sobre tu experiencia..."
                className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none h-32 resize-none transition-all"
              />
            </div>

            <div className="pt-8 mt-8 border-t border-gray-100">
              <h3 className="text-xl font-black text-gray-900 mb-6">Formación y Credenciales</h3>
              <div className="mb-6">
                <label className="block text-xs font-bold text-gray-500 mb-2 uppercase tracking-wider">
                  Institución / Título (Texto)
                </label>
                <input
                  type="text"
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  placeholder="Ej: Técnico en Refrigeración - UTN"
                  className="w-full bg-slate-50 border border-gray-200 rounded-xl p-4 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
                />
              </div>

              <label className="block text-xs font-bold text-[#1a237e] mb-3 uppercase tracking-wider">
                📜 Fotos de Títulos / Matrículas / Certificados
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                {certifications.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative group aspect-video bg-gray-100 rounded-xl overflow-hidden border border-gray-200 shadow-sm"
                  >
                    <img src={img} alt="Certificado" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(idx, setCertifications)}
                      className="absolute top-2 right-2 bg-[#d50000] text-white rounded-full w-7 h-7 flex items-center justify-center text-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity font-bold shadow-md"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => handleUpload(setCertifications, 'mosstall_certifications')}
                  className="flex flex-col items-center justify-center aspect-video bg-slate-50 border-2 border-dashed border-gray-300 rounded-xl hover:border-[#1a237e] hover:bg-[#1a237e]/5 transition-colors text-gray-500 cursor-pointer"
                >
                  <span className="text-2xl mb-1">🎓</span>
                  <span className="text-xs font-bold text-center px-2">Subir Título</span>
                </button>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100">
              <h3 className="text-xl font-black text-gray-900 mb-4">Portafolio de Trabajos</h3>
              <label className="block text-xs font-bold text-gray-500 mb-3 uppercase tracking-wider">
                Fotos de trabajos realizados (Antes/Después)
              </label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                {portfolioImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="relative group aspect-square bg-gray-100 rounded-xl overflow-hidden border border-gray-200 shadow-sm"
                  >
                    <img src={img} alt="Trabajo" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(idx, setPortfolioImages)}
                      className="absolute top-2 right-2 bg-[#d50000] text-white rounded-full w-7 h-7 flex items-center justify-center text-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity font-bold shadow-md"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => handleUpload(setPortfolioImages, 'mosstall_portfolio')}
                  className="flex flex-col items-center justify-center aspect-square bg-slate-50 border-2 border-dashed border-gray-300 rounded-xl hover:border-green-600 hover:bg-green-50 transition-colors text-gray-500 cursor-pointer"
                >
                  <span className="text-3xl mb-1">📷</span>
                  <span className="text-xs font-bold">Subir Foto</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8">
              <button
                type="button"
                onClick={() => (userId ? router.push(`/profile/${userId}`) : router.push('/'))}
                className="px-6 py-3.5 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-8 py-3.5 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white font-black shadow-md disabled:opacity-50 transition-transform hover:-translate-y-0.5"
              >
                {saving ? 'Guardando...' : 'Guardar Perfil Público'}
              </button>
            </div>
          </form>
        </section>

        {/* SECCIÓN B: BILLETERA DE CUENTAS DE COBRO GUARDADAS (TASK 61B.3) */}
        <section className="pt-10 border-t-2 border-gray-100 space-y-6">
          <div>
            <h2 className="text-2xl font-black text-[#1a237e]">
              Billetera de Cuentas de Cobro (CBU / CVU / Alias)
            </h2>
            <p className="text-gray-500 text-sm mt-1 font-medium">
              Guardá tus cuentas una vez para elegirlas en un clic al crear o editar tus tiendas.
              Esta información es privada y nunca se muestra públicamente en el catálogo.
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
                      <p className="text-xs font-semibold text-indigo-800 mt-0.5">
                        Alias: {acc.alias}
                      </p>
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
      </div>
    </div>
  );
}