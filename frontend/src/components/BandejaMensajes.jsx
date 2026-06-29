// src/components/BandejaMensajes.jsx
import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { dbLocal } from '../config/dbLocal';
import { AuthContext } from '../context/AuthContext';

export default function BandejaMensajes() {
    const { usuario } = useContext(AuthContext);
    const [mensajesNoLeidos, setMensajesNoLeidos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        if (!usuario) return;

        const cargarBandeja = async () => {
            try {
                const todosMensajes = await dbLocal.mensajes_pendientes.toArray();

                // 1. Buscamos mis "tickets" de mensajes no leídos
                const misLecturas = await dbLocal.lecturas_cache
                    .where('usuario_id').equals(usuario.id)
                    .toArray();

                const setNoLeidosIds = new Set(misLecturas.map(l => l.mensaje_id));

                // 2. Filtramos: Solo pasan los mensajes cuyo ID esté en mis tickets
                const entrantes = todosMensajes.filter(m => {
                    if (m.emisor_id === usuario.id) return false;
                    return setNoLeidosIds.has(m.id);
                });

                // 3. Traemos a los emisores (usuarios)
                const todosLosUsuarios = await dbLocal.usuarios_pendientes.toArray();
                
                // 4. NUEVO: Traemos la lista de alumnos asignados a este usuario
                let listaAlumnos = [];
                const cacheAlumnos = await dbLocal.docente_alumnos_cache.get(usuario.id);
                if (cacheAlumnos && cacheAlumnos.lista) {
                    listaAlumnos = cacheAlumnos.lista;
                }

                const conDatos = entrantes.map(msg => {
                    // Buscamos al emisor en la tabla de usuarios
                    const emisorInfo = todosLosUsuarios.find(u => u.id === msg.emisor_id);
                    
                    // BUSCAMOS AL ALUMNO EN LA TABLA DE ALUMNOS (La clave del éxito)
                    const alumnoInfo = listaAlumnos.find(a => a.id === msg.alumno_id);

                    return {
                        ...msg,
                        // Le damos prioridad a la búsqueda local, si falla, usamos el del mensaje
                        nombre_alumno: alumnoInfo?.nombre_completo || msg.alumno_nombre || 'Alumno Desconocido',

                        nombre_emisor: emisorInfo?.nombre_completo || msg.emisor_nombre || 'Usuario Desconocido',
                        foto_emisor: emisorInfo?.foto_perfil || null,
                        rol_emisor: emisorInfo?.rol || msg.emisor_rol || 'Rol Desconocido'
                    };
                });
                
                const ordenados = conDatos.sort((a, b) => new Date(b.fecha_hora) - new Date(a.fecha_hora));
                setMensajesNoLeidos(ordenados);
            } catch (error) {
                console.error("Error al cargar la bandeja:", error);
            } finally {
                setCargando(false);
            }
        };

        cargarBandeja();
        window.addEventListener('mensajes-sincronizados', cargarBandeja);
        window.addEventListener('lecturas-sincronizadas', cargarBandeja);

        return () => {
            window.removeEventListener('mensajes-sincronizados', cargarBandeja);
            window.removeEventListener('lecturas-sincronizadas', cargarBandeja);
        }
    }, [usuario]);

    const formatearFecha = (fechaIso) => {
        if (!fechaIso) return '';
        return new Date(fechaIso).toLocaleString('es-ES', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        });
    };

    const abrirChat = (alumnoId) => {
        navigate(`/alumno/${alumnoId}`, { state: { pestañaInicial: 'mensajes' } });
    };

    return (
        <div className="p-4 sm:p-8 max-w-5xl mx-auto w-full h-full flex flex-col animate-fade-in">

            <div className="mb-6 sm:mb-8 shrink-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 flex items-center gap-2 sm:gap-3">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 sm:h-8 sm:w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    Bandeja de Entrada
                </h1>
                <p className="text-slate-500 mt-1 sm:mt-2 text-sm sm:text-base">Tienes <span className="font-bold text-blue-600">{mensajesNoLeidos.length}</span> mensajes sin leer de tu equipo de apoyo.</p>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 sm:pr-2 pb-10">
                {cargando ? (
                    <div className="flex-1 flex items-center justify-center text-slate-400 h-full text-sm sm:text-base">Cargando mensajes...</div>
                ) : mensajesNoLeidos.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm h-full flex flex-col items-center justify-center text-center p-6 sm:p-10 mx-1 sm:mx-0">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 bg-slate-50 rounded-full flex items-center justify-center text-slate-300 mb-4 shadow-inner">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 sm:w-10 sm:h-10"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-slate-700">¡Bandeja al día!</h3>
                        <p className="text-slate-500 mt-1 sm:mt-2 text-xs sm:text-sm">Has respondido a todos los mensajes pendientes.</p>
                    </div>
                ) : (
                    <div className="flex flex-col gap-3 sm:gap-4">
                        {mensajesNoLeidos.map((msg) => (
                            <div
                                key={msg.id}
                                onClick={() => abrirChat(msg.alumno_id)}
                                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 hover:border-blue-300 hover:shadow-md hover:shadow-blue-50 transition-all cursor-pointer group flex items-start gap-3 sm:gap-5 relative"
                            >
                                {/* Marcador lateral azul */}
                                <div className="absolute left-0 top-5 bottom-5 sm:top-6 sm:bottom-6 w-1 sm:w-1.5 bg-blue-600 rounded-r-full shadow-[0_0_8px_rgba(37,99,235,0.5)]"></div>

                                {/* Avatar Emisor */}
                                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-slate-100 shrink-0 overflow-hidden border border-slate-200 flex items-center justify-center shadow-sm">
                                    {msg.foto_emisor ? (
                                        <img src={msg.foto_emisor} alt="Avatar" className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-slate-400 font-bold text-base sm:text-lg uppercase">
                                            {msg.nombre_emisor ? msg.nombre_emisor.charAt(0) : 'U'}
                                        </span>
                                    )}
                                </div>

                                {/* Cuerpo del Mensaje */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4 mb-1">
                                        <h4 className="text-sm sm:text-base font-bold text-slate-800 truncate">
                                            {msg.nombre_emisor}
                                        </h4>
                                        <span className="text-[10px] sm:text-xs font-bold text-slate-500 shrink-0 bg-slate-50 border border-slate-100 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full w-max">
                                            {formatearFecha(msg.fecha_hora)}
                                        </span>
                                    </div>

                                    <p className="text-[10px] sm:text-[11px] font-bold text-blue-600 uppercase tracking-wider mb-1.5 sm:mb-2 truncate">
                                        {msg.rol_emisor} de {msg.nombre_alumno}
                                    </p>

                                    <p className="text-slate-600 text-xs sm:text-sm line-clamp-2 pr-2 sm:pr-12 leading-relaxed">
                                        {msg.contenido}
                                    </p>
                                </div>

                                {/* Icono de Acción (Flecha) */}
                                <div className="shrink-0 text-slate-300 group-hover:text-blue-600 transition-colors self-center sm:self-start sm:mt-4 bg-slate-50 group-hover:bg-blue-50 p-1.5 sm:p-2 rounded-full">
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 sm:w-5 sm:h-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                                    </svg>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}