// src/components/ModalEditarUsuario.jsx
import { useState, useEffect, useContext } from 'react';
import { dbLocal } from '../config/dbLocal';
import { sincronizarEdiciones } from '../services/syncService';
import { AuthContext } from '../context/AuthContext';

export default function ModalEditarUsuario({ isOpen, onClose, usuario, onOptimisticUpdate }) {
    const { usuario: usuarioLogueado, actualizarSesion } = useContext(AuthContext);
    const esUsuarioActual = usuarioLogueado?.id === usuario?.id;

    const [modo, setModo] = useState('estudiante');
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [mostrarConfirmar, setMostrarConfirmar] = useState(false);
    const [fotoPreview, setFotoPreview] = useState(null);

    const [formData, setFormData] = useState({
        fotoBase64: '', nombre: '', apellido: '', genero: 'Masculino', fecha_nacimiento: '',
        condicion_principal: 'Ninguna', descripcion: '', email: '', password: '', confirmarPassword: '',
        rol: 'estudiante'
    });

    useEffect(() => {
        if (usuario && isOpen) {
            const esEstudiante = usuario.rol === 'estudiante';
            setModo(esEstudiante ? 'estudiante' : 'adulto');

            const partesNombre = usuario.nombre_completo ? usuario.nombre_completo.split(' ') : ['', ''];
            const nombre = partesNombre[0] || '';
            const apellido = partesNombre.slice(1).join(' ') || '';

            let fechaFormateada = '';
            if (usuario.fecha_nacimiento) {
                const fecha = new Date(usuario.fecha_nacimiento);
                fechaFormateada = fecha.toISOString().split('T')[0];
            }

            setFormData({
                fotoBase64: usuario.foto_perfil || '',
                nombre: nombre,
                apellido: apellido,
                genero: usuario.genero || 'Masculino',
                fecha_nacimiento: fechaFormateada,
                condicion_principal: usuario.condicion_principal || 'Ninguna',
                descripcion: usuario.descripcion || '',
                email: usuario.email === '---' ? '' : usuario.email,
                password: '',
                confirmarPassword: '',
                rol: usuario.rol
            });

            setFotoPreview(usuario.foto_perfil || null);
        }
    }, [usuario, isOpen]);

    if (!isOpen || !usuario) return null;

    const escribiendoPassword = formData.password.length > 0;
    const tieneMayuscula = /[A-Z]/.test(formData.password);
    const tieneNumero = /[0-9]/.test(formData.password);
    const longitudValida = formData.password.length >= 8;
    const contrasenasCoinciden = formData.password === formData.confirmarPassword;

    const passwordCompletamenteValido = escribiendoPassword ?
        (tieneMayuscula && tieneNumero && longitudValida && contrasenasCoinciden) : true;

    const esFormularioValido = () => {
        const camposBasicos = formData.nombre && formData.apellido;
        if (modo === 'estudiante') {
            return camposBasicos && formData.fecha_nacimiento;
        } else {
            return camposBasicos && formData.email && passwordCompletamenteValido;
        }
    };

    const manejarCambio = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const manejarSubidaFoto = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setFotoPreview(reader.result);
                setFormData({ ...formData, fotoBase64: reader.result });
            };
            reader.readAsDataURL(file);
        }
    };

    const manejarEnvio = async (e) => {
        e.preventDefault();
        if (!esFormularioValido()) return;

        try {
            const payload = {
                nombre_completo: `${formData.nombre} ${formData.apellido}`.trim(),
                email: formData.email,
                password: formData.password,
                rol: formData.rol,
                genero: formData.genero,
                condicion_principal: formData.condicion_principal,
                descripcion: formData.descripcion,
                fecha_nacimiento: formData.fecha_nacimiento,
                foto_perfil: formData.fotoBase64
            };

            await dbLocal.ediciones_pendientes.add({
                id: usuario.id,
                payload: payload,
                sync_status: 'pending'
            });

            if (onOptimisticUpdate) {
                onOptimisticUpdate({
                    ...usuario,
                    ...payload,
                    foto_perfil: formData.fotoBase64
                });
            }

            if (esUsuarioActual) {
                actualizarSesion({
                    nombre_completo: payload.nombre_completo,
                    foto_perfil: formData.fotoBase64 || usuario.foto_perfil
                });
            }

            onClose();

            if (navigator.onLine) {
                window.dispatchEvent(new Event('datos-actualizados'));
                await sincronizarEdiciones();
            }

        } catch (error) {
            console.error('Error guardando edición en Dexie:', error);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <div className="bg-white/95 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl border border-white flex flex-col">

                <div className="p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center bg-white shrink-0">
                    <h3 className="text-lg font-bold text-slate-800">
                        Editar {modo === 'estudiante' ? 'Estudiante' : 'Personal'}
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:bg-slate-100 p-2 rounded-full transition-colors cursor-pointer">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar">

                    <form id="editarForm" onSubmit={manejarEnvio} className="space-y-6">

                        {/* FOTO DE PERFIL */}
                        <div className="flex flex-col items-center justify-center mb-6">
                            <label className="cursor-pointer group relative flex flex-col items-center">
                                <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-full border-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50 overflow-hidden group-hover:border-blue-500 shadow-sm transition-colors">
                                    {fotoPreview ? <img src={fotoPreview} alt="Preview" className="w-full h-full object-cover" /> : <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                                </div>
                                <span className="text-xs font-medium text-blue-600 mt-3 bg-blue-50 px-4 py-1.5 rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">Cambiar Foto</span>
                                <input type="file" accept="image/*" onChange={manejarSubidaFoto} className="hidden" />
                            </label>
                        </div>

                        {/* CAMPOS BÁSICOS */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
                                <input type="text" name="nombre" value={formData.nombre} onChange={manejarCambio} required className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:border-blue-500 bg-white" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Apellido</label>
                                <input type="text" name="apellido" value={formData.apellido} onChange={manejarCambio} required className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:border-blue-500 bg-white" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Género</label>
                                <select name="genero" value={formData.genero} onChange={manejarCambio} className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:border-blue-500 bg-white cursor-pointer">
                                    <option value="Masculino">Masculino</option>
                                    <option value="Femenino">Femenino</option>
                                </select>
                            </div>

                            {modo === 'estudiante' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Fecha de Nacimiento</label>
                                    <input type="date" name="fecha_nacimiento" value={formData.fecha_nacimiento} onChange={manejarCambio} required className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:border-blue-500 bg-white" />
                                </div>
                            )}

                            {modo === 'adulto' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Rol en el Sistema</label>
                                    <select name="rol" value={formData.rol} onChange={manejarCambio} className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 focus:border-blue-500 bg-white text-slate-500 cursor-not-allowed" disabled>
                                        <option value={formData.rol} className="capitalize">{formData.rol}</option>
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* SECCIÓN ESTUDIANTE */}
                        {modo === 'estudiante' && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Condición Especial Principal</label>
                                    <select name="condicion_principal" value={formData.condicion_principal} onChange={manejarCambio} className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 bg-white cursor-pointer">
                                        <option value="Autismo Grado 1 (Leve)">Autismo Grado 1 (Leve/Asperger)</option>
                                        <option value="Autismo Grado 2 (Moderado)">Autismo Grado 2 (Moderado)</option>
                                        <option value="Autismo Grado 3 (Severo)">Autismo Grado 3 (Severo)</option>
                                        <option value="TDAH">TDAH</option>
                                        <option value="Síndrome de Down">Síndrome de Down</option>
                                        <option value="Ninguna">Ninguna / En Evaluación</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Descripción General</label>
                                    <textarea name="descripcion" value={formData.descripcion} onChange={manejarCambio} rows="3" className="w-full border border-slate-200 rounded-lg p-3 text-slate-800 bg-white resize-none"></textarea>
                                </div>
                            </div>
                        )}

                        {/* SECCIÓN ADULTO */}
                        {modo === 'adulto' && (
                            <div className="space-y-4 bg-slate-50/50 p-3 sm:p-4 rounded-xl">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Correo Electrónico</label>
                                    <input type="email" name="email" value={formData.email} onChange={manejarCambio} required className="w-full border border-slate-200 rounded-lg p-2.5 text-slate-800 bg-white" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="relative">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Nueva Contraseña <span className="text-slate-400 font-normal">(Opcional)</span></label>
                                        <input type={mostrarPassword ? "text" : "password"} name="password" value={formData.password} onChange={manejarCambio} placeholder="Dejar en blanco para no cambiar" className="w-full border border-slate-200 rounded-lg p-2.5 pr-10 text-slate-800 focus:border-blue-500 bg-white" />
                                        <button type="button" onClick={() => setMostrarPassword(!mostrarPassword)} className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 cursor-pointer">
                                            {mostrarPassword ?
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg> :
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                                        </button>
                                    </div>

                                    <div className="relative">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Confirmar Contraseña</label>
                                        <input type={mostrarConfirmar ? "text" : "password"} name="confirmarPassword" value={formData.confirmarPassword} onChange={manejarCambio} disabled={!escribiendoPassword} className={`w-full border border-slate-200 rounded-lg p-2.5 pr-10 text-slate-800 focus:border-blue-500 ${escribiendoPassword ? 'bg-white' : 'bg-slate-100 cursor-not-allowed'}`} />
                                        <button type="button" onClick={() => setMostrarConfirmar(!mostrarConfirmar)} className="absolute right-3 top-[34px] text-slate-400 hover:text-slate-600 cursor-pointer">
                                            {mostrarConfirmar ?
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg> :
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
                                        </button>
                                    </div>
                                </div>

                                {escribiendoPassword && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mt-3 animate-fade-in">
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
                            </div>
                        )}
                    </form>
                </div>

                <div className="p-4 sm:p-6 border-t border-slate-100 flex justify-end gap-3 bg-white shrink-0">
                    <button type="button" onClick={onClose} className="px-4 sm:px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer">Cancelar</button>
                    <button
                        type="submit"
                        form="editarForm"
                        disabled={!esFormularioValido()}
                        className={`px-4 sm:px-5 py-2.5 text-sm font-medium text-white rounded-lg transition-all shadow-sm flex items-center gap-2 cursor-pointer ${esFormularioValido() ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-300 cursor-not-allowed'}`}
                    >
                        <span>💾</span> <span className="hidden sm:inline">Actualizar Datos</span><span className="sm:hidden">Actualizar</span>
                    </button>
                </div>

            </div>
        </div>
    );
}