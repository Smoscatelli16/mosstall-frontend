// src/app/terminos/page.tsx
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Términos y Condiciones | Mission Vende',
  description: 'Términos y condiciones generales de uso de la plataforma Mission Vende.',
};

export default function TerminosPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4">
      <article className="container mx-auto max-w-3xl bg-white rounded-3xl border border-slate-200 p-6 md:p-10 shadow-sm space-y-6">
        <header className="border-b border-slate-100 pb-5">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#1a237e] bg-indigo-50 px-3 py-1 rounded-full">
            Versión vigente 1.0 • República Argentina
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 mt-3">
            Términos y Condiciones Generales de Uso
          </h1>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            Aplicable a compradores, comercios, prestadores de servicios y creadores digitales
          </p>
        </header>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">1. Objeto y Naturaleza del Servicio</h2>
          <p>
            Mission Vende es una plataforma tecnológica de intermediación comercial operada desde la
            Provincia de Misiones, República Argentina, que conecta compradores y vendedores locales
            mediante un esquema de resguardo de fondos hasta la confirmación de entrega.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">
            2. Requisitos de Registro y Verificación (KYC)
          </h2>
          <p>
            Solo pueden operar personas humanas mayores de 18 años con capacidad legal para contratar
            y personas jurídicas debidamente constituidas. Para habilitar cobros comerciales, el
            titular debe acreditar su identidad mediante DNI y validación documental sujeta a
            revisión de cumplimiento.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">
            3. Derecho de Arrepentimiento (Ley 24.240 y Res. 424/2020)
          </h2>
          <p>
            El consumidor tiene derecho a revocar la aceptación de toda compra realizada a distancia
            dentro del plazo de diez (10) días corridos contados a partir de la entrega del bien o de
            la celebración del contrato, sin responsabilidad ni penalidad alguna, utilizando el{' '}
            <strong>Botón de Arrepentimiento</strong> disponible en el pie de página.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">
            4. Publicaciones Prohibidas y Responsabilidad
          </h2>
          <p>
            Queda prohibida la publicación de bienes ilícitos, falsificados, regulados sin
            autorización o contrarios a la normativa argentina vigente. Cada vendedor responde por la
            veracidad, calidad y garantía legal de los productos o servicios ofrecidos.
          </p>
        </section>

        <footer className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold text-[#1a237e]">
          <Link href="/fideicomiso" className="hover:underline">
            Ver Reglamento de Fideicomiso →
          </Link>
          <Link href="/privacidad" className="hover:underline">
            Ver Política de Privacidad →
          </Link>
        </footer>
      </article>
    </main>
  );
}