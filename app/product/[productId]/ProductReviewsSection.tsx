// app/product/[productId]/ProductReviewsSection.tsx
import { RefObject } from 'react';
import { SellerReview } from './types';

interface ProductReviewsSectionProps {
  sectionRef: RefObject<HTMLDivElement | null>;
  visibleStoreName: string;
  ratingAverage: number;
  totalReviews: number;
  sellerReviews: SellerReview[];
}

export default function ProductReviewsSection({
  sectionRef,
  visibleStoreName,
  ratingAverage,
  totalReviews,
  sellerReviews,
}: ProductReviewsSectionProps) {
  return (
    <div
      ref={sectionRef}
      id="opiniones-tienda"
      className="mt-8 bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-black text-slate-900">
            Opiniones sobre {visibleStoreName}
          </h2>
          <p className="text-xs text-slate-500 font-medium">
            Calificaciones verificadas de compradores en Mission Vende
          </p>
        </div>
        {totalReviews > 0 && (
          <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200/80">
            <span className="text-xl font-black text-slate-900">{ratingAverage.toFixed(1)}</span>
            <span className="text-amber-500 text-sm">
              {'★'.repeat(Math.round(ratingAverage))}
            </span>
            <span className="text-xs text-slate-500 font-bold">
              ({totalReviews} {totalReviews === 1 ? 'opinión' : 'opiniones'})
            </span>
          </div>
        )}
      </div>

      {sellerReviews.length === 0 ? (
        <p className="text-sm text-slate-500 font-medium py-4 text-center">
          Este comercio aún no recibió reseñas escritas.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sellerReviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-900">
                  {rev.reviewer?.name || 'Comprador verificado'}
                </span>
                <span className="text-amber-500 text-xs font-bold">
                  {'★'.repeat(rev.rating)}
                </span>
              </div>
              {rev.comment && (
                <p className="text-xs text-slate-600 leading-relaxed">&quot;{rev.comment}&quot;</p>
              )}
              <p className="text-[10px] text-slate-400 font-semibold">
                {new Date(rev.createdAt).toLocaleDateString('es-AR')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}