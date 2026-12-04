// app/profile/[id]/page.tsx
import { cache } from 'react';
import { Metadata } from 'next';
import UserAvatar from '../../../components/UserAvatar';
import ClientGallery from './ClientGallery';
import StoreProfileSection, { PublicStoreSummary } from './StoreProfileSection';

type Review = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewer: { name: string | null; avatarUrl?: string | null };
  transaction?: {
    product?: {
      storeId?: string;
      store?: { name: string | null } | null;
    } | null;
  } | null;
};

type UserProfile = {
  id: string;
  name: string | null;
  avatarUrl?: string | null;
  createdAt: string;
  professionalProfile: {
    profession: string | null;
    biography: string | null;
    experienceYears: number | null;
    education: string | null;
    portfolioImages: string[];
    certifications: string[];
  } | null;
  reviewsReceived: Review[];
  stores: PublicStoreSummary[];
};

const resolveServerApiBase = (): string => {
  const raw = (
    process.env.NEXT_PUBLIC_API_URL || 'https://mosstall-desa-production.up.railway.app/api'
  )
    .trim()
    .replace(/\/$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
};

const sanitizeImageUrl = (raw?: string | null): string | null => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^https?:\/\/.+/i.test(trimmed) || /^\/[^/]/.test(trimmed)) {
    return trimmed;
  }
  return null;
};

const API_BASE_SERVER = resolveServerApiBase();

