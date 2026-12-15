// app/se-busca/components/NeedCreateForm.tsx
"use client";

import Link from 'next/link';
import { formatCurrencyInput } from '../../../lib/currency';

const INSPIRATION_CHIPS: Array<{
  label: string;
  categoryTag: string;
  titlePlaceholder: string;
  descriptionTemplate: string;
}> = [
  {
    label: 'Repuesto o accesorio automotor',
    categoryTag: 'Vehículos',
    titlePlaceholder: 'Busco repuesto / accesorio automotor: ',
    descriptionTemplate:
      'Necesito cotización con disponibilidad inmediata en Misiones. Indicar estado (nuevo o usado) y compatibilidad.',
  },
  {
    label: 'Celular en buen estado',
    categoryTag: 'Tecnología',
    titlePlaceholder: 'Busco celular: ',
    descriptionTemplate:
      'Busco equipo libre, sin detalles de pantalla ni batería, con caja o cargador original. Pago al retirar o por fideicomiso.',
  },
  {
    label: 'Electricista o técnico matriculado',
    categoryTag: 'Servicios',
    titlePlaceholder: 'Necesito técnico / electricista para ',
    descriptionTemplate:
      'Trabajo a domicilio en Posadas / zona cercana. Indicar disponibilidad horaria y presupuesto estimado.',
  },
  {
    label: 'Mueble o electrodoméstico',
    categoryTag: 'Hogar y Electro',
    titlePlaceholder: 'Busco mueble / electrodoméstico: ',
    descriptionTemplate:
      'En buen estado de funcionamiento, con posibilidad de retiro local o envío por flete.',
  },
];

interface NeedCreateFormProps {
  title: string;
  description: string;
  budgetInput: string;
  selectedChip: string | null;
  isSubmitting: boolean;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onBudgetChange: (value: string) => void;
  onSelectChip: (label: string, titlePlaceholder: string, descriptionTemplate: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export default function NeedCreateForm({
  title,
  description,
  budgetInput,
  selectedChip,
  isSubmitting,
  onTitleChange,
  onDescriptionChange,
  onBudgetChange,
  onSelectChip,
  onSubmit,
}: NeedCreateFormProps) {
  return (
    <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-[#1a237e] via-[#1e3a8a] to-purple-900 p-6 md:p-8 text-white">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest bg-white/15 border border-white/20 px-3 py-1 rounded-full">
            🔄 Mercado Inverso · Misiones
          </span>
          <Link
            href="/"
            className="text-xs font-bold text-white/80 hover:text-white transition-colors"
          >
            ← Volver al catálogo
          </Link>
        </div>

        <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight">
          ¿No encontrás lo que buscás? Pedilo acá.
        </h1>
        <p className="text-sm sm:text-base text-blue-100 font-medium mt-1.5 max-w-2xl">
          Publicá tu necesidad gratis y dejá que comercios, técnicos y vendedores de Misiones te
          envíen su propuesta directa.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-5 border-t border-white/15 text-xs">
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10">
            <span className="font-black text-amber-300 block mb-0.5">1. Contás qué buscás</span>
            <span className="text-blue-100">
              Describí el producto, repuesto o servicio y tu presupuesto estimado.
            </span>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10">
            <span className="font-black text-amber-300 block mb-0.5">2. Vendedores responden</span>
            <span className="text-blue-100">
              Los comercios locales con stock te contactan directo por chat.
            </span>
          </div>
          <div className="bg-white/10 rounded-2xl p-3.5 border border-white/10">
            <span className="font-black text-amber-300 block mb-0.5">3. Elegís la mejor oferta</span>
            <span className="text-blue-100">
              Comparás precio, entrega y cerrás con respaldo en Mission Vende.
            </span>
          </div>
        </div>
      </div>

      <div className="p-6 md:p-8 space-y-5">
        <div>
          <p className="text-xs font-black uppercase tracking-wider text-slate-500 mb-2.5">
            Ejemplos rápidos en 1 clic:
          </p>
          <div className="flex flex-wrap gap-2">
            {INSPIRATION_CHIPS.map((chip) => {
              const active = selectedChip === chip.label;
              return (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() =>
                    onSelectChip(chip.label, chip.titlePlaceholder, chip.descriptionTemplate)
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    active
                      ? 'bg-[#1a237e] text-white border-[#1a237e] shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#1a237e]/40 hover:bg-indigo-50/50'
                  }`}
                >
                  ✨ {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
              ¿Qué estás buscando? *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="Ej: Óptica delantera Toyota Hilux 2018 o Electricista en Posadas"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 focus:border-[#1a237e] focus:bg-white outline-none transition-colors"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
              Presupuesto estimado (ARS)
            </label>
            <div className="flex items-stretch">
              <span className="inline-flex items-center px-3.5 rounded-l-xl border border-r-0 border-slate-200 bg-slate-100 text-[#1a237e] font-black text-sm">
                $
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={budgetInput}
                onChange={(e) => onBudgetChange(formatCurrencyInput(e.target.value))}
                placeholder="Opcional (ej. 150.000)"
                className="w-full rounded-r-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-black text-slate-900 focus:border-[#1a237e] focus:bg-white outline-none transition-colors"
              />
            </div>
          </div>

          <div className="md:col-span-9">
            <label className="block text-xs font-black uppercase tracking-wider text-slate-600 mb-1.5">
              Detalles de tu búsqueda *
            </label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Contá modelo, estado deseado, zona de entrega o urgencia para recibir mejores ofertas..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900 focus:border-[#1a237e] focus:bg-white outline-none transition-colors resize-none"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-[#d50000] hover:bg-red-700 disabled:opacity-50 text-white font-black py-3.5 px-5 rounded-xl text-sm shadow-md transition-all active:scale-[0.98]"
            >
              {isSubmitting ? 'Publicando...' : 'Publicar Pedido'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}