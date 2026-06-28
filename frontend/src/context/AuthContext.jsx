// src/context/AuthContext.jsx
import { createContext, useState, useEffect } from 'react';
import { dbLocal } from '../config/dbLocal';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [usuario, setUsuario] = useState(null);
    const [cargando, setCargando] = useState(true);

    // 1. HIDRATACIÓN: Al recargar la página
    useEffect(() => {
        const cargarUsuario = async () => {
            const usuarioGuardado = localStorage.getItem('usuario_escuela');
            const token = localStorage.getItem('token_escuela');

            if (usuarioGuardado && token) {
                const usuarioParseado = JSON.parse(usuarioGuardado);
                
                // Carga ultrarrápida de datos básicos (Nombre, Rol) para que no parpadee la UI
                setUsuario(usuarioParseado);

                try {
                    // Carga silenciosa de la foto pesada desde el "baúl" de Dexie
                    const sesion = await dbLocal.sesion_cache.get(usuarioParseado.id);
                    if (sesion && sesion.foto_perfil) {
                        setUsuario(prev => ({
                            ...prev,
                            foto_perfil: sesion.foto_perfil
                        }));
                    }
                } catch (error) {
                    console.error('Error recuperando foto desde Dexie:', error);
                }
            }
            setCargando(false);
        };

        cargarUsuario();
    }, []);

    // 2. INICIAR SESIÓN
    const iniciarSesion = async (datosUsuario, token) => {
        const { foto_perfil, foto, avatar, ...datosParaStorage } = datosUsuario;
        const fotoFinal = foto_perfil || foto;
        
        // Lo ligero va al localStorage
        localStorage.setItem('usuario_escuela', JSON.stringify(datosParaStorage));
        localStorage.setItem('token_escuela', token);
        setUsuario(datosUsuario);

        // La foto pesada va al baúl de Dexie
        if (fotoFinal) {
            try {
                await dbLocal.sesion_cache.put({ id: datosUsuario.id, foto_perfil: fotoFinal });
            } catch (error) {
                console.error('Error guardando foto en caché local:', error);
            }
        }
    };

    // 3. EDITAR PERFIL
    const actualizarSesion = async (nuevosDatos) => {
        const usuarioActualizado = { ...usuario, ...nuevosDatos };
        const { foto_perfil, foto, avatar, ...usuarioParaStorage } = usuarioActualizado;
        
        localStorage.setItem('usuario_escuela', JSON.stringify(usuarioParaStorage));
        setUsuario(usuarioActualizado);

        // Actualizamos la foto en Dexie si el usuario subió una nueva
        if (foto_perfil || foto) {
            try {
                await dbLocal.sesion_cache.put({ id: usuarioActualizado.id, foto_perfil: foto_perfil || foto });
            } catch (error) {
                console.error('Error actualizando foto en caché local:', error);
            }
        }
    };

    // 4. CERRAR SESIÓN
    const cerrarSesion = async () => {
        const idUsuario = usuario?.id;
        
        localStorage.removeItem('usuario_escuela');
        localStorage.removeItem('token_escuela');
        setUsuario(null);

        // Vaciamos el baúl de Dexie por seguridad
        if (idUsuario) {
            try {
                await dbLocal.sesion_cache.delete(idUsuario);
            } catch (e) {}
        }
    };

    return (
        <AuthContext.Provider value={{ usuario, iniciarSesion, cerrarSesion, actualizarSesion, cargando }}>
            {children}
        </AuthContext.Provider>
    );
};