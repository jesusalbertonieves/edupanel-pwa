// src/components/MetricCard.jsx
export default function MetricCard({ titulo, valor, icono, colorTexto }) {
    return (
        <div className="w-full bg-white rounded-2xl p-5 sm:p-6 border border-slate-100 shadow-sm flex items-center justify-between transition-all hover:shadow-md">
            <div className="flex-1 pr-2">
                <p className="text-xs sm:text-sm font-bold text-slate-500 mb-1 uppercase tracking-wide truncate">
                    {titulo}
                </p>
                <p className={`text-2xl sm:text-3xl font-extrabold ${colorTexto}`}>
                    {valor}
                </p>
            </div>
            <div className="text-2xl sm:text-3xl bg-slate-50 p-3 sm:p-4 rounded-xl flex items-center justify-center shrink-0">
                {icono}
            </div>
        </div>
    );
}