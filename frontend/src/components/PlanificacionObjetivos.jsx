// src/components/PlanificacionObjetivos.jsx
import { useState, useEffect, useContext } from 'react'; // <-- MODIFICADO: Añadido useContext
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { dbLocal } from '../config/dbLocal';
import { sincronizarObjetivos } from '../services/syncService';
import { AuthContext } from '../context/AuthContext'; // <-- AÑADIDO: Importamos el contexto de autenticación

export default function PlanificacionObjetivos({ alumnoId, docenteId }) {
    // --- NUEVO: Extraemos el usuario y verificamos si es representante ---
    const { usuario } = useContext(AuthContext);
    const esRepresentante = usuario?.rol === 'representante';

    const [objetivos, setObjetivos] = useState([]);
    const [nuevoTitulo, setNuevoTitulo] = useState('');

    // Cargar objetivos desde Dexie (Offline)
    useEffect(() => {
        const cargarObjetivos = async () => {
            try {
                const pendientes = await dbLocal.objetivos_pendientes
                    .where('alumno_id').equals(alumnoId)
                    .toArray();
                
                // OCULTAMOS LAS ELIMINADAS: Solo mostramos las que no digan 'eliminado'
                const activos = pendientes.filter(obj => obj.estado !== 'eliminado');
                
                // Ordenamos por la propiedad 'orden'
                const ordenados = activos.sort((a, b) => a.orden - b.orden);
                setObjetivos(ordenados);
            } catch (error) {
                console.error("Error cargando objetivos:", error);
            }
        };
        cargarObjetivos();
        window.addEventListener('objetivos-sincronizados', cargarObjetivos);
        return () => window.removeEventListener('objetivos-sincronizados', cargarObjetivos);
        
    }, [alumnoId]);

    // Función para crear un nuevo objetivo
    const manejarCreacion = async (e) => {
        e.preventDefault();
        if (esRepresentante) return; // <-- BLOQUEO DE SEGURIDAD

        if (!nuevoTitulo.trim()) return;

        const nuevoObjetivo = {
            id: crypto.randomUUID(),
            alumno_id: alumnoId,
            docente_id: docenteId,
            titulo: nuevoTitulo.trim(),
            estado: 'pendiente', // 'pendiente' o 'completado'
            orden: objetivos.length, // Se va al final de la lista
            sync_status: 'pending'
        };

        try {
            await dbLocal.objetivos_pendientes.add(nuevoObjetivo);
            setObjetivos([...objetivos, nuevoObjetivo]);
            setNuevoTitulo('');
            
            if (navigator.onLine) {
                await sincronizarObjetivos();
            }
        } catch (error) {
            console.error('Error al guardar objetivo:', error);
        }
    };

    // Función que se ejecuta al terminar de arrastrar y soltar
    const manejarDragEnd = async (result) => {
        if (esRepresentante) return; // <-- BLOQUEO DE SEGURIDAD
        if (!result.destination) return; // Si lo soltó fuera de la lista, no hace nada

        const items = Array.from(objetivos);
        // Sacamos el elemento de su posición original
        const [reorderedItem] = items.splice(result.source.index, 1);
        // Lo insertamos en su nueva posición
        items.splice(result.destination.index, 0, reorderedItem);

        // Actualizamos el número de 'orden' para todos los elementos
        const itemsActualizados = items.map((item, index) => ({
            ...item,
            orden: index,
            sync_status: 'pending' // Al moverlo, requiere sincronizarse de nuevo
        }));

        setObjetivos(itemsActualizados);

        // Guardamos el nuevo orden en Dexie
        try {
            await dbLocal.objetivos_pendientes.bulkPut(itemsActualizados);
            if (navigator.onLine) {
                await sincronizarObjetivos();
            }
        } catch (error) {
            console.error('Error actualizando el orden:', error);
        }
    };

    const toggleEstado = async (objetivo) => {
        if (esRepresentante) return; // <-- BLOQUEO DE SEGURIDAD

        const nuevoEstado = objetivo.estado === 'pendiente' ? 'completado' : 'pendiente';
        const itemActualizado = { ...objetivo, estado: nuevoEstado, sync_status: 'pending' };

        try {
            await dbLocal.objetivos_pendientes.put(itemActualizado);
            setObjetivos(objetivos.map(obj => obj.id === objetivo.id ? itemActualizado : obj));
            if (navigator.onLine) {
                await sincronizarObjetivos();
            }
        } catch (error) {
            console.error('Error al cambiar estado:', error);
        }
    };

    const manejarEliminacion = async (idObjetivo) => {
        if (esRepresentante) return; // <-- BLOQUEO DE SEGURIDAD

        try {
            // 1. Buscamos el objetivo que el usuario quiere borrar
            const objetivoAEliminar = objetivos.find(obj => obj.id === idObjetivo);
            if (!objetivoAEliminar) return;

            // 2. Le ponemos la etiqueta de 'eliminado' y avisamos que necesita sincronizarse
            const actualizado = { ...objetivoAEliminar, estado: 'eliminado', sync_status: 'pending' };
            await dbLocal.objetivos_pendientes.put(actualizado);

            // 3. Lo quitamos visualmente de la lista de React al instante
            setObjetivos(objetivos.filter(obj => obj.id !== idObjetivo));

            // 4. Despertamos al vigilante para que le avise a MySQL
            if (navigator.onLine) {
                await sincronizarObjetivos();
            }
        } catch (error) {
            console.error('Error al eliminar el objetivo:', error);
        }
    };

    return (
        <div className="flex flex-col space-y-6 pb-10">
            
            {/* FORMULARIO DE CREACIÓN (OCULTO SI ES REPRESENTANTE) */}
            {!esRepresentante && (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm shrink-0">
                    <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-blue-600">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                        </svg>
                        Añadir Nuevo Objetivo
                    </h3>
                    <form onSubmit={manejarCreacion} className="flex gap-3">
                        <input
                            type="text"
                            value={nuevoTitulo}
                            onChange={(e) => setNuevoTitulo(e.target.value)}
                            placeholder="Ej: Mantener contacto visual por 5 segundos..."
                            className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                        />
                        <button
                            type="submit"
                            disabled={!nuevoTitulo.trim()}
                            className="px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-sm disabled:bg-slate-300 disabled:cursor-not-allowed"
                        >
                            Añadir
                        </button>
                    </form>
                </div>
            )}

            {/* LISTA DRAG AND DROP */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-sm font-bold text-slate-700 mb-6 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-blue-600">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 12h16.5m-16.5 3.75h16.5M3.75 19.5h16.5M5.625 4.5h12.75a1.875 1.875 0 0 1 0 3.75H5.625a1.875 1.875 0 0 1 0-3.75Z" />
                    </svg>
                    Planificación y Rutinas
                </h3>

                {objetivos.length === 0 ? (
                    <div className="text-center py-10 text-slate-400 text-sm border-2 border-dashed border-slate-100 rounded-xl">
                        {esRepresentante ? "El docente aún no ha planificado objetivos pedagógicos." : "No hay objetivos planificados. Añade el primero arriba."}
                    </div>
                ) : (
                    // --- NUEVO: Desactivamos el Drag & Drop en la librería pasando isDragDisabled ---
                    <DragDropContext onDragEnd={manejarDragEnd}>
                        <Droppable droppableId="lista-objetivos">
                            {(provided) => (
                                <ul 
                                    {...provided.droppableProps} 
                                    ref={provided.innerRef}
                                    className="space-y-3"
                                >
                                    {objetivos.map((objetivo, index) => (
                                        <Draggable key={objetivo.id} draggableId={objetivo.id} index={index} isDragDisabled={esRepresentante}>
                                            {(provided, snapshot) => (
                                                <li
                                                    ref={provided.innerRef}
                                                    {...provided.draggableProps}
                                                    className={`flex items-center gap-4 p-4 rounded-xl border transition-colors transition-shadow duration-200 ${
                                                        snapshot.isDragging 
                                                            ? 'bg-blue-50 border-blue-300 shadow-lg scale-[1.02] z-50' 
                                                            : 'bg-white border-slate-200 shadow-sm'
                                                    } ${!esRepresentante ? 'hover:border-slate-300' : ''} ${objetivo.estado === 'completado' ? 'opacity-60' : ''}`}
                                                >
                                                    {/* Botón para arrastrar (Handle) - OCULTO SI ES REPRESENTANTE */}
                                                    {!esRepresentante && (
                                                        <div 
                                                            {...provided.dragHandleProps}
                                                            className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 p-1"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" /></svg>
                                                        </div>
                                                    )}

                                                    {/* Checkbox de completado - BLOQUEADO SI ES REPRESENTANTE */}
                                                    <button 
                                                        onClick={() => !esRepresentante && toggleEstado(objetivo)}
                                                        disabled={esRepresentante}
                                                        className={`w-6 h-6 rounded-md flex items-center justify-center border-2 transition-colors shrink-0 ${
                                                            objetivo.estado === 'completado' 
                                                                ? 'bg-emerald-500 border-emerald-500 text-white' 
                                                                : `bg-slate-50 border-slate-300 text-transparent ${!esRepresentante ? 'hover:border-blue-500 cursor-pointer' : 'cursor-default'}`
                                                        }`}
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" /></svg>
                                                    </button>

                                                    {/* Título del objetivo */}
                                                    <span className={`flex-1 text-sm font-medium transition-all ${objetivo.estado === 'completado' ? 'line-through text-slate-400' : 'text-slate-700'}`}>
                                                        {objetivo.titulo}
                                                    </span>

                                                    {/* Contenedor derecho: Nube + Botón de Eliminar */}
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        
                                                        {/* Icono de sincronización */}
                                                        {objetivo.sync_status === 'pending' && (
                                                            <span className="text-amber-500 text-xs" title="Pendiente por subir">☁️</span>
                                                        )}

                                                        {/* Botón de Eliminar - OCULTO SI ES REPRESENTANTE */}
                                                        {!esRepresentante && (
                                                            <button 
                                                                onClick={() => manejarEliminacion(objetivo.id)}
                                                                className="text-slate-300 hover:text-red-500 transition-colors p-1.5 rounded-full hover:bg-red-50"
                                                                title="Eliminar tarea"
                                                            >
                                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                                                                </svg>
                                                            </button>
                                                        )}
                                                        
                                                    </div>
                                                </li>
                                            )}
                                        </Draggable>
                                    ))}
                                    {provided.placeholder}
                                </ul>
                            )}
                        </Droppable>
                    </DragDropContext>
                )}
            </div>
        </div>
    );
}