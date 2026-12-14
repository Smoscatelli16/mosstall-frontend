// src/app/fideicomiso/page.tsx
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Reglamento de Fideicomiso y Compra Protegida | Mission Vende',
  description:
    'Funcionamiento del sistema de custodia de fondos, plazos de liberación y mediación de disputas.',
};

export default function FideicomisoPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4">
      <article className="container mx-auto max-w-3xl bg-white rounded-3xl border border-slate-200 p-6 md:p-10 shadow-sm space-y-6">
        <header className="border-b border-slate-100 pb-5">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full">
            Compra Protegida • Custodia Fiduciaria
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 mt-3">
            Reglamento de Custodia de Fondos y Mediación
          </h1>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            Cómo protegemos cada transacción desde el pago hasta la entrega efectiva
          </p>
        </header>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">1. Retención Preventiva de Fondos</h2>
          <p>
            Cuando un comprador abona una orden protegida mediante los medios habilitados en
            Mission Vende, el importe permanece resguardado en estado <strong>PAID_HELD</strong>{' '}
            hasta que el comprador confirma la recepción conforme o vence el plazo operativo de
            custodia sin objeciones.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">2. Plazos de Liberación y Disputas</h2>
          <p>
            Una vez confirmada la recepción por el comprador o cumplidas las 72 horas posteriores a
            la entrega verificada sin apertura de reclamo, los fondos netos se liberan a la cuenta
            bancaria o billetera declarada por el comercio. Ante cualquier inconveniente, el
            comprador puede congelar la operación abriendo una disputa para intervención del equipo
            de mediación.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">
            3. Comisiones e Impuestos Aplicables
          </h2>
          <p>
            La plataforma aplica una comisión comercial del 5% sobre el valor del bien o servicio,
            más el impuesto correspondiente sobre el cargo de servicio y, cuando corresponda, el
            costo logístico cotizado antes de confirmar el pago. Todo el desglose se exhibe de
            forma transparente previo a la confirmación.
          </p>
        </section>

        <footer className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold text-[#1a237e]">
          <Link href="/terminos" className="hover:underline">
            Ver Términos y Condiciones →
          </Link>
          <Link href="/privacidad" className="hover:underline">
            Ver Política de Privacidad →
          </Link>
        </footer>
      </article>
    </main>
  );
}