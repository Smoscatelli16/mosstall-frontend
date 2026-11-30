// src/app/admin/layout.tsx
import React from 'react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-gray-900 flex flex-col">
      <header className="bg-red-50 border-b border-red-200 px-4 py-2 text-center text-xs font-black text-[#d50000] uppercase tracking-widest">
        🛡️ Consola de Operaciones MossTall — Entorno Administrativo Restringido (RBAC)
      </header>
      <div className="flex-1">
        {children}
      </div>
    </div>
  );
}