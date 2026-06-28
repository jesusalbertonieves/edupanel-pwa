// src/pages/Login.jsx
import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { hidratarBaseDeDatosLocal } from '../services/syncService';

export default function Login() {
    // 1. ESTADOS DE LA VISTA
    const [vistaActiva, setVistaActiva] = useState('login'); 
    
    // 2. ESTADOS DE LOS FORMULARIOS
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [codigo, setCodigo] = useState('');
    const [nuevaPassword, setNuevaPassword] = useState('');
    const [confirmarPassword, setConfirmarPassword] = useState('');
    
    // 3. ESTADOS DE INTERFAZ
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [mostrarNuevaPassword, setMostrarNuevaPassword] = useState(false);
    const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
    const [error, setError] = useState('');
    const [mensajeExito, setMensajeExito] = useState('');
    const [cargando, setCargando] = useState(false);
    const [descargandoDatos, setDescargandoDatos] = useState(false);
    
    const { iniciarSesion } = useContext(AuthContext);
    const navigate = useNavigate();

    // --- LÓGICA DE VALIDACIÓN EN TIEMPO REAL ---
    const escribiendoPassword = nuevaPassword.length > 0 || confirmarPassword.length > 0;
    const tieneMayuscula = /[A-Z]/.test(nuevaPassword);
    const tieneNumero = /[0-9]/.test(nuevaPassword);
    const longitudValida = nuevaPassword.length >= 8;
    const contrasenasCoinciden = nuevaPassword === confirmarPassword && nuevaPassword.length > 0;
    
    const passwordCompletamenteValido = tieneMayuscula && tieneNumero && longitudValida && contrasenasCoinciden;

    // --- FUNCIONES DE NAVEGACIÓN ---
    const irAVista = (nuevaVista) => {
        setError('');
        setMensajeExito('');
        setVistaActiva(nuevaVista);
    };

    // --- FLUJOS DE AUTENTICACIÓN ---
    const manejarLogin = async (e) => {
        e.preventDefault();
        setError('');
        setCargando(true);

        try {
            const response = await fetch('http://localhost:3000/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (data.exito) {
                iniciarSesion(data.usuario, data.token);
                setDescargandoDatos(true);
                await hidratarBaseDeDatosLocal();

                if (data.usuario.rol === 'admin') navigate('/');
                else if (data.usuario.rol === 'docente') navigate('/mis-alumnos');
                else navigate('/portal-familiar');
            } else {
                setError(data.mensaje);
            }
        } catch (error) {
            setError('Error de conexión con el servidor.');
        } finally {
            setCargando(false);
        }
    };

    const manejarSolicitudCodigo = async (e) => {
        e.preventDefault();
        setError('');
        setMensajeExito('');
        setCargando(true);
        
        try {
            const response = await fetch('http://localhost:3000/api/auth/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });

            const data = await response.json();

            if (data.exito) {
                setMensajeExito('Código enviado. Revisa tu bandeja de entrada.');
                irAVista('validar-codigo');
            } else {
                setError(data.mensaje); 
            }
        } catch (error) {
            setError('Error de conexión con el servidor.');
        } finally {
            setCargando(false);
        }
    };

    const manejarValidacionCodigo = async (e) => {
        e.preventDefault();
        setError('');
        setCargando(true);
        
        try {
            const response = await fetch('http://localhost:3000/api/auth/verify-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, codigo })
            });

            const data = await response.json();

            if (data.exito) {
                irAVista('nueva-password');
            } else {
                setError(data.mensaje);
            }
        } catch (error) {
            setError('Error de conexión con el servidor.');
        } finally {
            setCargando(false);
        }
    };

    const manejarCambioPassword = async (e) => {
        e.preventDefault();
        setError('');
        
        if (!passwordCompletamenteValido) return; 
        
        setCargando(true);
        
        try {
            const response = await fetch('http://localhost:3000/api/auth/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, codigo, nuevaPassword }) 
            });

            const data = await response.json();

            if (data.exito) {
                setMensajeExito('Contraseña actualizada exitosamente. Ya puedes iniciar sesión.');
                setPassword('');
                setNuevaPassword('');
                setConfirmarPassword('');
                setCodigo(''); 
                
                irAVista('login');
            } else {
                setError(data.mensaje);
            }
        } catch (error) {
            setError('Error de conexión con el servidor.');
        } finally {
            setCargando(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-slate-100 p-4 sm:p-6">
            <div className="w-full max-w-md bg-white/80 backdrop-blur-xl p-6 sm:p-8 rounded-3xl shadow-xl border border-white transition-all duration-300">
                
                {/* Cabecera del Logo */}
                <div className="text-center mb-8">
                    <div className="w-16 h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.438 60.438 0 0 0-.491 6.347A48.62 48.62 0 0 1 12 20.904a48.62 48.62 0 0 1 8.232-4.41 60.46 60.46 0 0 0-.491-6.347m-15.482 0a50.636 50.636 0 0 0-2.658-.813A59.906 59.906 0 0 1 12 3.493a59.903 59.903 0 0 1 10.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.717 50.717 0 0 1 12 13.489a50.702 50.702 0 0 1 7.74-3.342M6.75 15a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm0 0v-3.675A55.378 55.378 0 0 1 12 8.443m-7.007 11.55A5.981 5.981 0 0 0 6.75 15.75v-1.5" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800">Sistema Escolar</h2>
                    <p className="text-sm text-slate-500 mt-1">
                        {vistaActiva === 'login' && 'Plataforma de Educación Especial'}
                        {vistaActiva === 'pedir-correo' && 'Recuperación de Acceso'}
                        {vistaActiva === 'validar-codigo' && 'Validación de Identidad'}
                        {vistaActiva === 'nueva-password' && 'Crear Nueva Contraseña'}
                    </p>
                </div>

                {/* Alertas */}
                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 text-sm text-center rounded-xl font-medium">
                        {error}
                    </div>
                )}
                {mensajeExito && (
                    <div className="mb-6 p-4 bg-green-50 border border-green-100 text-green-700 text-sm text-center rounded-xl font-medium">
                        {mensajeExito}
                    </div>
                )}

                {/* === VISTA 1: LOGIN === */}
                {vistaActiva === 'login' && (
                    <form onSubmit={manejarLogin} className="space-y-6 animate-fade-in">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">Correo Electrónico</label>
                            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all outline-none" placeholder="correo@email.com" />
                        </div>
                        
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1.5">Contraseña</label>
                            <div className="relative">
                                <input type={mostrarPassword ? "text" : "password"} required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 pr-12 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all outline-none" placeholder="••••••••" />
                                
                                <button type="button" onClick={() => setMostrarPassword(!mostrarPassword)} className="absolute right-4 top-[14px] text-slate-400 hover:text-slate-600 cursor-pointer transition-colors">
                                    {mostrarPassword ? 
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg> : 
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    }
                                </button>
                            </div>
                            
                            <div className="flex justify-end mt-2">
                                <button type="button" onClick={() => irAVista('pedir-correo')} className="text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors cursor-pointer">
                                    ¿Olvidaste tu clave?
                                </button>
                            </div>
                        </div>

                        <button 
                            type="submit" 
                            disabled={cargando || descargandoDatos} 
                            className={`w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-lg transition-all ${cargando || descargandoDatos ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-200 hover:-translate-y-0.5'}`}
                        >
                            {descargandoDatos 
                                ? 'Descargando expedientes...' 
                                : (cargando ? 'Verificando...' : 'Iniciar Sesión')}
                        </button>
                    </form>
                )}

                {/* === VISTA 2: PEDIR CORREO === */}
                {vistaActiva === 'pedir-correo' && (
                    <form onSubmit={manejarSolicitudCodigo} className="space-y-5 animate-fade-in">
                        <p className="text-sm text-slate-600 text-center mb-6">Ingresa el correo asociado a tu cuenta. Te enviaremos un código de seguridad para restablecer tu acceso.</p>
                        <div>
                            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none" placeholder="Tu correo electrónico" />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <button type="button" onClick={() => irAVista('login')} className="flex-1 py-3.5 rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 font-bold text-sm transition-colors cursor-pointer">Volver</button>
                            <button type="submit" disabled={cargando} className="flex-1 py-3.5 rounded-xl text-white bg-blue-600 hover:bg-blue-700 font-bold text-sm shadow-md transition-colors cursor-pointer">
                                {cargando ? 'Enviando...' : 'Enviar Código'}
                            </button>
                        </div>
                    </form>
                )}

                {/* === VISTA 3: VALIDAR CÓDIGO === */}
                {vistaActiva === 'validar-codigo' && (
                    <form onSubmit={manejarValidacionCodigo} className="space-y-5 animate-fade-in">
                        <p className="text-sm text-slate-600 text-center mb-6">Hemos enviado un código de 6 dígitos a <span className="font-bold text-slate-800 break-all sm:break-normal">{email}</span></p>
                        <div>
                            <input type="text" maxLength="6" required value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/[^0-9]/g, ''))} className="w-full px-4 py-4 text-center tracking-[0.5em] text-2xl font-bold rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none" placeholder="000000" />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-3">
                            <button type="button" onClick={() => irAVista('pedir-correo')} className="flex-1 py-3.5 rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 font-bold text-sm transition-colors cursor-pointer">Cancelar</button>
                            <button type="submit" disabled={cargando || codigo.length < 6} className={`flex-1 py-3.5 rounded-xl text-white font-bold text-sm transition-colors ${cargando || codigo.length < 6 ? 'bg-slate-400' : 'bg-blue-600 hover:bg-blue-700 shadow-md cursor-pointer'}`}>
                                {cargando ? 'Validando...' : 'Verificar'}
                            </button>
                        </div>
                    </form>
                )}

                {/* === VISTA 4: NUEVA CONTRASEÑA === */}
                {vistaActiva === 'nueva-password' && (
                    <form onSubmit={manejarCambioPassword} className="space-y-5 animate-fade-in">
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="relative">
                                <label className="block text-sm font-medium text-slate-700 mb-1.5">Contraseña</label>
                                <input type={mostrarNuevaPassword ? "text" : "password"} required value={nuevaPassword} onChange={(e) => setNuevaPassword(e.target.value)} className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm" placeholder="••••••••" />
                                <button type="button" onClick={() => setMostrarNuevaPassword(!mostrarNuevaPassword)} className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 cursor-pointer">
                                    {mostrarNuevaPassword ? 
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg> : 
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    }
                                </button>
                            </div>
                            <div className="relative">
                                <label className="block text-sm font-medium text-slate-700 mb-1.5">Confirmar Contraseña</label>
                                <input type={mostrarConfirmar ? "text" : "password"} required value={confirmarPassword} onChange={(e) => setConfirmarPassword(e.target.value)} className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none text-sm" placeholder="••••••••" />
                                <button type="button" onClick={() => setMostrarConfirmar(!mostrarConfirmar)} className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 cursor-pointer">
                                    {mostrarConfirmar ? 
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg> : 
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                                    }
                                </button>
                            </div>
                        </div>

                        {/* GRUPO DE VALIDADORES EN TIEMPO REAL */}
                        {escribiendoPassword && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] sm:text-xs mt-2 animate-fade-in">
                                <div className={`flex items-center gap-1 ${longitudValida ? 'text-green-600' : 'text-slate-400'}`}>
                                    <span className="text-sm">{longitudValida ? '✓' : '○'}</span> Mínimo 8 caracteres
                                </div>
                                <div className={`flex items-center gap-1 ${tieneMayuscula ? 'text-green-600' : 'text-slate-400'}`}>
                                    <span className="text-sm">{tieneMayuscula ? '✓' : '○'}</span> Una letra mayúscula
                                </div>
                                <div className={`flex items-center gap-1 ${tieneNumero ? 'text-green-600' : 'text-slate-400'}`}>
                                    <span className="text-sm">{tieneNumero ? '✓' : '○'}</span> Contiene un número
                                </div>
                                <div className={`flex items-center gap-1 ${contrasenasCoinciden ? 'text-green-600' : 'text-slate-400'}`}>
                                    <span className="text-sm">{contrasenasCoinciden ? '✓' : '○'}</span> Las contraseñas coinciden
                                </div>
                            </div>
                        )}

                        {/* Botón condicionalmente deshabilitado según validación */}
                        <button type="submit" disabled={cargando || !passwordCompletamenteValido} className={`w-full py-3.5 rounded-xl text-white font-bold text-sm shadow-md transition-all mt-4 ${cargando || !passwordCompletamenteValido ? 'bg-slate-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'}`}>
                            {cargando ? 'Guardando...' : 'Guardar y Entrar'}
                        </button>
                    </form>
                )}

            </div>
        </div>
    );
}