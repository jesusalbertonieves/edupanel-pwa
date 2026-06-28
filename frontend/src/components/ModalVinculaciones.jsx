// src/components/ModalVinculaciones.jsx
import { useState, useEffect } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarVinculaciones } from '../services/syncService';

export default function ModalVinculaciones({ isOpen, onClose, alumno, todosLosUsuarios = [] }) {
    const [docentesDisponibles, setDocentesDisponibles] = useState([]);
    const [representantesDisponibles, setRepresentantesDisponibles] = useState([]);
    const [vinculados, setVinculados] = useState({ docentes: [], representantes: [] });
    const [cargando, setCargando] = useState(false);

    const [docenteSeleccionado, setDocenteSeleccionado] = useState('');
    const [representanteSeleccionado, setRepresentanteSeleccionado] = useState('');
    const [parentesco, setParentesco] = useState('Madre');

    useEffect(() => {
        if (isOpen && alumno) {
            cargarDatosIniciales();
        }
    }, [isOpen, alumno, todosLosUsuarios]);

    const cargarDatosIniciales = async () => {
        setCargando(true);
        try {
            // 1. Preparar las listas de los selects (Usuarios RAM + Usuarios creados offline)
            const pendientesDexie = await dbLocal.usuarios_pendientes.toArray();
            const pendientesAdaptados = pendientesDexie.map(u => ({
                id: u.id, nombre_completo: u.nombre_completo, rol: u.rol, estado: 'activo', foto_perfil: u.foto_perfil || null
            }));

            const poolUsuariosCrudos = [...todosLosUsuarios, ...pendientesAdaptados];

            // --- FILTRO ANTI-DUPLICADOS ---
            const poolUsuariosUnicos = Array.from(new Map(poolUsuariosCrudos.map(u => [u.id, u])).values());

            setDocentesDisponibles(poolUsuariosUnicos.filter(u => u.rol === 'docente'));
            setRepresentantesDisponibles(poolUsuariosUnicos.filter(u => u.rol === 'representante'));

            // 2. LEER LA CACHÉ LOCAL
            const datosCache = await dbLocal.vinculaciones_cache.get(alumno.id);

            if (datosCache) {
                setVinculados({
                    docentes: datosCache.docentes || [],
                    representantes: datosCache.representantes || []
                });
            } else {
                setVinculados({ docentes: [], representantes: [] });
            }

        } catch (error) {
            console.error("Error cargando vinculaciones:", error);
        } finally {
            setCargando(false);
        }
    };

    const manejarVinculacion = async (tipo, usuario_id) => {
        if (!usuario_id) return;

        // Buscar los datos del usuario seleccionado
        const poolUsuarios = [...docentesDisponibles, ...representantesDisponibles];
        const usuarioObj = poolUsuarios.find(u => u.id === usuario_id);

        let nuevosDocentes = [...vinculados.docentes];
        let nuevosRepresentantes = [...vinculados.representantes];

        try {
            if (tipo === 'docente') {
                // BLOQUEO: Evitar que vincule al que ya está asignado
                if (nuevosDocentes.some(d => d.id === usuario_id)) return;

                // --- REGLA ESTRICTA 1 a 1 ---
                if (nuevosDocentes.length > 0) {
                    const docenteAnterior = nuevosDocentes[0];
                    await dbLocal.vinculaciones_pendientes.add({
                        accion: 'desvincular',
                        tipo: 'docente',
                        alumno_id: alumno.id,
                        usuario_id: docenteAnterior.id,
                        sync_status: 'pending'
                    });
                }
                
                // Sobrescribimos la lista para que SIEMPRE haya un solo docente
                nuevosDocentes = [usuarioObj];
            } else {
                // BLOQUEO: Evitar duplicar un representante
                if (nuevosRepresentantes.some(r => r.id === usuario_id)) return;

                // --- REGLA 1 a N (Acumulativa) ---
                nuevosRepresentantes.push({ ...usuarioObj, parentesco });
            }

            // 1. ACTUALIZAR DEXIE
            await dbLocal.vinculaciones_cache.put({
                alumno_id: alumno.id,
                docentes: nuevosDocentes,
                representantes: nuevosRepresentantes
            });

            // 2. ACTUALIZAR LA PANTALLA
            setVinculados({ docentes: nuevosDocentes, representantes: nuevosRepresentantes });
            tipo === 'docente' ? setDocenteSeleccionado('') : setRepresentanteSeleccionado('');

            // 3. MANDAR A LA COLA DE MYSQL
            await dbLocal.vinculaciones_pendientes.add({
                accion: 'vincular',
                tipo,
                alumno_id: alumno.id,
                usuario_id,
                parentesco: tipo === 'representante' ? parentesco : null,
                sync_status: 'pending'
            });

            // 4. EJECUTAR SINCRONIZACIÓN AUTOMÁTICA
            if (navigator.onLine) await sincronizarVinculaciones();

        } catch (err) {
            console.error("Error al vincular:", err);
        }
    };

    const manejarDesvinculacion = async (tipo, usuario_id) => {
        const nuevosDocentes = tipo === 'docente' ? [] : [...vinculados.docentes];
        
        const nuevosRepresentantes = tipo === 'representante'
            ? vinculados.representantes.filter(r => r.id !== usuario_id)
            : [...vinculados.representantes];

        try {
            // 1. ACTUALIZAR DEXIE
            await dbLocal.vinculaciones_cache.put({
                alumno_id: alumno.id,
                docentes: nuevosDocentes,
                representantes: nuevosRepresentantes
            });

            // 2. ACTUALIZAR LA PANTALLA
            setVinculados({ docentes: nuevosDocentes, representantes: nuevosRepresentantes });

            // 3. MANDAR A LA COLA DE MYSQL
            await dbLocal.vinculaciones_pendientes.add({
                accion: 'desvincular',
                tipo,
                alumno_id: alumno.id,
                usuario_id,
                sync_status: 'pending'
            });

            // 4. EJECUTAR SINCRONIZACIÓN AUTOMÁTICA
            if (navigator.onLine) await sincronizarVinculaciones();

        } catch (err) {
            console.error("Error al desvincular:", err);
        }
    };

    if (!isOpen || !alumno) return null;

    const tieneDocente = vinculados.docentes.length > 0;
    const docenteActual = tieneDocente ? vinculados.docentes[0] : null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <div className="bg-white/95 rounded-3xl w-full max-w-3xl shadow-2xl border border-white overflow-hidden flex flex-col max-h-[90vh]">

                {/* HEADER */}
                <div className="p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-white/50 shrink-0">
                    <div>
                        <h3 className="text-lg sm:text-xl font-bold text-slate-800">Equipo de Apoyo</h3>
                        <p className="text-xs sm:text-sm text-blue-600 font-medium truncate max-w-[200px] sm:max-w-xs">Alumno: {alumno.nombre_completo}</p>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:bg-slate-100 p-2 rounded-full transition-colors cursor-pointer shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                {/* BODY */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-8 custom-scrollbar">

                    {/* --- SECCIÓN DOCENTE (ESTRICTAMENTE SINGULAR) --- */}
                    <section>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                            <span className="w-8 h-[2px] bg-slate-200"></span> Docente Asignado
                        </h4>
                        
                        <div className="mb-4">
                            {tieneDocente ? (
                                <div className="flex items-center justify-between p-3 bg-emerald-50/50 border border-emerald-100 rounded-2xl group">
                                    <div className="flex items-center gap-3">
                                        <img src={docenteActual.foto_perfil || 'https://www.shutterstock.com/image-vector/blank-avatar-photo-place-holder-600nw-1095249842.jpg'} className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm shrink-0" />
                                        <span className="text-sm font-bold text-slate-700">{docenteActual.nombre_completo}</span>
                                    </div>
                                    <button onClick={() => manejarDesvinculacion('docente', docenteActual.id)} className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1.5 text-red-400 hover:bg-red-100 rounded-lg transition-all cursor-pointer" title="Remover docente asignado">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </button>
                                </div>
                            ) : (
                                <div className="p-4 border border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs sm:text-sm bg-slate-50/50">
                                    Ningún docente a cargo actualmente.
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2 bg-slate-50 p-2 sm:p-2.5 rounded-2xl border border-slate-100">
                            <select value={docenteSeleccionado} onChange={(e) => setDocenteSeleccionado(e.target.value)} className="w-full sm:flex-1 bg-transparent border-none text-sm focus:ring-0 cursor-pointer outline-none p-2 sm:p-1">
                                <option value="">Seleccionar Docente...</option>
                                {docentesDisponibles.filter(d => !vinculados.docentes.some(v => v.id === d.id)).map(d => (
                                    <option key={d.id} value={d.id}>{d.nombre_completo}</option>
                                ))}
                            </select>
                            <button 
                                onClick={() => manejarVinculacion('docente', docenteSeleccionado)} 
                                className={`w-full sm:w-auto ${tieneDocente ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-500 hover:bg-emerald-600'} text-white px-4 py-2.5 sm:py-2 rounded-xl text-sm font-bold shadow-sm transition-colors cursor-pointer text-center`}
                            >
                                {tieneDocente ? 'Reemplazar' : 'Vincular'}
                            </button>
                        </div>
                    </section>

                    {/* --- SECCIÓN REPRESENTANTES (PLURAL Y ACUMULATIVO) --- */}
                    <section>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                            <span className="w-8 h-[2px] bg-slate-200"></span> Representantes / Familia
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
                            {vinculados.representantes.map(rep => (
                                <div key={rep.id} className="flex items-center justify-between p-3 bg-blue-50/50 border border-blue-100 rounded-2xl group">
                                    <div className="flex items-center gap-3">
                                        <img src={rep.foto_perfil || 'https://via.placeholder.com/40'} className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm shrink-0" />
                                        <div>
                                            <p className="text-sm font-bold text-slate-700 leading-tight">{rep.nombre_completo}</p>
                                            <span className="text-[10px] font-bold text-blue-500 uppercase">{rep.parentesco}</span>
                                        </div>
                                    </div>
                                    <button onClick={() => manejarDesvinculacion('representante', rep.id)} className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1.5 text-red-400 hover:bg-red-100 rounded-lg transition-all cursor-pointer" title="Remover representante">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                    </button>
                                </div>
                            ))}
                            
                            {vinculados.representantes.length === 0 && (
                                <div className="sm:col-span-2 p-4 border border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs sm:text-sm bg-slate-50/50">
                                    No hay representantes vinculados.
                                </div>
                            )}
                        </div>
                        
                        {/* Barra de Vinculación de Representante adaptativa */}
                        <div className="flex flex-col sm:flex-row gap-2 sm:gap-0 bg-slate-50 p-2 sm:p-2.5 rounded-2xl border border-slate-100">
                            <select value={representanteSeleccionado} onChange={(e) => setRepresentanteSeleccionado(e.target.value)} className="w-full sm:flex-1 bg-transparent border-none text-sm focus:ring-0 cursor-pointer outline-none p-2 sm:p-1">
                                <option value="">Seleccionar Familiar...</option>
                                {representantesDisponibles.filter(r => !vinculados.representantes.some(v => v.id === r.id)).map(r => (
                                    <option key={r.id} value={r.id}>{r.nombre_completo}</option>
                                ))}
                            </select>
                            <input type="text" placeholder="Parentesco (Ej: Madre)" value={parentesco} onChange={(e) => setParentesco(e.target.value)} className="w-full sm:w-1/3 bg-transparent border-none text-sm focus:ring-0 outline-none p-2 sm:p-1 border-t sm:border-t-0 sm:border-l border-slate-200 sm:px-3" />
                            <button onClick={() => manejarVinculacion('representante', representanteSeleccionado)} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 sm:py-2 rounded-xl text-sm font-bold shadow-sm transition-colors cursor-pointer mt-2 sm:mt-0 sm:ml-2 text-center">Vincular</button>
                        </div>
                    </section>

                </div>

                {/* FOOTER */}
                <div className="p-4 sm:p-6 border-t border-slate-100 bg-white flex justify-end shrink-0">
                    <button onClick={onClose} className="w-full sm:w-auto bg-slate-800 text-white px-8 py-3 rounded-2xl text-sm font-bold hover:bg-slate-900 transition-all shadow-lg shadow-slate-200 cursor-pointer text-center">Finalizar Gestión</button>
                </div>

            </div>
        </div>
    );
}