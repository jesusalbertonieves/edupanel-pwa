// src/pages/Dashboard.jsx
import { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import MetricCard from '../components/MetricCard';
import ModalNuevoUsuario from '../components/ModalNuevoUsuario';
import ModalEditarUsuario from '../components/ModalEditarUsuario';
import ModalVinculaciones from '../components/ModalVinculaciones';
import { dbLocal } from '../config/dbLocal';
import { sincronizarEliminaciones } from '../services/syncService';

export default function Dashboard() {
    const { usuario: usuarioLogueado } = useContext(AuthContext);

    const [metricas, setMetricas] = useState({ alumnos: "...", docentes: "...", representantes: "..." });
    const [usuarios, setUsuarios] = useState([]);

    const [busqueda, setBusqueda] = useState('');
    const [filtroRol, setFiltroRol] = useState('');
    const [modalAbierto, setModalAbierto] = useState(false);
    
    const [usuarioAEliminar, setUsuarioAEliminar] = useState(null);
    const [usuarioAEditar, setUsuarioAEditar] = useState(null);
    const [usuarioAVincular, setUsuarioAVincular] = useState(null);

    // MAPA DE PESOS: Define qué rol va primero en la lista
    const ordenRoles = {
        'admin': 1,
        'docente': 2,
        'estudiante': 3,
        'representante': 4
    };

    // FUNCIÓN REUTILIZABLE: Filtra duplicados y ordena por rol y luego por nombre
    const procesarUsuarios = (lista) => {
        const unicos = Array.from(new Map(lista.map(u => [u.id, u])).values());
        return unicos.sort((a, b) => {
            const pesoA = ordenRoles[a.rol] || 5;
            const pesoB = ordenRoles[b.rol] || 5;
            if (pesoA !== pesoB) return pesoA - pesoB;
            return a.nombre_completo.localeCompare(b.nombre_completo);
        });
    };

    useEffect(() => {
        const cargarDatos = async () => {
            try {
                if (navigator.onLine) {
                    // --- FLUJO ONLINE ---
                    const [resMetricas, resUsuarios, resVinculaciones] = await Promise.all([
                        fetch('http://localhost:3000/api/dashboard/metricas'),
                        fetch('http://localhost:3000/api/dashboard/usuarios'),
                        fetch('http://localhost:3000/api/vinculaciones/todas')
                    ]);

                    const dataMetricas = await resMetricas.json();
                    const dataUsuarios = await resUsuarios.json();
                    const dataVinculaciones = await resVinculaciones.json();

                    if (dataMetricas.exito) {
                        setMetricas({
                            alumnos: dataMetricas.datos.totalAlumnos,
                            docentes: dataMetricas.datos.totalDocentes,
                            representantes: dataMetricas.datos.totalRepresentantes
                        });
                    }

                    let usuariosGlobales = [];
                    if (dataUsuarios.exito) {
                        usuariosGlobales = procesarUsuarios(dataUsuarios.datos);
                        setUsuarios(usuariosGlobales);

                        // --- LA SOLUCIÓN: AUTO-CACHÉ DEL DASHBOARD ---
                        try {
                            await dbLocal.transaction('rw', 'usuarios_pendientes', async () => {
                                const pendientesOffline = await dbLocal.usuarios_pendientes
                                    .where('sync_status').equals('pending').toArray();
                                
                                await dbLocal.usuarios_pendientes.clear();

                                const listaParaCache = usuariosGlobales.map(u => ({ ...u, sync_status: 'synced' }));

                                await dbLocal.usuarios_pendientes.bulkPut([...listaParaCache, ...pendientesOffline]);
                            });
                        } catch (e) {
                            console.error("Error creando el caché de seguridad del Dashboard:", e);
                        }
                    }

                    if (dataVinculaciones.exito && usuariosGlobales.length > 0) {
                        const { docentes, representantes } = dataVinculaciones.datos;
                        const estudiantes = usuariosGlobales.filter(u => u.rol === 'estudiante');
                        
                        await dbLocal.transaction('rw', 'vinculaciones_cache', async () => {
                            await dbLocal.vinculaciones_cache.clear();
                            for (const est of estudiantes) {
                                const relDocentes = docentes.filter(d => d.alumno_id === est.id);
                                const relReps = representantes.filter(r => r.alumno_id === est.id);

                                const docsCompletos = relDocentes.map(rel => usuariosGlobales.find(u => u.id === rel.docente_id)).filter(Boolean);
                                const repsCompletos = relReps.map(rel => {
                                    const u = usuariosGlobales.find(us => us.id === rel.representante_id);
                                    return u ? { ...u, parentesco: rel.parentesco } : null;
                                }).filter(Boolean);

                                await dbLocal.vinculaciones_cache.put({
                                    alumno_id: est.id,
                                    docentes: docsCompletos,
                                    representantes: repsCompletos
                                });
                            }
                        });

                        window.dispatchEvent(new Event('vinculaciones-actualizadas'));
                    }
                } else {
                    // --- FLUJO OFFLINE-FIRST ---
                    console.log('Modo offline: Leyendo Dashboard desde la bóveda de Dexie...');
                    
                    const usuariosLocales = await dbLocal.usuarios_pendientes.toArray();
                    
                    if (usuariosLocales.length > 0) {
                        const usuariosOrdenados = procesarUsuarios(usuariosLocales);
                        setUsuarios(usuariosOrdenados);

                        const totalAlumnos = usuariosLocales.filter(u => u.rol && String(u.rol).toLowerCase() === 'estudiante').length;
                        const totalDocentes = usuariosLocales.filter(u => u.rol && String(u.rol).toLowerCase() === 'docente').length;
                        const totalReps = usuariosLocales.filter(u => u.rol && String(u.rol).toLowerCase() === 'representante').length;

                        setMetricas({
                            alumnos: totalAlumnos,
                            docentes: totalDocentes,
                            representantes: totalReps
                        });
                    } else {
                        setMetricas({ alumnos: 0, docentes: 0, representantes: 0 });
                    }
                }
            } catch (error) {
                console.error("Error cargando datos del Dashboard:", error);
            }
        };

        cargarDatos();
        window.addEventListener('datos-actualizados', cargarDatos);

        return () => {
            window.removeEventListener('datos-actualizados', cargarDatos);
        };
    }, []);

    const ejecutarEliminacion = async () => {
        if (!usuarioAEliminar) return;

        try {
            await dbLocal.eliminaciones_pendientes.add({
                id: usuarioAEliminar.id,
                rol: usuarioAEliminar.rol,
                sync_status: 'pending'
            });

            setUsuarios(prevUsuarios => prevUsuarios.filter(u => u.id !== usuarioAEliminar.id));
            setUsuarioAEliminar(null);

            if (navigator.onLine) {
                await sincronizarEliminaciones();
            }
        } catch (error) {
            console.error("Error al encolar eliminación:", error);
        }
    };

    const manejarEdicionOptimista = (usuarioActualizado) => {
        setUsuarios(prevUsuarios => 
            procesarUsuarios(prevUsuarios.map(u => u.id === usuarioActualizado.id ? usuarioActualizado : u))
        );
    };

    const manejarCreacionOptimista = (nuevoUsuario) => {
        setUsuarios(prevUsuarios => procesarUsuarios([...prevUsuarios, nuevoUsuario]));
    };

    const usuariosFiltrados = usuarios.filter(usuario => {
        const coincideBusqueda = usuario.nombre_completo.toLowerCase().includes(busqueda.toLowerCase()) ||
            usuario.email.toLowerCase().includes(busqueda.toLowerCase());
        const coincideRol = filtroRol === '' || usuario.rol === filtroRol;

        return coincideBusqueda && coincideRol;
    });

    const colorRol = (rol) => {
        switch (rol) {
            case 'admin': return 'bg-purple-100 text-purple-700 border-purple-200';
            case 'docente': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'representante': return 'bg-orange-100 text-orange-700 border-orange-200';
            case 'estudiante': return 'bg-blue-100 text-blue-700 border-blue-200';
            default: return 'bg-slate-100 text-slate-700 border-slate-200';
        }
    };

    return (
        <div className="p-4 sm:p-8 animate-fade-in">

            <div className="mb-6 sm:mb-8">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Gestión Centralizada</h1>
                <p className="text-slate-500 text-xs sm:text-sm mt-1">Resumen general de la institución</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6 mb-6 sm:mb-8">
                <MetricCard titulo="Alumnos Totales" valor={metricas.alumnos} icono="👨‍🎓" colorTexto="text-blue-600" />
                <MetricCard titulo="Docentes Activos" valor={metricas.docentes} icono="👨‍🏫" colorTexto="text-emerald-600" />
                <MetricCard titulo="Representantes" valor={metricas.representantes} icono="👨‍👩‍👦" colorTexto="text-purple-600" />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 sm:border-slate-100 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 bg-white">
                    <h2 className="font-bold text-base sm:text-lg text-slate-700 mb-4">Directorio General de Usuarios</h2>

                    <div className="bg-[#fcfdfd] p-3 rounded-xl flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between border border-blue-50">

                        <div className="relative w-full lg:max-w-md">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                                </svg>
                            </span>
                            <input
                                type="text"
                                placeholder="Buscar por nombre o correo..."
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500 text-sm bg-white"
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center w-full lg:w-auto">
                            <select
                                value={filtroRol}
                                onChange={(e) => setFiltroRol(e.target.value)}
                                className="w-full sm:w-auto border border-slate-200 rounded-lg px-4 py-2.5 bg-white text-slate-600 text-sm cursor-pointer outline-none focus:border-blue-500 shadow-sm"
                            >
                                <option value="">Todos los Roles</option>
                                <option value="estudiante">Estudiante</option>
                                <option value="docente">Docente</option>
                                <option value="representante">Representante</option>
                                <option value="admin">Administrador</option>
                            </select>

                            <button
                                onClick={() => setModalAbierto(true)}
                                className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                                </svg>
                                <span>Nuevo Usuario</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 text-sm whitespace-nowrap">
                                <th className="p-4 font-medium">Nombre Completo</th>
                                <th className="p-4 font-medium">Correo Electrónico</th>
                                <th className="p-4 font-medium">Rol del Sistema</th>
                                <th className="p-4 font-medium text-right pr-6">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm">
                            {usuariosFiltrados.map((usuario, index) => {
                                const esMiCuenta = usuario.id === usuarioLogueado?.id;

                                return (
                                    <tr 
                                        key={usuario.id} 
                                        className={`border-b transition-colors ${
                                            esMiCuenta 
                                            ? 'bg-amber-50/60 border-amber-100 hover:bg-amber-100/60' 
                                            : 'border-slate-50 hover:bg-slate-50'
                                        }`}
                                    >
                                        <td className="p-4 flex items-center gap-3 whitespace-nowrap">
                                            <div className="w-9 h-9 rounded-full border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shadow-inner shrink-0">
                                                {usuario.foto_perfil ? (
                                                    <img src={usuario.foto_perfil} alt="Avatar" className="w-full h-full object-cover" />
                                                ) : (
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                                                    </svg>
                                                )}
                                            </div>
                                            <div className="flex-1 font-medium text-slate-800 flex items-center gap-2">
                                                {usuario.nombre_completo}
                                                {esMiCuenta && (
                                                    <span className="text-[10px] uppercase font-bold bg-amber-200 text-amber-800 px-2 py-0.5 rounded-md shadow-sm">Tú</span>
                                                )}
                                            </div>
                                        </td>

                                        <td className="p-4 text-slate-500 whitespace-nowrap">
                                            {usuario.email === '---' || !usuario.email ? <span className="text-slate-300 font-bold tracking-widest">---</span> : usuario.email}
                                        </td>
                                        <td className="p-4 whitespace-nowrap">
                                            <span className={`px-3 py-1 rounded-full text-xs font-semibold border capitalize ${colorRol(usuario.rol)}`}>
                                                {usuario.rol}
                                            </span>
                                        </td>

                                        <td className="p-4 text-right pr-6 whitespace-nowrap">
                                            <div className="flex items-center gap-3 justify-end">
                                                
                                                {usuario.rol === 'estudiante' && (
                                                    <button 
                                                        onClick={() => setUsuarioAVincular(usuario)}
                                                        title="Gestionar Equipo de Apoyo"
                                                        className="text-slate-400 hover:text-purple-600 transition-colors p-1.5 rounded-lg hover:bg-purple-50 cursor-pointer"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244" />
                                                        </svg>
                                                    </button>
                                                )}

                                                <button
                                                    onClick={() => setUsuarioAEditar(usuario)}
                                                    title="Editar usuario"
                                                    className="text-slate-400 hover:text-blue-600 transition-colors p-1.5 rounded-lg hover:bg-blue-50 cursor-pointer"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                                                    </svg>
                                                </button>

                                                {!esMiCuenta && (
                                                    <button
                                                        onClick={() => setUsuarioAEliminar(usuario)}
                                                        title="Eliminar usuario"
                                                        className="text-slate-400 hover:text-red-600 transition-colors p-1.5 rounded-lg hover:bg-red-50 cursor-pointer"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                                        </svg>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}

                            {usuariosFiltrados.length === 0 && (
                                <tr>
                                    <td colSpan="4" className="p-8 text-center text-slate-400">
                                        No se encontraron usuarios que coincidan con la búsqueda.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <ModalNuevoUsuario 
                isOpen={modalAbierto} 
                onClose={() => setModalAbierto(false)}
                onOptimisticUpdate={manejarCreacionOptimista}
            />

            <ModalEditarUsuario 
                isOpen={!!usuarioAEditar} 
                onClose={() => setUsuarioAEditar(null)} 
                usuario={usuarioAEditar} 
                onOptimisticUpdate={manejarEdicionOptimista} 
            />

            <ModalVinculaciones
                isOpen={!!usuarioAVincular}
                onClose={() => setUsuarioAVincular(null)}
                alumno={usuarioAVincular}
                todosLosUsuarios={usuarios}
            />

            {usuarioAEliminar && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-2xl w-full max-w-sm p-5 sm:p-6 text-center shadow-2xl border border-slate-100 scale-in">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-4 border-8 border-white shadow-sm">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8 text-red-500">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                            </svg>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-800 mb-2">¿Eliminar Usuario?</h3>
                        <p className="text-slate-500 text-xs sm:text-sm mb-6">
                            Estás a punto de eliminar a <span className="font-bold text-slate-700">{usuarioAEliminar.nombre_completo}</span>. Esta acción es irreversible.
                        </p>
                        <div className="flex flex-col-reverse sm:flex-row gap-3 justify-center">
                            <button onClick={() => setUsuarioAEliminar(null)} className="px-5 py-2.5 text-sm font-medium text-slate-600 bg-slate-50 hover:bg-slate-100 rounded-xl w-full sm:flex-1 cursor-pointer transition-colors">Cancelar</button>
                            <button onClick={ejecutarEliminacion} className="px-5 py-2.5 text-sm font-medium text-white bg-red-500 hover:bg-red-600 rounded-xl w-full sm:flex-1 cursor-pointer transition-colors shadow-sm">Sí, Eliminar</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}