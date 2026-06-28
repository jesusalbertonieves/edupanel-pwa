// src/pages/PortalFamiliar.jsx
import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { dbLocal } from '../config/dbLocal';

export default function PortalFamiliar() {
    const { usuario } = useContext(AuthContext);
    const [misHijos, setMisHijos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        if (!usuario) return;

        const cargarHijos = async () => {
            try {
                setCargando(true);
                
                // 1. CARGA LOCAL INMEDIATA: Leemos el cajón unificado de Dexie
                const cache = await dbLocal.docente_alumnos_cache.get(usuario.id);
                if (cache && Array.isArray(cache.lista)) {
                    setMisHijos(cache.lista);
                }

                // 2. ACTUALIZACIÓN EN SEGUNDO PLANO (Solo si está online)
                if (navigator.onLine) {
                    const token = localStorage.getItem('token');
                    const response = await fetch(`http://localhost:3000/api/alumnos/representante/${usuario.id}`, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });

                    if (response.ok) {
                        const data = await response.json();
                        setMisHijos(data.datos || []);
                        
                        // Respaldamos los datos frescos en la base local
                        await dbLocal.docente_alumnos_cache.put({ 
                            docente_id: usuario.id, 
                            lista: data.datos || [] 
                        });
                    }
                }
            } catch (error) {
                console.error("Error al cargar los representados:", error);
            } finally {
                setCargando(false);
            }
        };

        cargarHijos();
        window.addEventListener('datos-actualizados', cargarHijos);
        return () => window.removeEventListener('datos-actualizados', cargarHijos);
    }, [usuario]);

    return (
        <div className="p-8 max-w-6xl mx-auto animate-fade-in">
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
                    <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center text-orange-600 shadow-sm">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                        </svg>
                    </div>
                    Portal Familiar
                </h1>
                <p className="text-slate-500 mt-2">Selecciona el expediente del estudiante que deseas consultar.</p>
            </div>

            {cargando ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-orange-600"></div>
                </div>
            ) : misHijos.length === 0 ? (
                <div className="bg-white border-2 border-dashed border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center text-center">
                    <h3 className="text-lg font-bold text-slate-700">No hay estudiantes vinculados</h3>
                    <p className="text-slate-500 mt-2 max-w-md">No tienes ningún estudiante asignado a tu cuenta actualmente. Por favor, comunícate con la institución educativa.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {misHijos.map(hijo => (
                        <div key={hijo.id} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden hover:shadow-md transition-shadow flex flex-col">
                            <div className="p-6 flex flex-col items-center border-b border-slate-100">
                                <div className="w-24 h-24 rounded-full bg-slate-100 border-4 border-white shadow-md overflow-hidden mb-4 relative">
                                    {hijo.foto_perfil ? (
                                        <img src={hijo.foto_perfil} alt={hijo.nombre_completo} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-slate-300 bg-slate-50">
                                            <span className="text-3xl font-bold uppercase">{hijo.nombre_completo.charAt(0)}</span>
                                        </div>
                                    )}
                                </div>
                                <h2 className="text-lg font-bold text-slate-800 text-center line-clamp-1">{hijo.nombre_completo}</h2>
                                <span className="text-xs font-bold text-orange-600 bg-orange-50 px-3 py-1 rounded-full mt-2 text-center line-clamp-1">
                                    {hijo.condicion_principal}
                                </span>
                            </div>
                            <div className="p-4 bg-slate-50/50 flex-1 flex flex-col justify-end">
                                <button 
                                    onClick={() => navigate(`/alumno/${hijo.id}`)}
                                    className="w-full py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-700 hover:bg-orange-50 hover:text-orange-600 hover:border-orange-200 transition-colors flex items-center justify-center gap-2"
                                >
                                    Ver Expediente
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}