// src/layouts/Layout.jsx
import { useState, useEffect, useContext } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

import {
    sincronizarReportes,
    sincronizarUsuarios,
    sincronizarEdiciones,
    sincronizarEliminaciones,
    sincronizarVinculaciones,
    sincronizarObjetivos,
    sincronizarMensajes,
    sincronizarBoletines,
    sincronizarEvidencias,
    sincronizarRutina,
    // --- IMPORTAMOS EL NUEVO MOTOR ---
    sincronizarMovimientosGrupos 
} from '../services/syncService';

export default function Layout({ children }) {
    const [isOnline, setIsOnline] = useState(navigator.onLine);
    const [menuAbierto, setMenuAbierto] = useState(false);

    const location = useLocation();
    const { usuario, cerrarSesion } = useContext(AuthContext);
    const navigate = useNavigate();

    useEffect(() => {
        const handleOnline = async () => {
            setIsOnline(true);
            
            // --- CASCADA DE SINCRONIZACIÓN AUTOMÁTICA ---
            await sincronizarReportes();
            await sincronizarUsuarios();
            await sincronizarEdiciones();
            await sincronizarEliminaciones();
            await sincronizarVinculaciones();
            await sincronizarObjetivos();
            await sincronizarMensajes();
            await sincronizarBoletines();
            await sincronizarEvidencias();
            await sincronizarRutina();
            
            // --- INYECTAMOS EL DISPARO DEL NUEVO MOTOR ---
            await sincronizarMovimientosGrupos(); 

            window.dispatchEvent(new Event('datos-actualizados'));
        };

        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    const manejarCerrarSesion = () => {
        cerrarSesion();
        navigate('/login');
    };

    const cerrarMenuMovil = () => {
        if (menuAbierto) setMenuAbierto(false);
    };

    return (
        <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">

            {/* OVERLAY OSCURO PARA MÓVILES */}
            <div
                onClick={() => setMenuAbierto(false)}
                className={`fixed inset-0 bg-slate-900/50 z-40 md:hidden transition-opacity duration-300 ${menuAbierto ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            ></div>

            {/* SIDEBAR RESPONSIVO */}
            <aside
                className={`fixed md:static inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col shadow-2xl md:shadow-sm transform transition-transform duration-300 ease-in-out md:translate-x-0 ${menuAbierto ? 'translate-x-0' : '-translate-x-full'}`}
            >
                <div className="h-20 flex items-center px-6 border-b border-slate-100 shrink-0 justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-md shadow-blue-200">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5" />
                            </svg>
                        </div>
                        <span className="font-bold text-slate-800 text-lg tracking-tight">EduPanel</span>
                    </div>
                    <button onClick={() => setMenuAbierto(false)} className="md:hidden text-slate-400 hover:bg-slate-100 p-1.5 rounded-lg">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                {/* MENÚ CENTRAL */}
                <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto custom-scrollbar">
                    {usuario?.rol === 'admin' && (
                        <>
                            <Link onClick={cerrarMenuMovil} to="/" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>
                                Gestión Central
                            </Link>
                            <Link onClick={cerrarMenuMovil} to="/asignacion-docentes" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/asignacion-docentes' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                                </svg>
                                Asignación Grupo
                            </Link>
                        </>
                    )}

                    {usuario?.rol === 'docente' && (
                        <>
                            <Link onClick={cerrarMenuMovil} to="/mis-alumnos" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/mis-alumnos' ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                                Mis Alumnos
                            </Link>

                            <Link onClick={cerrarMenuMovil} to="/bandeja" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/bandeja' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                Bandeja de Entrada
                            </Link>

                            <Link onClick={cerrarMenuMovil} to="/rutina" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/rutina' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
                                Rutina Diaria
                            </Link>
                        </>
                    )}

                    {usuario?.rol === 'representante' && (
                        <>
                            <Link onClick={cerrarMenuMovil} to="/portal-familiar" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/portal-familiar' || location.pathname.startsWith('/alumno/') ? 'bg-orange-50 text-orange-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
                                Portal Familiar
                            </Link>

                            <Link onClick={cerrarMenuMovil} to="/bandeja" className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors font-medium text-sm ${location.pathname === '/bandeja' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                Bandeja de Entrada
                            </Link>
                        </>
                    )}
                </nav>

                <div className="p-4 border-t border-slate-100 bg-slate-50/50 shrink-0 pb-8 md:pb-4">
                    <div className="flex items-center gap-3 px-2 mb-4">
                        <img
                            src={usuario?.foto_perfil || 'https://via.placeholder.com/40'}
                            alt="Perfil"
                            className="w-10 h-10 rounded-full border border-slate-200 object-cover bg-white"
                        />
                        <div className="overflow-hidden">
                            <p className="text-sm font-bold text-slate-800 truncate">{usuario?.nombre_completo || 'Usuario'}</p>
                            <p className="text-xs text-slate-500 capitalize">{usuario?.rol || 'Rol Desconocido'}</p>
                        </div>
                    </div>

                    <button
                        onClick={manejarCerrarSesion}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors cursor-pointer"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15M12 9l-3 3m0 0 3 3m-3-3h12.75" />
                        </svg>
                        Cerrar Sesión
                    </button>
                </div>
            </aside>

            {/* CONTENEDOR PRINCIPAL */}
            <main className="flex-1 flex flex-col h-screen overflow-hidden bg-[#f8fafc] w-full">

                {/* HEADER RESPONSIVO */}
                <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 md:px-8 shadow-sm z-10 shrink-0">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setMenuAbierto(true)}
                            className="md:hidden p-2 -ml-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition-colors cursor-pointer focus:outline-none"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                            </svg>
                        </button>
                        <span className="md:hidden font-bold text-slate-800 text-lg tracking-tight">EduPanel</span>
                    </div>

                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${isOnline ? 'bg-green-50 text-green-700 border-green-200' : 'bg-orange-50 text-orange-700 border-orange-200'}`}>
                        <span className="relative flex h-2.5 w-2.5">
                            {!isOnline && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>}
                            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isOnline ? 'bg-green-500' : 'bg-orange-500'}`}></span>
                        </span>
                        <span className="hidden sm:inline">{isOnline ? 'Sistema Conectado' : 'Modo Offline Activado'}</span>
                        <span className="sm:hidden">{isOnline ? 'Conectado' : 'Offline'}</span>
                    </div>
                </header>

                <div className="flex-1 overflow-auto custom-scrollbar relative">
                    {children}
                </div>
            </main>
        </div>
    );
}