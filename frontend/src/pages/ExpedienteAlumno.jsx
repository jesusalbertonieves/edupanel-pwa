// src/pages/ExpedienteAlumno.jsx
import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { dbLocal } from '../config/dbLocal';
import CuadernoSeguimiento from '../components/CuadernoSeguimiento';
import PlanificacionObjetivos from '../components/PlanificacionObjetivos';
import Mensajeria from '../components/Mensajeria';
import Boletin from '../components/Boletin';
import Evidencia from '../components/Evidencia';
import GeneradorRutina from '../pages/GeneradorRutina';

export default function ExpedienteAlumno() {
    const { id } = useParams(); 
    const navigate = useNavigate();
    const location = useLocation();
    const { usuario } = useContext(AuthContext);

    const [alumno, setAlumno] = useState(null);
    const [cargando, setCargando] = useState(true);

    const esRepresentante = usuario?.rol === 'representante';

    const listaPestañas = [
        'cuaderno', 
        'objetivos', 
        'evidencias', 
        'mensajes', 
        'boletin', 
        ...(esRepresentante ? ['rutina'] : [])
    ];

    const [pestañaActiva, setPestañaActiva] = useState(location.state?.pestañaInicial || 'cuaderno');

    useEffect(() => {
        if (location.state?.pestañaInicial) {
            setPestañaActiva(location.state.pestañaInicial);
        }
    }, [location.state]);

    useEffect(() => {
        const cargarDetalleAlumno = async () => {
            setCargando(true);
            try {
                if (navigator.onLine) {
                    const res = await fetch(`http://localhost:3000/api/docentes/alumnos/${id}`);
                    const data = await res.json();
                    if (data.exito) setAlumno(data.datos);
                } else {
                    if (usuario) {
                        const cache = await dbLocal.docente_alumnos_cache.get(usuario.id);
                        if (cache && cache.lista) {
                            const alumnoOffline = cache.lista.find(a => a.id === id);
                            if (alumnoOffline) setAlumno(alumnoOffline);
                        }
                    }
                }
            } catch (error) {
                console.error("Error al cargar detalle del alumno:", error);
            } finally {
                setCargando(false);
            }
        };

        cargarDetalleAlumno();
    }, [id, usuario]);

    if (cargando) return <div className="min-h-[80vh] flex items-center justify-center"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div></div>;

    if (!alumno) return <div className="min-h-[80vh] flex flex-col items-center justify-center text-slate-500"><span>⚠️</span><p className="font-bold">No se pudo cargar el expediente</p></div>;

    // Colores estáticos para evitar que Tailwind los borre (purge)
    const coloresActivo = esRepresentante 
        ? 'border-orange-600 text-orange-600' 
        : 'border-blue-600 text-blue-600';
    
    const badgeCondicion = esRepresentante 
        ? 'text-orange-600 bg-orange-50' 
        : 'text-blue-600 bg-blue-50';

    return (
        // Contenedor principal con altura máxima de la pantalla para evitar scroll doble
        <div className="flex flex-col lg:flex-row h-[calc(100vh-4rem)] bg-slate-50 overflow-hidden">
            
            {/* PERFIL FIJO - Cabecera compacta en Móvil, Barra lateral derecha en PC */}
            <aside className="w-full lg:w-80 bg-white border-b lg:border-b-0 lg:border-l border-slate-200 flex flex-col order-1 lg:order-2 shrink-0 z-10 lg:shadow-[-4px_0_15px_-3px_rgba(0,0,0,0.05)]">
                
                {/* Info Básica: Horizontal en Móvil, Vertical en PC */}
                <div className="p-4 lg:p-6 flex flex-row lg:flex-col items-center gap-4 lg:gap-0 border-b border-slate-100">
                    <div className="w-14 h-14 lg:w-32 lg:h-32 rounded-full bg-slate-100 border-2 lg:border-4 border-white shadow-md lg:shadow-lg overflow-hidden shrink-0 lg:mb-4">
                        {alumno.foto_perfil ? (
                            <img src={alumno.foto_perfil} alt="Foto Alumno" className="w-full h-full object-cover" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 lg:h-16 lg:w-16" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                                </svg>
                            </div>
                        )}
                    </div>
                    <div className="flex-1 min-w-0 lg:text-center lg:w-full">
                        <h2 className="text-base sm:text-lg lg:text-xl font-bold text-slate-800 leading-tight lg:mb-1 truncate">{alumno.nombre_completo}</h2>
                        <span className={`inline-block text-[10px] lg:text-sm font-semibold px-2 lg:px-3 py-0.5 lg:py-1 rounded-full mt-1 lg:mt-2 truncate max-w-full ${badgeCondicion}`}>
                            {alumno.condicion_principal}
                        </span>
                    </div>
                </div>

                {/* Ficha Descriptiva: Acordeón Oculto en Móvil, Bloque normal en PC */}
                <div className="hidden lg:block p-6 space-y-6 overflow-y-auto custom-scrollbar flex-1">
                    <div>
                        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2">
                            <span className="w-4 h-[2px] bg-slate-200"></span> Ficha Descriptiva
                        </h4>
                        <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            {alumno.descripcion || 'Sin descripción registrada por administración.'}
                        </p>
                    </div>
                </div>

                <div className="block lg:hidden bg-slate-50/80 border-b border-slate-200">
                    <details className="group">
                        <summary className="px-4 py-2.5 text-xs font-bold text-slate-500 uppercase tracking-wider cursor-pointer flex justify-between items-center outline-none list-none [&::-webkit-details-marker]:hidden">
                            <div className="flex items-center gap-2">
                                <span className="w-3 h-[2px] bg-slate-300"></span>
                                Ver Ficha Descriptiva
                            </div>
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 transition-transform group-open:rotate-180">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
                            </svg>
                        </summary>
                        <div className="px-4 pb-4">
                            <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                                {alumno.descripcion || 'Sin descripción registrada por administración.'}
                            </p>
                        </div>
                    </details>
                </div>
            </aside>

            {/* ÁREA PRINCIPAL (Pestañas y Contenido) - Va abajo en Móvil, Izquierda en PC */}
            <div className="flex-1 flex flex-col min-w-0 order-2 lg:order-1 h-full overflow-hidden">
                
                {/* Cabecera de Navegación */}
                <div className="bg-white border-b border-slate-200 px-4 sm:px-8 pt-4 sm:pt-6 shrink-0 shadow-sm z-10">
                    <div className="flex items-center gap-3 sm:gap-4 mb-4 sm:mb-6">
                        <button onClick={() => navigate(-1)} className="p-2 sm:p-2.5 hover:bg-slate-100 rounded-full text-slate-500 transition-colors cursor-pointer shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 sm:w-6 sm:h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" /></svg>
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-lg sm:text-2xl font-bold text-slate-800 truncate">Expediente del Alumno</h1>
                            <p className="text-[10px] sm:text-sm text-slate-500 truncate">Gestión de actividades y progreso</p>
                        </div>
                    </div>

                    <nav className="flex gap-2 sm:space-x-6 overflow-x-auto custom-scrollbar [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']">
                        {listaPestañas.map((tab) => (
                            <button
                                key={tab}
                                onClick={() => setPestañaActiva(tab)}
                                className={`pb-3 sm:pb-4 px-2 sm:px-1 text-xs sm:text-sm font-bold capitalize transition-colors border-b-2 whitespace-nowrap cursor-pointer ${pestañaActiva === tab ? coloresActivo : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'}`}
                            >
                                {tab}
                            </button>
                        ))}
                    </nav>
                </div>

                {/* Zona renderizadora de contenido (Scroll interno) */}
                <div className="flex-1 overflow-y-auto custom-scrollbar p-2 sm:p-8 bg-slate-50">
                    {pestañaActiva === 'cuaderno' && <CuadernoSeguimiento alumnoId={alumno.id} docenteId={usuario.id} />}
                    {pestañaActiva === 'objetivos' && <PlanificacionObjetivos alumnoId={alumno.id} docenteId={usuario.id} />}
                    {pestañaActiva === 'evidencias' && <div className="h-full"><Evidencia alumnoId={alumno.id} /></div>}
                    {pestañaActiva === 'mensajes' && <Mensajeria alumnoId={alumno.id} alumnoNombre={alumno.nombre_completo} usuarioActivo={usuario} />}
                    {pestañaActiva === 'boletin' && <div className="h-full"><Boletin alumnoId={alumno.id} /></div>}
                    {pestañaActiva === 'rutina' && esRepresentante && (
                        <GeneradorRutina alumnoId={alumno.id} />
                    )}
                </div>
            </div>

        </div>
    );
}