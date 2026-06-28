// src/components/Mensajeria.jsx
import { useState, useEffect, useRef } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarMensajes, sincronizarLecturas } from '../services/syncService'; // <-- Importamos sincronizarLecturas

export default function Mensajeria({ alumnoId, usuarioActivo }) {
    const [mensajes, setMensajes] = useState([]);
    const [nuevoMensaje, setNuevoMensaje] = useState('');
    const finalDelChatRef = useRef(null);

    const hacerScrollAbajo = () => {
        finalDelChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    };

    const cargarMensajes = async () => {
        try {
            const pendientes = await dbLocal.mensajes_pendientes
                .where('alumno_id').equals(alumnoId)
                .toArray();
            
            // 1. Traemos mi registro de lecturas
            const misLecturas = await dbLocal.lecturas_cache
                .where('usuario_id').equals(usuarioActivo.id)
                .toArray();
            
            const setNoLeidosIds = new Set(misLecturas.map(l => l.mensaje_id));

            const noLeidos = pendientes.filter(m => {
                if (m.emisor_id === usuarioActivo.id) return false;
                // Si el ID está en la tabla, significa que es Nuevo/No leído
                return setNoLeidosIds.has(m.id);
            });

            if (noLeidos.length > 0) {
                // CORRECCIÓN: Filtramos exactamente los mensajes que acabamos de leer en ESTE chat
                const idsMensajesLeidosAhorita = new Set(noLeidos.map(m => m.id));

                const idsParaEliminarLocal = misLecturas
                    .filter(l => idsMensajesLeidosAhorita.has(l.mensaje_id))
                    .map(l => l.idLocal);

                if (idsParaEliminarLocal.length > 0) {
                    await dbLocal.lecturas_cache.bulkDelete(idsParaEliminarLocal);
                }

                // Encolo las confirmaciones para enviarlas al backend y que las destruya allá
                const lecturasParaSincronizar = noLeidos.map(m => ({
                    mensaje_id: m.id,
                    usuario_id: usuarioActivo.id,
                    sync_status: 'pending'
                }));
                
                await dbLocal.lecturas_pendientes.bulkAdd(lecturasParaSincronizar);
                
                // Disparamos el evento para que BandejaMensajes se entere AL INSTANTE
                window.dispatchEvent(new Event('lecturas-sincronizadas'));

                if (navigator.onLine) {
                    await sincronizarLecturas();
                }
            }

            const ordenados = pendientes.sort((a, b) => new Date(a.fecha_hora) - new Date(b.fecha_hora));
            setMensajes(ordenados);

            setTimeout(hacerScrollAbajo, 100);
        } catch (error) {
            console.error("Error cargando mensajes:", error);
        }
    };

    useEffect(() => {
        cargarMensajes();
        window.addEventListener('mensajes-sincronizados', cargarMensajes);
        return () => window.removeEventListener('mensajes-sincronizados', cargarMensajes);
    }, [alumnoId]);

    const manejarEnvio = async (e) => {
        e.preventDefault();
        if (!nuevoMensaje.trim() || !usuarioActivo) return;

        const mensaje = {
            id: crypto.randomUUID(),
            alumno_id: alumnoId,
            emisor_id: usuarioActivo.id,
            emisor_nombre: usuarioActivo.nombre_completo,
            emisor_rol: usuarioActivo.rol,
            contenido: nuevoMensaje.trim(),
            fecha_hora: new Date().toISOString(),
            sync_status: 'pending' // Quitamos 'leido: false' de aquí, el backend creará el pivote
        };

        try {
            await dbLocal.mensajes_pendientes.add(mensaje);
            setMensajes(prev => [...prev, mensaje]);
            setNuevoMensaje('');

            setTimeout(hacerScrollAbajo, 50);

            if (navigator.onLine) {
                await sincronizarMensajes();
            }
        } catch (error) {
            console.error('Error al enviar mensaje:', error);
        }
    };

    const formatearHora = (fechaIso) => {
        return new Date(fechaIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const formatearRol = (rol) => {
        if (!rol) return '';
        return rol.charAt(0).toUpperCase() + rol.slice(1);
    };

    return (
        <div className="flex flex-col bg-white border-t border-x border-slate-200 rounded-t-2xl shadow-sm h-full">
            <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 bg-slate-50/30 min-h-0 rounded-t-2xl">
                {mensajes.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-sm border-2 border-dashed border-slate-200 rounded-xl mt-auto mb-auto">
                        Aún no hay mensajes. Inicia la conversación.
                    </div>
                ) : (
                    mensajes.map((msg) => {
                        const soyYo = msg.emisor_id === usuarioActivo.id;
                        
                        const firmaNombre = msg.emisor_nombre || 'Usuario Desconocido';
                        const firmaRol = msg.emisor_rol ? formatearRol(msg.emisor_rol) : '';

                        return (
                            <div key={msg.id} className={`flex flex-col ${soyYo ? 'items-end' : 'items-start'}`}>
                                <div 
                                    className={`relative max-w-[80%] px-5 py-3 rounded-2xl text-sm ${
                                        soyYo 
                                            ? 'bg-blue-50 border border-blue-200 text-slate-700 rounded-br-sm shadow-sm' 
                                            : 'bg-white border border-slate-200 text-slate-700 rounded-bl-sm shadow-sm'
                                    }`}
                                >
                                    {!soyYo && (
                                        <div className="text-[13px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                                            <span className="text-blue-700">{firmaNombre}</span>
                                            {firmaRol && <span className="font-normal">({firmaRol})</span>}
                                        </div>
                                    )}

                                    <p className="whitespace-pre-wrap leading-relaxed">{msg.contenido}</p>
                                    
                                    <div className={`flex items-center gap-1.5 mt-2 text-[10px] font-bold justify-end ${soyYo ? 'text-blue-400' : 'text-slate-400'}`}>
                                        <span>{formatearHora(msg.fecha_hora)}</span>
                                        {soyYo && msg.sync_status === 'pending' && <span title="Pendiente de enviar">☁️</span>}
                                        {soyYo && msg.sync_status === 'synced' && <span title="Enviado">✔️</span>}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
                <div ref={finalDelChatRef} className="h-1 shrink-0" />
            </div>

            <div className="bg-white p-5 border-t border-slate-200 shrink-0 w-full">
                <form onSubmit={manejarEnvio} className="flex gap-3">
                    <input
                        type="text"
                        value={nuevoMensaje}
                        onChange={(e) => setNuevoMensaje(e.target.value)}
                        placeholder="Escribe un mensaje..."
                        className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-50 transition-all"
                        autoComplete="off"
                    />
                    <button
                        type="submit"
                        disabled={!nuevoMensaje.trim()}
                        className="px-6 py-3 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm disabled:bg-slate-300 disabled:shadow-none shrink-0"
                    >
                        Enviar
                    </button>
                </form>
            </div>
        </div>
    );
}