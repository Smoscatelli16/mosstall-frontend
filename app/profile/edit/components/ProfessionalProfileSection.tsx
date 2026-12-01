// app/profile/edit/components/ProfessionalProfileSection.tsx
"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { API_BASE, authFetch, getStoredUser } from '../../../../lib/authSession';
import { useToast } from '../../../../components/ui/ToastProvider';

export interface ProfessionalProfileFormData {
  profession: string;
  biography: string;
  experienceYears: string;
  education: string;
  portfolioImages: string[];
  certifications: string[];
}

interface ProfessionalProfileSectionProps {
  userId: string | null;
  initialProfile: ProfessionalProfileFormData;
}

export default function ProfessionalProfileSection({
  userId,
  initialProfile,
}: ProfessionalProfileSectionProps) {
  const router = useRouter();
  const { toast, confirm } = useToast();

  const [saving, setSaving] = useState(false);
  const [profession, setProfession] = useState(initialProfile.profession);
  const [biography, setBiography] = useState(initialProfile.biography);
  const [experienceYears, setExperienceYears] = useState(initialProfile.experienceYears);
  const [education, setEducation] = useState(initialProfile.education);
  const [portfolioImages, setPortfolioImages] = useState<string[]>(initialProfile.portfolioImages);
  const [certifications, setCertifications] = useState<string[]>(initialProfile.certifications);

  const handleUpload = (
    stateSetter: React.Dispatch<React.SetStateAction<string[]>>,
    folderName: string
  ) => {
    // @ts-ignore
    if (!window.cloudinary) {
      toast.warning(
        'El cargador de imágenes aún está inicializando. Intentá de nuevo en un segundo.'
      );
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
        description: `Los siguientes campos están vacíos:\n• ${missingFields.join(
          '\n• '
        )}\n\nUn perfil completo genera mayor confianza en los compradores. ¿Querés guardar de todas formas?`,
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

  return (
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
  );
}