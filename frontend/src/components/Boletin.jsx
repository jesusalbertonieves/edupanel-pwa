// src/components/Boletin.jsx
import { useState, useEffect, useRef, useContext } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarBoletines } from '../services/syncService';
import { AuthContext } from '../context/AuthContext'; 

export default function Boletin({ alumnoId }) {
    const { usuario } = useContext(AuthContext);
    const esRepresentante = usuario?.rol === 'representante';

    const [boletines, setBoletines] = useState([]);
    const [cargando, setCargando] = useState(false);
    const inputArchivoRef = useRef(null);

    const [archivoPreview, setArchivoPreview] = useState(null);
    const [boletinAEliminar, setBoletinAEliminar] = useState(null);

    const cargarBoletines = async () => {
        try {
            const todos = await dbLocal.boletines_pendientes
                .where('alumno_id').equals(alumnoId)
                .toArray();
            
            const activos = todos.filter(bol => bol.estado !== 'eliminado');
            const ordenados = activos.sort((a, b) => new Date(b.fecha_subida) - new Date(a.fecha_subida));
            setBoletines(ordenados);
        } catch (error) {
            console.error("Error cargando boletines:", error);
        }
    };

    useEffect(() => {
        cargarBoletines();
        window.addEventListener('boletines-sincronizados', cargarBoletines);
        return () => window.removeEventListener('boletines-sincronizados', cargarBoletines);
    }, [alumnoId]);

    const archivoABase64 = (archivo) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(archivo);
            reader.onload = () => resolve(reader.result);
            reader.onerror = (error) => reject(error);
        });
    };

    const manejarSeleccion = async (e) => {
        if (esRepresentante) return; 

        const archivo = e.target.files[0];
        if (!archivo) return;
        if (archivo.type !== 'application/pdf') {
            alert('Por favor, selecciona un archivo PDF válido.');
            return;
        }

        setCargando(true);
        try {
            const base64 = await archivoABase64(archivo);
            setArchivoPreview({
                nombre: archivo.name,
                base64: base64
            });
        } catch (error) {
            console.error('Error al leer el PDF:', error);
        } finally {
            setCargando(false);
            if (inputArchivoRef.current) inputArchivoRef.current.value = '';
        }
    };

    const cancelarSubida = () => {
        setArchivoPreview(null);
    };

    const confirmarSubida = async () => {
        if (esRepresentante) return; 
        if (!archivoPreview) return;
        setCargando(true);
        
        try {
            const nuevoBoletin = {
                id: crypto.randomUUID(),
                alumno_id: alumnoId,
                nombre_archivo: archivoPreview.nombre,
                archivo_base64: archivoPreview.base64,
                fecha_subida: new Date().toISOString(),
                sync_status: 'pending'
            };

            await dbLocal.boletines_pendientes.add(nuevoBoletin);
            setBoletines(prev => [nuevoBoletin, ...prev]); 
            setArchivoPreview(null); 

            if (navigator.onLine) {
                await sincronizarBoletines();
            }
        } catch (error) {
            console.error('Error guardando el PDF:', error);
        } finally {
            setCargando(false);
        }
    };

    const confirmarEliminacion = async () => {
        if (esRepresentante) return; 
        if (!boletinAEliminar) return;

        try {
            const bolActualizado = { 
                ...boletinAEliminar, 
                estado: 'eliminado', 
                sync_status: 'pending' 
            };
            
            await dbLocal.boletines_pendientes.put(bolActualizado);
            setBoletines(boletines.filter(bol => bol.id !== boletinAEliminar.id));
            setBoletinAEliminar(null); 

            if (navigator.onLine) {
                await sincronizarBoletines();
            }
        } catch (error) {
            console.error('Error eliminando el boletín:', error);
        }
    };

    const formatearFechaHora = (fechaIso) => {
        const fecha = new Date(fechaIso);
        return fecha.toLocaleString('es-ES', { 
            day: '2-digit', month: 'short', year: 'numeric', 
            hour: '2-digit', minute: '2-digit' 
        });
    };

    const verPDF = (base64) => {
        const ventana = window.open();
        if (ventana) {
            ventana.document.write(`<iframe src="${base64}" frameborder="0" style="border:0; top:0px; left:0px; bottom:0px; right:0px; width:100%; height:100%;" allowfullscreen></iframe>`);
        }
    };

    return (
        <div className="flex flex-col gap-4 sm:gap-6 relative animate-fade-in pb-8">
            
            {/* ZONA DE SUBIDA O PREVISUALIZACIÓN */}
            {!esRepresentante && (
                archivoPreview ? (
                    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-blue-200 shadow-md ring-4 ring-blue-50/50">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                            <div className="w-full sm:w-auto">
                                <h3 className="text-sm sm:text-base font-bold text-slate-800">Previsualización del Boletín</h3>
                                <p className="text-xs sm:text-sm text-slate-500 truncate w-full sm:max-w-md">{archivoPreview.nombre}</p>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
                                <button 
                                    onClick={cancelarSubida}
                                    disabled={cargando}
                                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors disabled:opacity-50 cursor-pointer text-center"
                                >
                                    Cancelar
                                </button>
                                <button 
                                    onClick={confirmarSubida}
                                    disabled={cargando}
                                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                                >
                                    {cargando ? 'Guardando...' : 'Confirmar y Enviar'}
                                </button>
                            </div>
                        </div>
                        
                        <div className="w-full h-64 sm:h-96 bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
                            <iframe 
                                src={archivoPreview.base64} 
                                title="Previsualización PDF"
                                className="w-full h-full"
                            />
                        </div>
                    </div>
                ) : (
                    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                        <div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-800">Subir Nuevo Boletín</h3>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">Carga el reporte de calificaciones en formato PDF.</p>
                        </div>
                        
                        <div className="w-full sm:w-auto">
                            <input 
                                type="file" 
                                accept="application/pdf" 
                                className="hidden" 
                                ref={inputArchivoRef}
                                onChange={manejarSeleccion}
                            />
                            <button 
                                onClick={() => inputArchivoRef.current.click()}
                                disabled={cargando}
                                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
                            >
                                {cargando ? 'Cargando archivo...' : (
                                    <>
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 shrink-0">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                                        </svg>
                                        Seleccionar PDF
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )
            )}

            {/* LISTA DE BOLETINES SUBIDOS */}
            <div className="space-y-3 sm:space-y-4">
                {boletines.length === 0 ? (
                    <div className="text-center py-10 sm:py-12 bg-white rounded-2xl border border-slate-200 shadow-sm text-slate-400 text-sm mx-1 sm:mx-0">
                        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-slate-300">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                            </svg>
                        </div>
                        {esRepresentante ? "El docente aún no ha subido ningún boletín." : "No hay boletines registrados para este alumno."}
                    </div>
                ) : (
                    boletines.map((bol) => (
                        <div key={bol.id} className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                            
                            <div className="flex items-center gap-3 w-full sm:w-auto flex-1 min-w-0">
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 sm:w-6 sm:h-6 text-red-500">
                                        <path fillRule="evenodd" d="M5.625 1.5H9a3.75 3.75 0 0 1 3.75 3.75v1.875c0 1.036.84 1.875 1.875 1.875H16.5a3.75 3.75 0 0 1 3.75 3.75v7.875c0 1.035-.84 1.875-1.875 1.875H5.625a1.875 1.875 0 0 1-1.875-1.875V3.375c0-1.036.84-1.875 1.875-1.875Zm5.845 17.03a.75.75 0 0 0 1.06 0l3-3a.75.75 0 1 0-1.06-1.06l-1.72 1.72V12a.75.75 0 0 0-1.5 0v4.19l-1.72-1.72a.75.75 0 0 0-1.06 1.06l3 3Z" clipRule="evenodd" />
                                        <path d="M14.25 5.25a2.25 2.25 0 0 0-2.25-2.25H9v2.25c0 1.243 1.007 2.25 2.25 2.25h2.25v-2.25Z" />
                                    </svg>
                                </div>

                                <div className="flex-1 overflow-hidden">
                                    <h4 className="text-sm font-bold text-slate-800 truncate" title={bol.nombre_archivo}>
                                        {bol.nombre_archivo}
                                    </h4>
                                    <div className="flex items-center gap-1.5 sm:gap-2 mt-1 text-[10px] sm:text-xs text-slate-500 font-medium flex-wrap">
                                        <span>{formatearFechaHora(bol.fecha_subida)}</span>
                                        <span className="hidden sm:inline">•</span>
                                        {bol.sync_status === 'pending' ? (
                                            <span className="text-amber-500 flex items-center gap-1">☁️ Pendiente</span>
                                        ) : (
                                            <span className="text-emerald-500 flex items-center gap-1">✔️ Guardado</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Botones de Acción (Abrir y Eliminar) */}
                            <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 justify-end sm:justify-start">
                                <button 
                                    onClick={() => verPDF(bol.archivo_base64)}
                                    className="flex-1 sm:flex-none px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer text-center"
                                    title="Abrir PDF en nueva pestaña"
                                >
                                    Abrir PDF
                                </button>
                                
                                {!esRepresentante && (
                                    <button 
                                        onClick={() => setBoletinAEliminar(bol)}
                                        className="p-2 sm:p-2.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                                        title="Eliminar este boletín"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* MODAL DE CONFIRMACIÓN DE ELIMINACIÓN */}
            {boletinAEliminar && !esRepresentante && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl scale-in">
                        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center text-red-600 mx-auto mb-4 border-4 border-red-100">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-bold text-slate-800 text-center mb-2">¿Eliminar boletín?</h3>
                        <p className="text-sm text-slate-500 text-center mb-6">
                            Estás a punto de eliminar el archivo <span className="font-bold text-slate-700">{boletinAEliminar.nombre_archivo}</span>. Esta acción no se puede deshacer.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <button 
                                onClick={() => setBoletinAEliminar(null)}
                                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer text-center"
                            >
                                Cancelar
                            </button>
                            <button 
                                onClick={confirmarEliminacion}
                                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-sm cursor-pointer text-center"
                            >
                                Sí, eliminar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}