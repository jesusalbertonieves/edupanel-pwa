// src/components/Evidencia.jsx
import { useState, useEffect, useRef, useContext } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarEvidencias } from '../services/syncService';
import { AuthContext } from '../context/AuthContext'; 

export default function Evidencia({ alumnoId }) {
    const { usuario } = useContext(AuthContext);
    const esRepresentante = usuario?.rol === 'representante';

    const [evidencias, setEvidencias] = useState([]);
    const [cargando, setCargando] = useState(false);
    const inputArchivoRef = useRef(null);

    const [archivoPreview, setArchivoPreview] = useState(null);
    const [evidenciaAEliminar, setEvidenciaAEliminar] = useState(null);
    const [evidenciaAmpliada, setEvidenciaAmpliada] = useState(null);

    const LIMITE_MB = 15;
    const LIMITE_BYTES = LIMITE_MB * 1024 * 1024;

    const cargarEvidencias = async () => {
        try {
            const todas = await dbLocal.evidencias_pendientes
                .where('alumno_id').equals(alumnoId)
                .toArray();
            
            const activas = todas.filter(ev => ev.estado !== 'eliminado');
            const ordenadas = activas.sort((a, b) => new Date(b.fecha_subida) - new Date(a.fecha_subida));
            setEvidencias(ordenadas);
        } catch (error) {
            console.error("Error cargando evidencias:", error);
        }
    };

    useEffect(() => {
        cargarEvidencias();
        window.addEventListener('evidencias-sincronizadas', cargarEvidencias);
        return () => window.removeEventListener('evidencias-sincronizadas', cargarEvidencias);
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

        if (archivo.size > LIMITE_BYTES) {
            alert(`El archivo es demasiado grande. El límite es de ${LIMITE_MB}MB.`);
            if (inputArchivoRef.current) inputArchivoRef.current.value = '';
            return;
        }

        const esVideo = archivo.type.startsWith('video/');
        const esImagen = archivo.type.startsWith('image/');

        if (!esVideo && !esImagen) {
            alert('Solo se permiten imágenes y videos.');
            return;
        }

        setCargando(true);
        try {
            const base64 = await archivoABase64(archivo);
            setArchivoPreview({
                nombre: archivo.name,
                tipo: esVideo ? 'video' : 'imagen',
                base64: base64
            });
        } catch (error) {
            console.error('Error al procesar el archivo:', error);
        } finally {
            setCargando(false);
            if (inputArchivoRef.current) inputArchivoRef.current.value = '';
        }
    };

    const confirmarSubida = async () => {
        if (esRepresentante) return; 
        if (!archivoPreview) return;
        setCargando(true);
        
        try {
            const nuevaEvidencia = {
                id: crypto.randomUUID(),
                alumno_id: alumnoId,
                tipo: archivoPreview.tipo,
                nombre_archivo: archivoPreview.nombre,
                archivo_base64: archivoPreview.base64,
                fecha_subida: new Date().toISOString(),
                estado: 'activo',
                sync_status: 'pending'
            };

            await dbLocal.evidencias_pendientes.add(nuevaEvidencia);
            setEvidencias(prev => [nuevaEvidencia, ...prev]); 
            setArchivoPreview(null); 

            if (navigator.onLine) {
                await sincronizarEvidencias();
            }
        } catch (error) {
            console.error('Error guardando la evidencia:', error);
        } finally {
            setCargando(false);
        }
    };

    const confirmarEliminacion = async () => {
        if (esRepresentante) return; 
        if (!evidenciaAEliminar) return;

        try {
            const evActualizada = { 
                ...evidenciaAEliminar, 
                estado: 'eliminado', 
                sync_status: 'pending' 
            };
            
            await dbLocal.evidencias_pendientes.put(evActualizada);
            setEvidencias(evidencias.filter(ev => ev.id !== evidenciaAEliminar.id));
            setEvidenciaAEliminar(null); 

            if (navigator.onLine) {
                await sincronizarEvidencias();
            }
        } catch (error) {
            console.error('Error eliminando la evidencia:', error);
        }
    };

    const formatearFechaHora = (fechaIso) => {
        if (!fechaIso) return '';
        const fecha = new Date(fechaIso);
        if (isNaN(fecha.getTime())) return '';
        
        return fecha.toLocaleString('es-ES', { 
            day: '2-digit', month: 'short', year: 'numeric', 
            hour: '2-digit', minute: '2-digit' 
        });
    };

    return (
        <div className="flex flex-col gap-4 sm:gap-6 relative animate-fade-in pb-8">
            
            {/* ZONA DE SUBIDA / PREVISUALIZACIÓN */}
            {!esRepresentante && (
                archivoPreview ? (
                    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-blue-200 shadow-md ring-4 ring-blue-50/50">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
                            <div>
                                <h3 className="text-sm sm:text-base font-bold text-slate-800">Previsualización de Evidencia</h3>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full sm:w-auto">
                                <button 
                                    onClick={() => setArchivoPreview(null)}
                                    disabled={cargando}
                                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer text-center transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button 
                                    onClick={confirmarSubida}
                                    disabled={cargando}
                                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm cursor-pointer text-center transition-colors disabled:bg-blue-400"
                                >
                                    {cargando ? 'Guardando...' : 'Confirmar y Enviar'}
                                </button>
                            </div>
                        </div>
                        
                        <div className="w-full h-64 sm:h-96 bg-black rounded-xl overflow-hidden flex justify-center items-center">
                            {archivoPreview.tipo === 'video' ? (
                                <video src={archivoPreview.base64} controls className="max-h-full max-w-full" />
                            ) : (
                                <img src={archivoPreview.base64} alt="Preview" className="max-h-full max-w-full object-contain" />
                            )}
                        </div>
                    </div>
                ) : (
                    <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
                        <div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-800">Subir Nueva Evidencia</h3>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">Sube fotos o videos cortos (Máx. {LIMITE_MB}MB).</p>
                        </div>
                        
                        <div className="w-full sm:w-auto">
                            <input 
                                type="file" 
                                accept="image/*,video/*" 
                                className="hidden" 
                                ref={inputArchivoRef}
                                onChange={manejarSeleccion}
                            />
                            <button 
                                onClick={() => inputArchivoRef.current.click()}
                                disabled={cargando}
                                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 sm:py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm cursor-pointer transition-colors"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 shrink-0">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z" />
                                </svg>
                                Seleccionar Archivo
                            </button>
                        </div>
                    </div>
                )
            )}

            {/* GALERÍA DE EVIDENCIAS */}
            {evidencias.length === 0 && !archivoPreview && (
                <div className="text-center py-10 sm:py-12 bg-white rounded-2xl border border-slate-200 shadow-sm text-slate-400 text-sm mx-1 sm:mx-0">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-slate-300">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                        </svg>
                    </div>
                    {esRepresentante ? "El docente aún no ha subido evidencias." : "No hay evidencias multimedia registradas."}
                </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                {evidencias.map((ev) => (
                    <div 
                        key={ev.id} 
                        className="group relative bg-black rounded-xl overflow-hidden aspect-square border border-slate-200 shadow-sm cursor-pointer"
                        onClick={() => setEvidenciaAmpliada(ev)}
                    >
                        {/* Miniatura */}
                        {ev.tipo === 'video' ? (
                            <video src={ev.archivo_base64} className="w-full h-full object-cover opacity-90 transition-opacity group-hover:opacity-75" />
                        ) : (
                            <img src={ev.archivo_base64} alt="Evidencia" className="w-full h-full object-cover transition-opacity group-hover:opacity-75" />
                        )}

                        {/* Sombra y Fecha siempre visibles en la base */}
                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 pt-10 pointer-events-none flex justify-center">
                            <span className="text-white/90 text-xs font-medium tracking-wide drop-shadow-md">
                                {formatearFechaHora(ev.fecha_subida)}
                            </span>
                        </div>

                        {/* Icono de Estado (Izquierda) */}
                        <div className="absolute top-2 left-2 bg-black/40 backdrop-blur-sm rounded-lg px-2 py-1 text-xs shadow-sm">
                            {ev.sync_status === 'pending' ? '☁️' : '✔️'}
                        </div>

                        {/* Botón de Eliminar (Derecha - Fuera del flujo onClick general) */}
                        {!esRepresentante && (
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation(); // Evita que se abra la foto al borrar
                                    setEvidenciaAEliminar(ev);
                                }}
                                className="absolute top-2 right-2 bg-red-500/90 hover:bg-red-600 text-white p-2 rounded-lg shadow-sm transition-colors cursor-pointer"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                </svg>
                            </button>
                        )}
                        
                        {/* Icono de Play siempre visible en videos */}
                        {ev.tipo === 'video' && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                <div className="w-12 h-12 bg-black/50 rounded-full flex items-center justify-center text-white backdrop-blur-sm shadow-lg">
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 ml-1">
                                        <path fillRule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clipRule="evenodd" />
                                    </svg>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            {/* MODAL: VER FOTO/VIDEO EN GRANDE */}
            {evidenciaAmpliada && (
                <div 
                    className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-2 sm:p-4 animate-fade-in"
                    onClick={() => setEvidenciaAmpliada(null)} // Cierra al tocar el fondo oscuro
                >
                    <button 
                        onClick={() => setEvidenciaAmpliada(null)}
                        className="absolute top-4 right-4 text-white/70 hover:text-white p-2 z-50 cursor-pointer bg-black/20 rounded-full backdrop-blur-sm"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                    </button>
                    
                    <div 
                        className="max-w-4xl max-h-screen relative flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()} // Evita que se cierre si tocas la foto misma
                    >
                        {evidenciaAmpliada.tipo === 'video' ? (
                            <video src={evidenciaAmpliada.archivo_base64} controls autoPlay className="max-h-[85vh] max-w-full rounded-lg shadow-2xl" />
                        ) : (
                            <img src={evidenciaAmpliada.archivo_base64} alt="Evidencia ampliada" className="max-h-[85vh] max-w-full rounded-lg shadow-2xl object-contain" />
                        )}
                    </div>
                </div>
            )}

            {/* MODAL DE ELIMINACIÓN */}
            {evidenciaAEliminar && !esRepresentante && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl scale-in">
                        <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center text-red-600 mx-auto mb-4 border-4 border-red-100">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-bold text-slate-800 text-center mb-2">¿Eliminar evidencia?</h3>
                        <p className="text-sm text-slate-500 text-center mb-6">Esta acción borrará el archivo y no se podrá deshacer.</p>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <button 
                                onClick={() => setEvidenciaAEliminar(null)}
                                className="w-full sm:flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                            >
                                Cancelar
                            </button>
                            <button 
                                onClick={confirmarEliminacion}
                                className="w-full sm:flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 shadow-sm transition-colors cursor-pointer"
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