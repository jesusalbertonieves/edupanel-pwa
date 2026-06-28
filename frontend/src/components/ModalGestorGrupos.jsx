// src/components/ModalGestorGrupos.jsx
import { useState } from 'react';

export default function ModalGestorGrupos({ isOpen, onClose, docentes, onActualizacionExitosa }) {
    const [accion, setAccion] = useState('traspasar');
    const [docenteOrigen, setDocenteOrigen] = useState('');
    const [docenteDestino, setDocenteDestino] = useState('');
    const [cargando, setCargando] = useState(false);

    if (!isOpen) return null;

    const ejecutarAccion = async () => {
        if (!docenteOrigen || !docenteDestino) {
            alert('Debes seleccionar ambos docentes.');
            return;
        }
        if (docenteOrigen === docenteDestino) {
            alert('No puedes seleccionar al mismo docente en ambos campos.');
            return;
        }

        const confirmacion = window.confirm(
            accion === 'traspasar' 
            ? '¿Estás seguro de transferir TODOS los alumnos al nuevo docente? El docente original quedará sin alumnos.'
            : '¿Estás seguro de intercambiar los grupos de estos dos docentes?'
        );

        if (!confirmacion) return;

        setCargando(true);
        try {
            const res = await fetch('http://localhost:3000/api/grupos/mover', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    accion,
                    docenteOrigenId: docenteOrigen,
                    docenteDestinoId: docenteDestino
                })
            });

            const data = await res.json();

            if (data.exito) {
                alert('Operación completada con éxito.');
                onActualizacionExitosa(); 
                cerrarYLimpiar();
            } else {
                alert(data.mensaje || 'Error al ejecutar la operación.');
            }
        } catch (error) {
            console.error('Error de red:', error);
            alert('Error de conexión con el servidor.');
        } finally {
            setCargando(false);
        }
    };

    const cerrarYLimpiar = () => {
        setAccion('traspasar');
        setDocenteOrigen('');
        setDocenteDestino('');
        onClose();
    };

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm animate-fade-in p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
                
                {/* Header (Fijo arriba) */}
                <div className="bg-indigo-600 p-4 sm:p-6 text-white shrink-0">
                    <h2 className="text-xl font-bold">Gestor de Grupos</h2>
                    <p className="text-indigo-100 text-xs sm:text-sm mt-1">Transfiere o intercambia alumnos de forma masiva</p>
                </div>

                {/* Body (Con Scroll si es necesario) */}
                <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto custom-scrollbar">
                    <div>
                        <label className="block text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Tipo de Operación</label>
                        <select 
                            value={accion} 
                            onChange={(e) => setAccion(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm sm:text-base text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                        >
                            <option value="traspasar">Traspaso Directo (Mover alumnos de A hacia B)</option>
                            <option value="intercambiar">Intercambio de Grupos (A toma los de B, y B los de A)</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Docente de Origen (A)</label>
                            <select 
                                value={docenteOrigen} 
                                onChange={(e) => setDocenteOrigen(e.target.value)}
                                className="w-full border border-slate-200 rounded-xl p-3 text-sm sm:text-base text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                            >
                                <option value="">-- Seleccionar --</option>
                                {docentes.map(d => <option key={d.id} value={d.id}>{d.nombre_completo}</option>)}
                            </select>
                        </div>

                        <div>
                            <label className="block text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Docente de Destino (B)</label>
                            <select 
                                value={docenteDestino} 
                                onChange={(e) => setDocenteDestino(e.target.value)}
                                className="w-full border border-slate-200 rounded-xl p-3 text-sm sm:text-base text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                            >
                                <option value="">-- Seleccionar --</option>
                                {docentes.map(d => <option key={d.id} value={d.id}>{d.nombre_completo}</option>)}
                            </select>
                        </div>
                    </div>

                    {accion === 'traspasar' ? (
                        <div className="bg-amber-50 border border-amber-200 text-amber-700 p-3 sm:p-4 rounded-xl text-xs sm:text-sm">
                            <strong>Advertencia:</strong> El Docente A se quedará sin alumnos. Todos sus estudiantes pasarán al Docente B.
                        </div>
                    ) : (
                        <div className="bg-blue-50 border border-blue-200 text-blue-700 p-3 sm:p-4 rounded-xl text-xs sm:text-sm">
                            <strong>Intercambio:</strong> Los alumnos actuales del Docente A pasarán al B, y los alumnos actuales del B pasarán al A. Ninguno pierde su carga.
                        </div>
                    )}
                </div>

                {/* Footer (Fijo abajo) */}
                <div className="bg-slate-50 p-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-3 shrink-0">
                    <button 
                        onClick={cerrarYLimpiar}
                        className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                    >
                        Cancelar
                    </button>
                    <button 
                        onClick={ejecutarAccion}
                        disabled={cargando}
                        className="w-full sm:w-auto px-5 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition disabled:opacity-50 cursor-pointer text-center"
                    >
                        {cargando ? 'Procesando...' : 'Ejecutar Operación'}
                    </button>
                </div>

            </div>
        </div>
    );
}