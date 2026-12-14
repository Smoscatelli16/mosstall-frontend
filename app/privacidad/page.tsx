// src/app/privacidad/page.tsx
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Política de Privacidad | Mission Vende',
  description:
    'Política de protección de datos personales de Mission Vende conforme a la Ley 25.326.',
};

export default function PrivacidadPage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4">
      <article className="container mx-auto max-w-3xl bg-white rounded-3xl border border-slate-200 p-6 md:p-10 shadow-sm space-y-6">
        <header className="border-b border-slate-100 pb-5">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#1a237e] bg-indigo-50 px-3 py-1 rounded-full">
            Ley N° 25.326 • Protección de Datos Personales
          </span>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 mt-3">
            Política de Privacidad y Tratamiento de Datos
          </h1>
          <p className="text-xs text-slate-500 font-semibold mt-1">
            Transparencia, resguardo cifrado y derechos ARCO del titular
          </p>
        </header>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">1. Datos Recolectados y Finalidad</h2>
          <p>
            Recolectamos únicamente los datos necesarios para operar con seguridad: datos de
            identificación y contacto (nombre, correo, teléfono verificado, DNI/CUIT), domicilios
            de entrega/retiro para cotización logística y documentación KYC para prevenir fraude en
            comercios adheridos.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">
            2. Seguridad, Cifrado y Resguardo KYC
          </h2>
          <p>
            Las credenciales financieras y tokens de integración se almacenan cifrados mediante
            AES-256-GCM. Las imágenes de verificación de identidad (DNI y selfie) se alojan en
            almacenamiento privado de acceso restringido, auditado y mediante enlaces temporales de
            corta duración exclusivamente para personal autorizado de cumplimiento.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-black text-slate-900">
            3. Derechos de Acceso, Rectificación y Supresión
          </h2>
          <p>
            El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a
            los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se
            acredite un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso
            3 de la Ley N° 25.326.
          </p>
        </section>

        <footer className="pt-4 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold text-[#1a237e]">
          <Link href="/terminos" className="hover:underline">
            Ver Términos y Condiciones →
          </Link>
          <Link href="/fideicomiso" className="hover:underline">
            Ver Reglamento de Fideicomiso →
          </Link>
        </footer>
      </article>
    </main>
  );
}