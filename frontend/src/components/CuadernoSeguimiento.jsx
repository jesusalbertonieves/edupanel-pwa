// src/components/CuadernoSeguimiento.jsx
import { useState, useEffect, useContext } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarReportes } from '../services/syncService';
import { AuthContext } from '../context/AuthContext'; // <-- IMPORTAMOS EL CONTEXTO

export default function CuadernoSeguimiento({ alumnoId }) { // <-- Ya no necesitamos recibir docenteId como prop
    const { usuario } = useContext(AuthContext); // <-- Extraemos al usuario activo
    const [contenido, setContenido] = useState('');
    const [categoria, setCategoria] = useState('Informativo'); 
    const [registros, setRegistros] = useState([]);
    const [cargando, setCargando] = useState(false);

    useEffect(() => {
        const cargarHistorial = async () => {
            try {
                const pendientes = await dbLocal.reportes_pendientes
                    .where('alumno_id').equals(alumnoId)
                    .toArray();
                
                const pendientesOrdenados = pendientes.sort((a, b) => {
                    const fechaA = new Date(a.fecha_hora || a.fecha_hora_local);
                    const fechaB = new Date(b.fecha_hora || b.fecha_hora_local);
                    return fechaB - fechaA;
                });
                
                setRegistros(pendientesOrdenados);
            } catch (error) {
                console.error("Error cargando historial local:", error);
            }
        };

        cargarHistorial();

        window.addEventListener('reportes-sincronizados', cargarHistorial);
        return () => window.removeEventListener('reportes-sincronizados', cargarHistorial);
    }, [alumnoId]);

    const manejarEnvio = async (e) => {
        e.preventDefault();
        if (!contenido.trim() || !usuario) return; // <-- Aseguramos que haya usuario

        setCargando(true);

        const nuevoRegistro = {
            id: crypto.randomUUID(),
            alumno_id: alumnoId,
            autor_id: usuario.id, // <-- Usamos el ID del contexto
            autor_nombre: usuario.nombre_completo, // <-- Guardamos su nombre
            autor_rol: usuario.rol, // <-- Guardamos su rol
            tipo_reporte: 'seguimiento',
            categoria_reporte: categoria, 
            contenido: contenido.trim(),
            fecha_hora_local: new Date().toISOString(), 
            fecha_hora: new Date().toISOString(),       
            sync_status: 'pending'
        };

        try {
            await dbLocal.reportes_pendientes.add(nuevoRegistro);
            setRegistros(prevRegistros => [nuevoRegistro, ...prevRegistros]);
            
            setContenido('');
            setCategoria('Informativo');

            if (navigator.onLine) {
                await sincronizarReportes(); 
            }
        } catch (error) {
            console.error('Error al guardar el reporte:', error);
        } finally {
            setCargando(false);
        }
    };

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return 'Fecha no disponible'; 
        const fecha = new Date(fechaIso);
        if (isNaN(fecha.getTime())) return 'Fecha inválida'; 
        
        return fecha.toLocaleString('es-ES', { 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit' 
        });
    };

    const colorCategoria = (cat) => {
        switch (cat) {
            case 'Positivo': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'Alerta': return 'bg-red-100 text-red-700 border-red-200';
            case 'Informativo':
            default: return 'bg-blue-100 text-blue-700 border-blue-200';
        }
    };

    // Función para capitalizar la primera letra del rol (ej: "docente" -> "Docente")
    const formatearRol = (rol) => {
        if (!rol) return '';
        return rol.charAt(0).toUpperCase() + rol.slice(1);
    };

    return (
        <div className="flex flex-col space-y-6 pb-10">
            
            {/* ZONA DE REDACCIÓN */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm shrink-0">
                <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-blue-600">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                    </svg>
                    Nuevo Registro
                </h3>
                
                <form onSubmit={manejarEnvio} className="space-y-4">
                    <div className="w-full sm:w-1/3">
                        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wide">Clasificación</label>
                        <select 
                            value={categoria}
                            onChange={(e) => setCategoria(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-blue-500 transition-colors cursor-pointer"
                        >
                            <option value="Informativo">📘 Reporte Informativo</option>
                            <option value="Positivo">⭐ Reporte Positivo</option>
                            <option value="Alerta">🚨 Alerta</option>
                        </select>
                    </div>

                    <textarea
                        value={contenido}
                        onChange={(e) => setContenido(e.target.value)}
                        placeholder="Describe el comportamiento, actividades o incidentes relevantes de hoy..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-none transition-all"
                        rows="3"
                        required
                    ></textarea>
                    
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={cargando || !contenido.trim()}
                            className={`px-6 py-2.5 rounded-xl text-sm font-bold text-white transition-all shadow-sm flex items-center gap-2 ${cargando || !contenido.trim() ? 'bg-slate-300 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5'}`}
                        >
                            {cargando ? 'Guardando...' : 'Guardar en Cuaderno'}
                        </button>
                    </div>
                </form>
            </div>

            {/* TIMELINE HISTORIAL */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-sm font-bold text-slate-700 mb-6 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-blue-600">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                    </svg>
                    Historial de Seguimiento
                </h3>

                {registros.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-sm border-2 border-dashed border-slate-100 rounded-xl">
                        No hay registros en el cuaderno aún. Escribe el primero arriba.
                    </div>
                ) : (
                    <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:ml-[22px] md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent">
                        
                        {registros.map((registro) => {
                            // Validamos si el que lo escribió soy yo (el usuario activo)
                            const soyAutor = usuario?.id === registro.autor_id;
                            
                            // Determinamos qué mostrar en la firma
                            const firmaNombre = registro.autor_nombre || 'Usuario Desconocido';
                            const firmaRol = registro.autor_rol ? formatearRol(registro.autor_rol) : 'Admin';

                            return (
                                <div key={registro.id} className="relative flex items-start justify-between md:justify-normal md:odd:flex-row-reverse group animate-fade-in">
                                    
                                    <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10 ${soyAutor ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600'}`}>
                                        {registro.sync_status === 'pending' ? (
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                                        ) : (
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                                        )}
                                    </div>
                                    
                                    <div className={`w-[calc(100%-3rem)] md:w-[calc(50%-2.5rem)] bg-white p-5 rounded-2xl border shadow-sm group-hover:shadow-md transition-shadow ${soyAutor ? 'border-blue-200' : 'border-slate-200'}`}>
                                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                            <div className="flex items-center gap-2">
                                                {/* --- LA FIRMA DINÁMICA --- */}
                                                <span className={`text-xs font-bold px-2 py-1 rounded-md border ${soyAutor ? 'text-blue-700 bg-blue-50 border-blue-200' : 'text-slate-600 bg-slate-100 border-slate-200'}`}>
                                                    {soyAutor ? 'Tú' : firmaNombre} ({firmaRol})
                                                </span>
                                                
                                                <span className={`text-xs font-bold px-2 py-1 rounded-md border ${colorCategoria(registro.categoria_reporte)}`}>
                                                    {registro.categoria_reporte || 'Informativo'}
                                                </span>
                                            </div>
                                            
                                            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                                                {formatearFecha(registro.fecha_hora || registro.fecha_hora_local)}
                                                {registro.sync_status === 'pending' && <span className="text-amber-500" title="Pendiente por subir">☁️</span>}
                                            </div>
                                        </div>
                                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                                            {registro.contenido}
                                        </p>
                                    </div>

                                </div>
                            );
                        })}

                    </div>
                )}
            </div>

        </div>
    );
}