const getProfileData = cache(async (userId: string): Promise<UserProfile | null> => {
  const cleanId = String(userId || '').trim();
  if (!cleanId || cleanId === 'undefined' || cleanId === 'null') return null;

  try {
    const url = `${API_BASE_SERVER}/user/${encodeURIComponent(cleanId)}/public-profile`;
    const res = await fetch(url, { cache: 'no-store' });

    if (!res.ok) {
      return null;
    }

    return await res.json();
  } catch (error) {
    console.error('[Next.js Server] Falla al cargar perfil público:', error);
    return null;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const resolvedParams = await params;
  const user = await getProfileData(resolvedParams.id);

  if (!user) {
    return { title: 'Usuario no encontrado | Mission Vende' };
  }

  const title = `Perfil y Tiendas de ${user.name || 'Usuario'} | Mission Vende`;
  const description = user.professionalProfile?.biography
    ? user.professionalProfile.biography.substring(0, 160)
    : `Explorá las tiendas, productos y servicios ofrecidos por ${user.name || 'Usuario'} en Mission Vende.`;

  const candidateOg =
    sanitizeImageUrl(user.professionalProfile?.portfolioImages?.[0]) ||
    sanitizeImageUrl(user.stores?.[0]?.products?.[0]?.images?.[0]) ||
    sanitizeImageUrl(user.avatarUrl) ||
    'https://mosstall-desa-production.up.railway.app/default-og.png';

  const profileUrl = `https://mosstall-frontend.vercel.app/profile/${encodeURIComponent(resolvedParams.id)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: profileUrl,
      siteName: 'Mission Vende',
      images: [
        {
          url: candidateOg,
          width: 1200,
          height: 630,
          alt: `Perfil comercial de ${user.name}`,
        },
      ],
      locale: 'es_AR',
      type: 'profile',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [candidateOg],
    },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const user = await getProfileData(resolvedParams.id);

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans px-4">
        <div className="border-dashed border-2 border-[#d50000]/30 bg-[#d50000]/5 p-8 rounded-3xl m-8 text-center max-w-md shadow-sm">
          <span className="text-5xl block mb-4">🕵️‍♂️</span>
          <h2 className="text-[#d50000] font-black text-xl mb-2">Perfil Inaccesible</h2>
          <p className="text-gray-600 text-sm font-medium">
            El perfil de este usuario no existe, fue eliminado, o el servidor no pudo conectarse.
          </p>
        </div>
      </div>
    );
  }

  const profile = user.professionalProfile;
  const averageRating =
    user.reviewsReceived.length > 0
      ? (
          user.reviewsReceived.reduce((acc, r) => acc + r.rating, 0) / user.reviewsReceived.length
        ).toFixed(1)
      : 'N/A';

  const stores = Array.isArray(user.stores) ? user.stores : [];
  const safeCertifications = (profile?.certifications || [])
    .map((u) => sanitizeImageUrl(u))
    .filter((u): u is string => Boolean(u));
  const safePortfolio = (profile?.portfolioImages || [])
    .map((u) => sanitizeImageUrl(u))
    .filter((u): u is string => Boolean(u));

  return (
    <main className="min-h-screen bg-slate-50 text-gray-900 pb-20 font-sans">
      {/* CABECERA DE PERFIL PÚBLICO */}
      <div className="bg-white border-b border-gray-100 pb-10 pt-14 px-4 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full bg-[#1a237e]/5 transform -skew-y-2 origin-top-left -z-10" />

        <div className="container mx-auto max-w-6xl flex flex-col md:flex-row items-center md:items-start gap-8 relative z-10">
          <UserAvatar
            avatarUrl={user.avatarUrl}
            name={user.name}
            size="xl"
            shape="rounded"
            className="border-4 border-white shadow-lg"
          />

          <div className="text-center md:text-left grow pt-2">
            <h1 className="text-3xl sm:text-4xl font-black text-gray-900 tracking-tight">
              {user.name}
            </h1>
            <p className="text-[#1a237e] font-bold text-lg mt-1">
              {profile?.profession || 'Vendedor en Mission Vende'}
            </p>

            <div className="flex flex-wrap justify-center md:justify-start gap-2.5 mt-4 text-xs sm:text-sm">
              <span className="flex items-center gap-1 text-gray-600 font-bold bg-gray-100 px-3 py-1.5 rounded-xl">
                📅 Miembro desde {new Date(user.createdAt).getFullYear()}
              </span>

              <span className="flex items-center gap-1 text-[#1a237e] font-black bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-xl">
                🏪 {stores.length} {stores.length === 1 ? 'tienda' : 'tiendas'}
              </span>

              {user.reviewsReceived.length > 0 && (
                <span className="flex items-center gap-1 text-amber-800 font-black bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
                  ⭐ {averageRating} ({user.reviewsReceived.length} reseñas)
                </span>
              )}

              {profile?.experienceYears && (
                <span className="flex items-center gap-1 text-emerald-800 font-black bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                  🎓 {profile.experienceYears} años exp.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto max-w-6xl px-4 mt-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {profile?.biography && (
            <section className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
              <h2 className="text-xl font-black text-gray-900 mb-3 border-b border-gray-100 pb-3">
                Sobre mí
              </h2>
              <p className="text-gray-600 leading-relaxed whitespace-pre-wrap font-medium text-sm md:text-base">
                {profile.biography}
              </p>
            </section>
          )}

          {profile?.education && (
            <section className="bg-white rounded-3xl p-6 md:p-8 border border-gray-100 shadow-sm">
              <h2 className="text-xl font-black text-gray-900 mb-3 flex items-center gap-2">
                🎓 Formación Académica
              </h2>
              <p className="text-gray-600 font-medium text-sm md:text-base">{profile.education}</p>
            </section>
          )}

          {safeCertifications.length > 0 && (
            <section>
              <h2 className="text-xl font-black text-[#1a237e] mb-4 flex items-center gap-2">
                📜 Credenciales Verificadas
              </h2>
              <ClientGallery images={safeCertifications} type="certifications" />
            </section>
          )}

          {safePortfolio.length > 0 && (
            <section className="pt-2">
              <h2 className="text-xl font-black text-gray-900 mb-4 flex items-center gap-2">
                📸 Portafolio de Trabajos
              </h2>
              <ClientGallery images={safePortfolio} type="portfolio" />
            </section>
          )}

          {/* Tiendas del Usuario con Métricas Individuales y Catálogo Agrupado */}
          <section className="pt-2">
            <div className="flex items-center justify-between gap-2 mb-6 border-b border-gray-200 pb-3">
              <h2 className="text-2xl font-black text-gray-900">🏪 Tiendas y Catálogos</h2>
              <span className="text-xs font-bold text-slate-500">
                {stores.length} {stores.length === 1 ? 'espacio comercial' : 'espacios comerciales'}
              </span>
            </div>

            {stores.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-gray-200 border-dashed">
                <p className="text-5xl mb-4">🏜️</p>
                <p className="text-gray-500 font-bold">
                  Este usuario aún no abrió ninguna tienda en Mission Vende.
                </p>
              </div>
            ) : (
              <div className="space-y-10 w-full">
                {stores.map((store) => (
                  <StoreProfileSection key={store.id} store={store} />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Columna Lateral de Reputación */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-gray-100 sticky top-24 shadow-sm">
            <h2 className="text-lg font-black text-gray-900 mb-5 flex items-center gap-2">
              ⭐ Reputación General
            </h2>

            {user.reviewsReceived.length === 0 ? (
              <div className="text-center py-10 text-gray-400 bg-slate-50 rounded-2xl border border-dashed border-gray-200">
                <p className="text-4xl mb-3">💤</p>
                <p className="font-medium text-sm">Sin calificaciones aún.</p>
              </div>
            ) : (
              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
                {user.reviewsReceived.map((review) => {
                  const storeTag = review.transaction?.product?.store?.name;
                  return (
                    <div
                      key={review.id}
                      className="bg-slate-50 p-4 rounded-2xl border border-gray-100"
                    >
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="font-black text-gray-900 text-sm truncate">
                          {review.reviewer.name || 'Anónimo'}
                        </span>
                        <div className="flex text-amber-500 text-xs tracking-tighter shrink-0">
                          {'★'.repeat(review.rating)}
                          <span className="text-gray-300">{'★'.repeat(5 - review.rating)}</span>
                        </div>
                      </div>
                      {storeTag && (
                        <span className="inline-block mb-2 text-[10px] font-bold text-[#1a237e] bg-indigo-50 px-2 py-0.5 rounded-md">
                          🏪 {storeTag}
                        </span>
                      )}
                      {review.comment && (
                        <p className="text-gray-600 text-[13px] italic mb-2 font-medium">
                          &quot;{review.comment}&quot;
                        </p>
                      )}
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                        {new Date(review.createdAt).toLocaleDateString('es-AR')}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}