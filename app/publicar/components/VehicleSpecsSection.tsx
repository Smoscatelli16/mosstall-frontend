// app/publicar/components/VehicleSpecsSection.tsx
"use client";

interface VehicleSpecsSectionProps {
  brand: string;
  model: string;
  year: string;
  mileage: string;
  onBrandChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onYearChange: (value: string) => void;
  onMileageChange: (value: string) => void;
}

export default function VehicleSpecsSection({
  brand,
  model,
  year,
  mileage,
  onBrandChange,
  onModelChange,
  onYearChange,
  onMileageChange,
}: VehicleSpecsSectionProps) {
  return (
    <div className="bg-slate-50 p-5 rounded-xl border border-gray-200 animate-fade-in shadow-inner">
      <h3 className="text-[#1a237e] font-black mb-4 text-sm uppercase tracking-wider">
        Detalles del Vehículo
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
            Marca
          </label>
          <input
            type="text"
            placeholder="Ej: Toyota"
            value={brand}
            onChange={(e) => onBrandChange(e.target.value)}
            className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
            Modelo
          </label>
          <input
            type="text"
            placeholder="Ej: Corolla"
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
            className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
            Año
          </label>
          <input
            type="number"
            placeholder="Ej: 2020"
            value={year}
            onChange={(e) => onYearChange(e.target.value)}
            className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
          />
        </div>
        <div>
          <label className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-1 block">
            Kilómetros
          </label>
          <input
            type="number"
            placeholder="Ej: 45000"
            value={mileage}
            onChange={(e) => onMileageChange(e.target.value)}
            className="w-full rounded-lg bg-white border border-gray-200 p-3 text-gray-900 font-medium focus:ring-2 focus:ring-[#1a237e] outline-none transition-all"
          />
        </div>
      </div>
    </div>
  );
}