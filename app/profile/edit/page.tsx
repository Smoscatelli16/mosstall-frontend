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
import { ManualCropRegion, uploadImageAsset } from '../../../lib/imageUpload';
import { useToast } from '../../../components/ui/ToastProvider';
import AvatarCropModal from '../../../components/AvatarCropModal';
import ProfessionalProfileSection, {
  ProfessionalProfileFormData,
} from './components/ProfessionalProfileSection';
import BankAccountsSection, { BankAccountItem } from './components/BankAccountsSection';

export default function EditProfilePage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  // Foto de perfil + encuadre manual (Tasks 61B.2 y 62B.3)
  const [userName, setUserName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [initialProfile, setInitialProfile] = useState<ProfessionalProfileFormData>({
    profession: '',
    biography: '',
    experienceYears: '',
    education: '',
    portfolioImages: [],
    certifications: [],
  });
  const [initialBankAccounts, setInitialBankAccounts] = useState<BankAccountItem[]>([]);
  const [defaultCuitOrDni, setDefaultCuitOrDni] = useState('');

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
          if (me.dni) setDefaultCuitOrDni(me.dni);
        }

        if (profileRes.ok) {
          const data = await profileRes.json();
          if (data) {
            setInitialProfile({
              profession: data.profession || '',
              biography: data.biography || '',
              experienceYears: data.experienceYears ? String(data.experienceYears) : '',
              education: data.education || '',
              portfolioImages: data.portfolioImages || [],
              certifications: data.certifications || [],
            });
          }
        }

        if (accountsRes.ok) {
          const list = await accountsRes.json();
          setInitialBankAccounts(Array.isArray(list) ? list : []);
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

  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.warning('Formato no soportado. Usá una imagen JPG, PNG o WebP.');
      return;
    }

    setPendingAvatarFile(file);
  };

  const handleConfirmAvatarCrop = async (file: File, cropRegion: ManualCropRegion) => {
    setUploadingAvatar(true);
    try {
      const uploadedUrl = await uploadImageAsset(file, 'user-avatars', cropRegion);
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
      setPendingAvatarFile(null);
      toast.success('Foto de perfil actualizada correctamente.');
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo subir la imagen.');
    } finally {
      setUploadingAvatar(false);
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

      <AvatarCropModal
        file={pendingAvatarFile}
        isUploading={uploadingAvatar}
        onCancel={() => !uploadingAvatar && setPendingAvatarFile(null)}
        onConfirm={handleConfirmAvatarCrop}
      />

      <div className="max-w-4xl mx-auto bg-white rounded-3xl border border-gray-100 p-6 md:p-12 shadow-sm space-y-12">
        {/* SECCIÓN 0: FOTO DE PERFIL */}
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
              Subí una foto (JPG, PNG o WebP). Podrás encuadrar tu rostro y ajustar el zoom antes de
              guardarla.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1a237e] hover:bg-[#121858] text-white text-xs font-bold cursor-pointer transition-colors">
                {uploadingAvatar ? 'Subiendo...' : '📷 Cambiar foto de perfil'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileSelect}
                  disabled={uploadingAvatar}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>

        {/* SECCIÓN A: PERFIL PROFESIONAL (PÚBLICO) */}
        <ProfessionalProfileSection userId={userId} initialProfile={initialProfile} />

        {/* SECCIÓN B: BILLETERA DE CUENTAS DE COBRO GUARDADAS */}
        <BankAccountsSection
          initialAccounts={initialBankAccounts}
          defaultHolderName={userName}
          defaultCuitOrDni={defaultCuitOrDni}
        />
      </div>
    </div>
  );
}