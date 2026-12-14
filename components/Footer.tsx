// src/components/Footer.tsx
import Image from 'next/image';
import Link from 'next/link';
import WithdrawalButtonModal from './WithdrawalButtonModal';

export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-100 py-10 mt-auto">
      <div className="container mx-auto px-4 flex flex-col items-center justify-center">
        <Link href="/" className="mb-5 hover:scale-105 transition-transform duration-300">
          <Image
            src="/isologo-color.png"
            alt="Mission Vende"
            width={120}
            height={120}
            className="w-[120px] h-auto object-contain drop-shadow-sm"
          />
        </Link>

        <p className="text-sm font-medium text-gray-500 text-center max-w-md leading-relaxed mb-5">
          Tu dinero protegido hasta que recibís el producto. Comprá, vendé y contratá servicios con
          garantía de confianza en Misiones.
        </p>

        <div className="mb-6">
          <WithdrawalButtonModal />
        </div>

        <nav
          aria-label="Enlaces legales y de confianza"
          className="flex flex-wrap items-center justify-center gap-6 text-sm font-bold text-[#1a237e]"
        >
          <Link href="/terminos" className="hover:text-[#d50000] transition-colors">
            Términos y Condiciones
          </Link>
          <Link href="/privacidad" className="hover:text-[#d50000] transition-colors">
            Política de Privacidad
          </Link>
          <Link href="/fideicomiso" className="hover:text-[#d50000] transition-colors">
            Reglamento de Fideicomiso
          </Link>
        </nav>

        <p className="text-[11px] text-gray-400 font-semibold text-center max-w-xl mt-6 leading-relaxed">
          En cumplimiento de la Ley N° 24.240 de Defensa del Consumidor, Resolución N° 424/2020 de la
          Secretaría de Comercio Interior y Ley N° 25.326 de Protección de Datos Personales.
        </p>

        <p className="text-xs text-gray-300 font-bold mt-4 uppercase tracking-widest">
          © {new Date().getFullYear()} Mission Vende. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}