// src/pages/GestorGrupos.jsx
import { useState, useEffect } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarMovimientosGrupos } from '../services/syncService';

export default function GestorGrupos() {
    const [docentes, setDocentes] = useState([]);
    const [cargasDocentes, setCargasDocentes] = useState({});
    const [cargando, setCargando] = useState(true);
    const [procesando, setProcesando] = useState(false);
    
    const [mostrarConfirmacion, setMostrarConfirmacion] = useState(false);
    const [feedback, setFeedback] = useState({ mostrar: false, mensaje: '', tipo: 'exito' });

    const [accion, setAccion] = useState('traspasar');
    const [docenteOrigen, setDocenteOrigen] = useState('');
    const [docenteDestino, setDocenteDestino] = useState('');

    const cargarDatos = async () => {
        setCargando(true);
        try {
            // 1. SIEMPRE LEEMOS DE DEXIE PRIMERO
            const usuariosLocales = await dbLocal.usuarios_pendientes.toArray();
            const docentesLocales = usuariosLocales.filter(u => u.rol === 'docente');
            
            const mapaDocentes = new Map();
            docentesLocales.forEach(d => mapaDocentes.set(String(d.id), d));

            let conteoLocal = {};
            docentesLocales.forEach(d => conteoLocal[String(d.id)] = 0);

            // Contamos los alumnos directamente del caché maestro de vinculaciones
            const vinculosLocales = await dbLocal.vinculaciones_cache.toArray();
            vinculosLocales.forEach(v => {
                if (v.docentes && Array.isArray(v.docentes)) {
                    v.docentes.forEach(doc => {
                        const dId = String(doc.id);
                        conteoLocal[dId] = (conteoLocal[dId] || 0) + 1;
                    });
                } else if (v.docente_id) { 
                    const dId = String(v.docente_id);
                    conteoLocal[dId] = (conteoLocal[dId] || 0) + 1;
                }
            });

            // 2. SI HAY INTERNET, FUSIONAMOS CON MYSQL
            if (navigator.onLine) {
                try {
                    const [resUsuarios, resVinculaciones] = await Promise.all([
                        fetch('http://localhost:3000/api/dashboard/usuarios'),
                        fetch('http://localhost:3000/api/vinculaciones/todas')
                    ]);

                    if (resUsuarios.ok && resVinculaciones.ok) {
                        const dataUsuarios = await resUsuarios.json();
                        const dataVinculaciones = await resVinculaciones.json();

                        if (dataUsuarios.exito && dataVinculaciones.exito) {
                            const docentesMySQL = dataUsuarios.datos.filter(u => u.rol === 'docente');
                            
                            docentesMySQL.forEach(d => mapaDocentes.set(String(d.id), d));
                            
                            const conteoMySQL = {};
                            Array.from(mapaDocentes.values()).forEach(d => conteoMySQL[String(d.id)] = 0);
                            
                            dataVinculaciones.datos.docentes.forEach(rel => {
                                const dId = String(rel.docente_id);
                                conteoMySQL[dId] = (conteoMySQL[dId] || 0) + 1;
                            });

                            Array.from(mapaDocentes.values()).forEach(d => {
                                const dId = String(d.id);
                                if (!docentesMySQL.some(mysqlD => String(mysqlD.id) === dId)) {
                                    conteoMySQL[dId] = conteoLocal[dId] || 0;
                                }
                            });

                            setDocentes(Array.from(mapaDocentes.values()));
                            setCargasDocentes(conteoMySQL);
                            setCargando(false);
                            return; 
                        }
                    }
                } catch (e) {
                    console.error("Fallo la red al cruzar datos, usando caché local completo", e);
                }
            }

            // 3. SI NO HAY INTERNET, USAMOS LOS DATOS LOCALES
            setDocentes(Array.from(mapaDocentes.values()));
            setCargasDocentes(conteoLocal);

        } catch (error) {
            console.error("Error crítico cargando datos para el gestor:", error);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        cargarDatos();
        window.addEventListener('datos-actualizados', cargarDatos);
        window.addEventListener('vinculaciones-actualizadas', cargarDatos);
        return () => {
            window.removeEventListener('datos-actualizados', cargarDatos);
            window.removeEventListener('vinculaciones-actualizadas', cargarDatos);
        };
    }, []);

    const sonMismoDocente = docenteOrigen && docenteDestino && docenteOrigen === docenteDestino;
    const botonDeshabilitado = procesando || !docenteOrigen || !docenteDestino || sonMismoDocente;

    const solicitarConfirmacion = () => {
        if (botonDeshabilitado) return;
        setMostrarConfirmacion(true);
    };

    const ejecutarAccion = async () => {
        setMostrarConfirmacion(false);
        setProcesando(true);
        
        try {
            const objOrigen = docentes.find(d => String(d.id) === String(docenteOrigen));
            const objDestino = docentes.find(d => String(d.id) === String(docenteDestino));

            await dbLocal.transaction('rw', [dbLocal.movimientos_pendientes, dbLocal.vinculaciones_cache], async () => {
                
                await dbLocal.movimientos_pendientes.add({
                    accion,
                    docenteOrigenId: docenteOrigen,
                    docenteDestinoId: docenteDestino,
                    sync_status: 'pending',
                    timestamp: Date.now()
                });

                const vinculos = await dbLocal.vinculaciones_cache.toArray();
                
                for (let v of vinculos) {
                    let modificado = false;
                    let arrayDocentes = v.docentes ? [...v.docentes] : [];

                    if (accion === 'traspasar') {
                        const idx = arrayDocentes.findIndex(d => String(d.id) === String(docenteOrigen));
                        if (idx !== -1) {
                            arrayDocentes.splice(idx, 1);
                            if (!arrayDocentes.some(d => String(d.id) === String(docenteDestino))) {
                                arrayDocentes.push(objDestino);
                            }
                            modificado = true;
                        }
                    } else if (accion === 'intercambiar') {
                        const idxOrig = arrayDocentes.findIndex(d => String(d.id) === String(docenteOrigen));
                        const idxDest = arrayDocentes.findIndex(d => String(d.id) === String(docenteDestino));

                        if (idxOrig !== -1 && idxDest === -1) {
                            arrayDocentes[idxOrig] = objDestino;
                            modificado = true;
                        } else if (idxDest !== -1 && idxOrig === -1) {
                            arrayDocentes[idxDest] = objOrigen;
                            modificado = true;
                        }
                    }

                    if (modificado) {
                        await dbLocal.vinculaciones_cache.update(v.alumno_id, { docentes: arrayDocentes });
                    }
                }
            });

            setCargasDocentes(prev => {
                const nuevoConteo = { ...prev };
                const cantOrigen = nuevoConteo[docenteOrigen] || 0;
                const cantDestino = nuevoConteo[docenteDestino] || 0;

                if (accion === 'traspasar') {
                    nuevoConteo[docenteDestino] = cantDestino + cantOrigen;
                    nuevoConteo[docenteOrigen] = 0;
                } else if (accion === 'intercambiar') {
                    nuevoConteo[docenteOrigen] = cantDestino;
                    nuevoConteo[docenteDestino] = cantOrigen;
                }
                return nuevoConteo;
            });

            if (navigator.onLine) {
                sincronizarMovimientosGrupos();
            }

            setFeedback({ 
                mostrar: true, 
                mensaje: navigator.onLine 
                    ? 'Los grupos se han actualizado y sincronizado correctamente.' 
                    : 'Modo Offline: Operación guardada. Se sincronizará automáticamente al detectar conexión.', 
                tipo: 'exito' 
            });

            setDocenteOrigen('');
            setDocenteDestino('');
            window.dispatchEvent(new Event('vinculaciones-actualizadas'));

        } catch (error) {
            console.error('Error procesando el movimiento local:', error);
            setFeedback({ 
                mostrar: true, 
                mensaje: 'Hubo un error al intentar guardar la configuración.', 
                tipo: 'error' 
            });
        } finally {
            setProcesando(false);
        }
    };

    if (cargando) return <div className="p-4 sm:p-8 flex justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div></div>;

    return (
        <div className="p-4 sm:p-8 animate-fade-in">
            <div className="mb-6 sm:mb-8">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Asignación de Grupo</h1>
                <p className="text-slate-500 text-xs sm:text-sm mt-1">Transfiere o intercambia la carga de alumnos entre profesores</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden max-w-4xl">
                <div className="p-4 sm:p-6 border-b border-slate-100 bg-white">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Tipo de Operación</label>
                    <select 
                        value={accion} 
                        onChange={(e) => setAccion(e.target.value)}
                        className="w-full max-w-md border border-slate-200 rounded-xl p-3 text-sm sm:text-base text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white shadow-sm cursor-pointer"
                    >
                        <option value="traspasar">Traspaso Directo (Traspaso de Alumnos)</option>
                        <option value="intercambiar">Intercambio de Grupos (Intercambio de Alumnos)</option>
                    </select>
                </div>

                <div className="p-4 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-8 relative">
                    
                    <div className="hidden md:flex absolute inset-0 items-center justify-center pointer-events-none">
                        <div className="w-12 h-12 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 shadow-sm z-10">
                            {accion === 'traspasar' ? (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" /></svg>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" /></svg>
                            )}
                        </div>
                    </div>

                    <div className="bg-slate-50/50 rounded-2xl p-4 sm:p-6 border border-slate-100 relative">
                        <label className="block text-xs font-bold text-indigo-600 uppercase tracking-wide mb-3 sm:mb-4">Desde Docente:</label>
                        <select 
                            value={docenteOrigen} 
                            onChange={(e) => setDocenteOrigen(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm sm:text-base text-slate-700 focus:ring-2 focus:ring-indigo-500 outline-none bg-white shadow-sm mb-4 cursor-pointer"
                        >
                            <option value="">Seleccionar Docente</option>
                            {docentes.map(d => (
                                <option key={d.id} value={d.id}>{d.nombre_completo}</option>
                            ))}
                        </select>
                        
                        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 flex items-center justify-between shadow-sm">
                            <span className="text-xs sm:text-sm font-medium text-slate-500">Alumnos a cargo:</span>
                            <span className="text-lg sm:text-xl font-bold text-slate-800">
                                {docenteOrigen ? cargasDocentes[docenteOrigen] || 0 : '-'}
                            </span>
                        </div>
                    </div>

                    <div className="bg-slate-50/50 rounded-2xl p-4 sm:p-6 border border-slate-100 relative">
                        <label className="block text-xs font-bold text-emerald-600 uppercase tracking-wide mb-3 sm:mb-4">Hasta Docente:</label>
                        <select 
                            value={docenteDestino} 
                            onChange={(e) => setDocenteDestino(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl p-3 text-sm sm:text-base text-slate-700 focus:ring-2 focus:ring-emerald-500 outline-none bg-white shadow-sm mb-4 cursor-pointer"
                        >
                            <option value="">Seleccionar Docente</option>
                            {docentes.map(d => (
                                <option key={d.id} value={d.id}>{d.nombre_completo}</option>
                            ))}
                        </select>
                        
                        <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 flex items-center justify-between shadow-sm">
                            <span className="text-xs sm:text-sm font-medium text-slate-500">Alumnos a cargo:</span>
                            <span className="text-lg sm:text-xl font-bold text-slate-800">
                                {docenteDestino ? cargasDocentes[docenteDestino] || 0 : '-'}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="bg-white p-4 sm:p-6 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex-1 w-full text-center md:text-left">
                        {sonMismoDocente ? (
                            <p className="text-red-500 text-xs sm:text-sm font-bold flex flex-col sm:flex-row items-center justify-center md:justify-start gap-2">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 shrink-0">
                                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                                </svg>
                                Acción inválida: El docente de origen y destino no pueden ser la misma persona.
                            </p>
                        ) : (
                            <p className="text-slate-500 text-xs sm:text-sm">
                                {accion === 'traspasar' 
                                    ? 'El Docente A cederá todos sus alumnos al Docente B. El Docente A quedará con 0 alumnos.'
                                    : 'Ambos docentes intercambiarán sus grupos de alumnos de manera simultánea y segura.'}
                            </p>
                        )}
                    </div>
                    
                    <button 
                        onClick={solicitarConfirmacion}
                        disabled={botonDeshabilitado}
                        className={`w-full md:w-auto px-6 sm:px-8 py-3 text-sm font-bold rounded-xl transition-all shrink-0 ${
                            botonDeshabilitado 
                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200' 
                            : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md cursor-pointer'
                        }`}
                    >
                        {procesando ? 'Procesando...' : 'Ejecutar Asignación'}
                    </button>
                </div>
            </div>

            {/* MODAL DE CONFIRMACIÓN */}
            {mostrarConfirmacion && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-sm p-5 sm:p-6 text-center shadow-2xl border border-slate-100 scale-in">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4 border-8 border-white shadow-sm">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8 text-indigo-500">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                            </svg>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-2">¿Confirmar Asignación?</h3>
                        <p className="text-slate-500 text-xs sm:text-sm mb-6">
                            {accion === 'traspasar' 
                                ? 'Estás a punto de transferir TODOS los alumnos al nuevo docente. Esta acción actualizará los grupos inmediatamente.'
                                : 'Estás a punto de intercambiar los grupos de estos dos docentes de manera simultánea.'}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center">
                            <button 
                                onClick={() => setMostrarConfirmacion(false)} 
                                className="px-5 py-2.5 text-sm font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-xl w-full sm:flex-1 cursor-pointer transition-colors"
                            >
                                Cancelar
                            </button>
                            <button 
                                onClick={ejecutarAccion} 
                                className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl w-full sm:flex-1 cursor-pointer transition-colors shadow-sm"
                            >
                                Sí, Confirmar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL DE FEEDBACK (ÉXITO/ERROR) */}
            {feedback.mostrar && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-sm p-5 sm:p-6 text-center shadow-2xl border border-slate-100 scale-in">
                        
                        {feedback.tipo === 'exito' ? (
                            <div className="w-14 h-14 sm:w-16 sm:h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4 border-8 border-white shadow-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8 text-emerald-500">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                                </svg>
                            </div>
                        ) : (
                            <div className="w-14 h-14 sm:w-16 sm:h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 border-8 border-white shadow-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8 text-red-500">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z" />
                                </svg>
                            </div>
                        )}

                        <h3 className={`text-base sm:text-lg font-bold mb-2 ${feedback.tipo === 'exito' ? 'text-emerald-800' : 'text-red-800'}`}>
                            {feedback.tipo === 'exito' ? '¡Operación Registrada!' : 'Hubo un Error'}
                        </h3>
                        
                        <p className="text-slate-600 text-xs sm:text-sm mb-6">
                            {feedback.mensaje}
                        </p>
                        
                        <button 
                            onClick={() => setFeedback({ ...feedback, mostrar: false })} 
                            className={`w-full px-5 py-2.5 text-sm font-semibold rounded-xl transition-colors shadow-sm cursor-pointer ${
                                feedback.tipo === 'exito' 
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                                : 'bg-red-600 text-white hover:bg-red-700'
                            }`}
                        >
                            Entendido
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}