// src/pages/GeneradorRutina.jsx
import { useState, useEffect, useContext, useRef } from 'react';
import { dbLocal } from '../config/dbLocal';
import { AuthContext } from '../context/AuthContext';
import { sincronizarRutina, sincronizarEliminaciones } from '../services/syncService';

const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const HORAS_OPCIONES = [0, 1, 2, 3, 4, 5];
const MINUTOS_OPCIONES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export default function GeneradorRutina({ alumnoId }) {
    const { usuario } = useContext(AuthContext);
    const esRepresentante = usuario?.rol === 'representante';

    const [actividades, setActividades] = useState([]);
    const [nuevoTexto, setNuevoTexto] = useState('');
    const [diaFormulario, setDiaFormulario] = useState('Lunes');
    const [duracionHoras, setDuracionHoras] = useState('0');
    const [duracionMinutos, setDuracionMinutos] = useState('45');
    const [diaVista, setDiaVista] = useState('Lunes');

    const dragItem = useRef();
    const dragOverItem = useRef();

    useEffect(() => {
        if (!usuario) return;
        
        const cargarRutina = async () => {
            let data = [];
            
            if (esRepresentante && alumnoId) {
                try {
                    const vinculacion = await dbLocal.vinculaciones_cache
                        .where('alumno_id')
                        .equals(alumnoId)
                        .first();

                    if (vinculacion && vinculacion.docente_id) {
                        data = await dbLocal.rutina_pendientes
                            .where('docente_id')
                            .equals(vinculacion.docente_id)
                            .toArray();
                    }
                } catch (error) {
                    console.error("Error consultando la vinculación del alumno:", error);
                }

            } else {
                data = await dbLocal.rutina_pendientes
                    .where('docente_id')
                    .equals(usuario.id)
                    .toArray();
            }
            
            setActividades(data);
        };
        
        cargarRutina();
    }, [usuario, esRepresentante, alumnoId]);

    const actividadesDelDia = actividades
        .filter(a => a.dia === diaVista)
        .sort((a, b) => a.orden - b.orden);

    const calcularTiempoTotal = () => {
        let totalMinutos = 0;
        actividadesDelDia.forEach(act => {
            if (act.duracion) {
                const [horas, minutos] = act.duracion.split(':').map(Number);
                totalMinutos += (horas * 60) + minutos;
            }
        });
        if (totalMinutos === 0) return '0 min';
        const horasFinales = Math.floor(totalMinutos / 60);
        const minutosFinales = totalMinutos % 60;
        if (horasFinales === 0) return `${minutosFinales} min`;
        if (minutosFinales === 0) return `${horasFinales} h`;
        return `${horasFinales}h ${minutosFinales}m`;
    };

    const agregarActividad = async (e) => {
        e.preventDefault();
        if (esRepresentante) return; 
        
        if (!nuevoTexto.trim() || (duracionHoras === '0' && duracionMinutos === '0')) {
            alert('Por favor, asigna una duración mayor a 0 minutos para la actividad.');
            return;
        }

        const cantidadEnEseDia = actividades.filter(a => a.dia === diaFormulario).length;
        const duracionEstandarizada = `${duracionHoras.padStart(2, '0')}:${duracionMinutos.padStart(2, '0')}`;

        const nueva = {
            id: crypto.randomUUID(),
            docente_id: usuario.id,
            dia: diaFormulario,
            texto: nuevoTexto.trim(),
            duracion: duracionEstandarizada,
            estado: 'pendiente',
            orden: cantidadEnEseDia, 
            sync_status: 'pending'
        };

        await dbLocal.rutina_pendientes.add(nueva);
        setActividades([...actividades, nueva]);
        setNuevoTexto('');
        setDuracionHoras('0');
        setDuracionMinutos('45');
        setDiaVista(diaFormulario);

        if (navigator.onLine) await sincronizarRutina();
    };

    const eliminarActividad = async (idLocal, idReal) => {
        if (esRepresentante) return; 
        await dbLocal.rutina_pendientes.delete(idLocal);
        await dbLocal.eliminaciones_pendientes.add({
            id: idReal,
            rol: 'rutina_docente', 
            sync_status: 'pending'
        });
        setActividades(actividades.filter(a => a.id !== idReal));
        if (navigator.onLine) await sincronizarEliminaciones();
    };

    const alternarEstado = async (actividad) => {
        if (esRepresentante) return; 
        const nuevoEstado = actividad.estado === 'pendiente' ? 'completada' : 'pendiente';
        await dbLocal.rutina_pendientes.update(actividad.idLocal, { estado: nuevoEstado, sync_status: 'pending' });
        setActividades(actividades.map(a => a.id === actividad.id ? { ...a, estado: nuevoEstado } : a));
        if (navigator.onLine) await sincronizarRutina();
    };

    const dragStart = (e, position) => {
        if (esRepresentante) return;
        dragItem.current = position;
        e.dataTransfer.effectAllowed = "move";
        setTimeout(() => e.target.classList.add('opacity-50'), 0);
    };

    const dragEnter = (e, position) => {
        if (esRepresentante) return;
        dragOverItem.current = position;
        e.preventDefault(); 
    };

    const dragEnd = (e) => {
        if (esRepresentante) return;
        e.target.classList.remove('opacity-50');
    };

    const drop = async (e) => {
        e.preventDefault();
        if (esRepresentante) return; 

        const copyListItems = [...actividadesDelDia]; 
        const dragItemContent = copyListItems[dragItem.current];
        copyListItems.splice(dragItem.current, 1);
        copyListItems.splice(dragOverItem.current, 0, dragItemContent);
        dragItem.current = null;
        dragOverItem.current = null;

        const listaActualizada = copyListItems.map((item, index) => ({
            ...item,
            orden: index,
            sync_status: 'pending'
        }));

        const otrasActividades = actividades.filter(a => a.dia !== diaVista);
        setActividades([...otrasActividades, ...listaActualizada]);
        await dbLocal.rutina_pendientes.bulkPut(listaActualizada);
        if (navigator.onLine) await sincronizarRutina();
    };

    const formatearDuracionVisual = (tiempoStr) => {
        if (!tiempoStr) return '';
        const [h, m] = tiempoStr.split(':');
        const horas = parseInt(h, 10);
        const minutes = parseInt(m, 10);
        if (horas === 0) return `${minutes} min`;
        if (minutes === 0) return `${horas} h`;
        return `${horas}h ${minutes}m`;
    };

    return (
        <div className="w-full p-2 sm:p-8 h-full flex flex-col animate-fade-in">
            {!alumnoId && (
                <div className="mb-4 sm:mb-8 shrink-0 px-2 sm:px-0">
                    <h1 className="text-xl sm:text-3xl font-bold text-slate-800 flex items-center gap-2 sm:gap-3">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600 shadow-sm shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 sm:w-6 sm:h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75M8.25 21h6" />
                            </svg>
                        </div>
                        Planificador Semanal
                    </h1>
                </div>
            )}

            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex-1 flex flex-col overflow-hidden">
                {!esRepresentante && (
                    <div className="p-3 sm:p-6 border-b border-slate-100 bg-slate-50/50 shrink-0">
                        {/* FORMULARIO SÚPER COMPACTO */}
                        <form onSubmit={agregarActividad} className="flex flex-col gap-3 sm:gap-4">
                            <div className="flex flex-col xl:flex-row gap-3">
                                
                                <div className="flex-1">
                                    <label className="block text-[10px] sm:text-xs font-bold text-slate-500 mb-1 uppercase tracking-wide">Actividad</label>
                                    <input
                                        type="text"
                                        value={nuevoTexto}
                                        onChange={(e) => setNuevoTexto(e.target.value)}
                                        placeholder="Ej: Clase de Matemáticas"
                                        required
                                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm"
                                    />
                                </div>
                                
                                <div className="grid grid-cols-3 gap-2">
                                    <div>
                                        <label className="block text-[10px] sm:text-xs font-bold text-slate-500 mb-1 uppercase tracking-wide">Horas</label>
                                        <select
                                            value={duracionHoras}
                                            onChange={(e) => setDuracionHoras(e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm cursor-pointer appearance-none text-center"
                                        >
                                            {HORAS_OPCIONES.map(h => <option key={`h-${h}`} value={h}>{h} h</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] sm:text-xs font-bold text-slate-500 mb-1 uppercase tracking-wide">Min</label>
                                        <select
                                            value={duracionMinutos}
                                            onChange={(e) => setDuracionMinutos(e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm cursor-pointer appearance-none text-center"
                                        >
                                            {MINUTOS_OPCIONES.map(m => <option key={`m-${m}`} value={m}>{m} m</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-[10px] sm:text-xs font-bold text-slate-500 mb-1 uppercase tracking-wide">Día</label>
                                        <select
                                            value={diaFormulario}
                                            onChange={(e) => setDiaFormulario(e.target.value)}
                                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-2.5 text-sm text-slate-700 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-sm cursor-pointer appearance-none text-center"
                                        >
                                            {DIAS_SEMANA.map(dia => <option key={dia} value={dia}>{dia.slice(0,3)}.</option>)}
                                        </select>
                                    </div>
                                </div>
                                
                                <div className="flex items-end mt-1 sm:mt-0">
                                    <button
                                        type="submit"
                                        disabled={!nuevoTexto.trim()}
                                        className="w-full xl:w-auto px-6 py-2.5 rounded-lg text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-all shadow-sm disabled:bg-slate-300 disabled:shadow-none cursor-pointer"
                                    >
                                        Agregar
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                )}

                {/* BOTONERA DE DÍAS (Sin Scrollbar) */}
                <div className="flex px-2 sm:px-6 pt-3 border-b border-slate-100 bg-white overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
                    {DIAS_SEMANA.map(dia => (
                        <button
                            key={dia}
                            onClick={() => setDiaVista(dia)}
                            className={`pb-3 px-4 sm:px-5 text-xs sm:text-sm font-bold capitalize transition-colors border-b-2 whitespace-nowrap cursor-pointer flex items-center ${diaVista === dia ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                        >
                            {dia}
                            <span className={`ml-2 text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded-full ${diaVista === dia ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'}`}>
                                {actividades.filter(a => a.dia === dia).length}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="px-4 sm:px-6 py-2 sm:py-3 bg-indigo-50/80 border-b border-indigo-100 flex flex-row justify-between items-center shrink-0">
                    <span className="text-[10px] sm:text-xs font-bold text-indigo-800 uppercase tracking-wider">Tiempo total planificado</span>
                    <span className="text-xs sm:text-sm font-bold text-white bg-indigo-500 px-3 py-1 rounded-lg shadow-sm w-max">{calcularTiempoTotal()}</span>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-3 sm:p-6 bg-slate-50/30">
                    {actividadesDelDia.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center py-10">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-300 mb-4">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6 sm:w-8 sm:h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                            </div>
                            <h3 className="text-sm font-bold text-slate-700">Día libre</h3>
                            <p className="text-[10px] sm:text-xs text-slate-500 mt-1">No hay actividades registradas para este día.</p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2 sm:gap-3">
                            {actividadesDelDia.map((actividad, index) => (
                                <div 
                                    key={actividad.id}
                                    draggable={!esRepresentante}
                                    onDragStart={(e) => !esRepresentante && dragStart(e, index)}
                                    onDragEnter={(e) => !esRepresentante && dragEnter(e, index)}
                                    onDragEnd={!esRepresentante ? dragEnd : undefined}
                                    onDragOver={(e) => !esRepresentante && e.preventDefault()}
                                    onDrop={!esRepresentante ? drop : undefined}
                                    className={`flex items-start sm:items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-xl border transition-all ${!esRepresentante ? 'cursor-grab active:cursor-grabbing hover:shadow-md' : ''} ${actividad.estado === 'completada' ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-white border-slate-200 hover:border-indigo-300'}`}
                                >
                                    {!esRepresentante && (
                                        <div className="text-slate-300 cursor-grab active:cursor-grabbing hover:text-indigo-500 mt-0.5 sm:mt-0 hidden sm:block">
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                                            </svg>
                                        </div>
                                    )}

                                    <button 
                                        onClick={() => alternarEstado(actividad)}
                                        disabled={esRepresentante}
                                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 mt-0.5 sm:mt-0 ${actividad.estado === 'completada' ? 'bg-emerald-500 border-emerald-500 text-white' : `border-slate-300 text-transparent ${!esRepresentante ? 'hover:border-indigo-400 cursor-pointer' : 'cursor-default'}`}`}
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                                            <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                                        </svg>
                                    </button>

                                    <div className={`flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 transition-all select-none overflow-hidden ${actividad.estado === 'completada' ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                                        <span className="text-xs sm:text-sm font-medium pr-2 break-words">{actividad.texto}</span>
                                        <span className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-1 rounded-md shrink-0 w-max mt-1 sm:mt-0 ${actividad.estado === 'completada' ? 'bg-slate-100 text-slate-400' : 'bg-indigo-50 text-indigo-600'}`}>
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                                            {formatearDuracionVisual(actividad.duracion)}
                                        </span>
                                    </div>

                                    {!esRepresentante && (
                                        <button 
                                            onClick={() => eliminarActividad(actividad.idLocal, actividad.id)}
                                            className="text-slate-300 hover:text-red-500 transition-colors p-1.5 sm:p-2 bg-slate-50 hover:bg-red-50 rounded-lg sm:bg-transparent sm:hover:bg-transparent mt-0.5 sm:mt-0"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 sm:w-5 sm:h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}