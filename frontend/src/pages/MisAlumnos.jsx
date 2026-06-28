// src/pages/MisAlumnos.jsx
import { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { dbLocal } from '../config/dbLocal';
import { useNavigate } from 'react-router-dom';

export default function MisAlumnos() {
    const { usuario } = useContext(AuthContext);
    const navigate = useNavigate();

    const [alumnos, setAlumnos] = useState([]);
    const [cargando, setCargando] = useState(true);

    // Estados para los filtros
    const [busqueda, setBusqueda] = useState('');
    const [filtroGenero, setFiltroGenero] = useState('');
    const [filtroCondicion, setFiltroCondicion] = useState('');

    useEffect(() => {
        const cargarAlumnos = async () => {
            if (!usuario) return;
            setCargando(true);

            try {
                if (navigator.onLine) {
                    // MODO ONLINE: Pedimos al backend
                    const res = await fetch(`http://localhost:3000/api/docentes/${usuario.id}/alumnos`);
                    const data = await res.json();

                    if (data.exito) {
                        setAlumnos(data.datos);
                        // Guardamos en la caché de Dexie para uso offline
                        await dbLocal.docente_alumnos_cache.put({
                            docente_id: usuario.id,
                            lista: data.datos
                        });
                    }
                } else {
                    // MODO OFFLINE: Leemos de Dexie
                    const cache = await dbLocal.docente_alumnos_cache.get(usuario.id);
                    if (cache && cache.lista) {
                        setAlumnos(cache.lista);
                    }
                }
            } catch (error) {
                console.error("Error al cargar alumnos:", error);
            } finally {
                setCargando(false);
            }
        };

        cargarAlumnos();
    }, [usuario]);

    // Aplicar filtros reactivos
    const alumnosFiltrados = alumnos.filter(alumno => {
        const coincideNombre = alumno.nombre_completo.toLowerCase().includes(busqueda.toLowerCase());
        const coincideGenero = filtroGenero === '' || alumno.genero === filtroGenero;
        const coincideCondicion = filtroCondicion === '' || alumno.condicion_principal === filtroCondicion;
        
        return coincideNombre && coincideGenero && coincideCondicion;
    });

    // Función para determinar el color de la etiqueta según la condición
    const colorCondicion = (condicion) => {
        if (condicion.includes('Autismo')) return 'bg-blue-100 text-blue-700 border-blue-200';
        if (condicion.includes('TDAH')) return 'bg-orange-100 text-orange-700 border-orange-200';
        if (condicion.includes('Down')) return 'bg-purple-100 text-purple-700 border-purple-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
    };

    return (
        <div className="p-8 max-w-7xl mx-auto">
            {/* Cabecera */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-800">Mis Alumnos</h1>
                <p className="text-slate-500 text-sm mt-1">
                    Tienes <span className="font-bold text-blue-600">{alumnos.length}</span> estudiantes asignados a tu cargo.
                </p>
            </div>

            {/* Barra de Filtros */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-center justify-between mb-8">
                <div className="relative flex-1 min-w-[250px]">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>
                    </span>
                    <input 
                        type="text" 
                        placeholder="Buscar alumno por nombre..." 
                        value={busqueda} 
                        onChange={(e) => setBusqueda(e.target.value)} 
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-blue-500 text-sm bg-slate-50 focus:bg-white transition-colors" 
                    />
                </div>

                <div className="flex flex-wrap gap-3 w-full sm:w-auto">
                    <select 
                        value={filtroGenero} 
                        onChange={(e) => setFiltroGenero(e.target.value)} 
                        className="flex-1 sm:flex-none border border-slate-200 rounded-xl px-4 py-2.5 bg-slate-50 text-slate-600 text-sm cursor-pointer focus:outline-none focus:border-blue-500 transition-colors"
                    >
                        <option value="">Todos los Géneros</option>
                        <option value="Masculino">Masculino</option>
                        <option value="Femenino">Femenino</option>
                    </select>

                    <select 
                        value={filtroCondicion} 
                        onChange={(e) => setFiltroCondicion(e.target.value)} 
                        className="flex-1 sm:flex-none border border-slate-200 rounded-xl px-4 py-2.5 bg-slate-50 text-slate-600 text-sm cursor-pointer focus:outline-none focus:border-blue-500 transition-colors"
                    >
                        <option value="">Todas las Condiciones</option>
                        <option value="Autismo Grado 1 (Leve)">Autismo Grado 1</option>
                        <option value="Autismo Grado 2 (Moderado)">Autismo Grado 2</option>
                        <option value="Autismo Grado 3 (Severo)">Autismo Grado 3</option>
                        <option value="TDAH">TDAH</option>
                    </select>
                </div>
            </div>

            {/* Grilla de Alumnos */}
            {cargando ? (
                <div className="flex justify-center items-center py-20">
                    <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
                </div>
            ) : alumnosFiltrados.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-3xl border border-slate-200 border-dashed">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="text-2xl">🕵️‍♂️</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-700">No se encontraron alumnos</h3>
                    <p className="text-slate-500 text-sm mt-1">Prueba cambiando los filtros de búsqueda.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {alumnosFiltrados.map((alumno) => (
                        <div key={alumno.id} className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group flex flex-col">
                            
                            <div className="p-6 flex flex-col items-center border-b border-slate-100 relative">
                                {/* Badge de género discreto */}
                                <div className="absolute top-4 right-4 text-slate-300 group-hover:text-slate-400 transition-colors">
                                    {alumno.genero === 'Masculino' ? '👦' : '👧'}
                                </div>

                                <div className="w-24 h-24 rounded-full border-4 border-slate-50 shadow-md overflow-hidden mb-4 bg-slate-100">
                                    {alumno.foto_perfil ? (
                                        <img src={alumno.foto_perfil} alt={alumno.nombre_completo} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                                            </svg>
                                        </div>
                                    )}
                                </div>
                                
                                <h3 className="font-bold text-slate-800 text-center text-lg leading-tight mb-2">
                                    {alumno.nombre_completo}
                                </h3>
                                
                                <span className={`px-3 py-1 text-xs font-bold rounded-full border text-center ${colorCondicion(alumno.condicion_principal)}`}>
                                    {alumno.condicion_principal}
                                </span>
                            </div>

                            <div className="p-4 bg-slate-50/50 mt-auto">
                                <button 
                                    onClick={() => navigate(`/alumno/${alumno.id}`)}
                                    className="w-full py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-bold rounded-xl hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors flex items-center justify-center gap-2"
                                >
                                    Ver Expediente
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" /></svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}