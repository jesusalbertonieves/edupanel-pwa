const db = require('../config/db');
const bcrypt = require('bcrypt');

const crearUsuario = async (req, res) => {
    const { id, nombre_completo, email, password, rol, genero, condicion_principal, descripcion, fecha_nacimiento, foto, foto_perfil } = req.body;
    
    // Fallback seguro: Si viene como foto_perfil o como foto, lo capturamos correctamente
    const fotoFinal = foto_perfil || foto;

    try {
        if (rol === 'estudiante') {
            await db.query(
                `INSERT INTO Alumnos 
                (id, nombre_completo, genero, fecha_nacimiento, condicion_principal, descripcion, foto_perfil) 
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [id, nombre_completo, genero, fecha_nacimiento, condicion_principal, descripcion, fotoFinal]
            );
        } else {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);

            await db.query(
                `INSERT INTO Usuarios 
                (id, nombre_completo, email, password, rol, genero, foto_perfil, estado) 
                VALUES (?, ?, ?, ?, ?, ?, ?, 'activo')`,
                [id, nombre_completo, email, hashedPassword, rol, genero, fotoFinal]
            );
        }

        res.status(201).json({ exito: true, mensaje: 'Usuario registrado exitosamente' });

    } catch (error) {
        console.error('Error al registrar usuario:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

const eliminarUsuario = async (req, res) => {
    const { id } = req.params;
    const { rol } = req.query; 

    try {
        if (rol === 'estudiante') {
            await db.query('DELETE FROM Alumnos WHERE id = ?', [id]);
        } else {
            await db.query('DELETE FROM Usuarios WHERE id = ?', [id]);
        }

        res.json({ exito: true, mensaje: 'Usuario eliminado permanentemente' });

    } catch (error) {
        console.error('Error al eliminar usuario en MySQL:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno al eliminar el usuario' });
    }
};

const actualizarUsuario = async (req, res) => {
    const { id } = req.params;
    
    // 1. Extraemos solo los campos necesarios. (El 'estado' ya no está aquí)
    const { nombre_completo, email, password, rol, genero, condicion_principal, descripcion, fecha_nacimiento, foto, foto_perfil } = req.body;

    const fotoFinal = foto_perfil || foto;

    try {
        if (rol === 'estudiante') {
            await db.query(
                `UPDATE Alumnos SET nombre_completo = ?, genero = ?, fecha_nacimiento = ?, condicion_principal = ?, descripcion = ?, foto_perfil = ? WHERE id = ?`,
                [nombre_completo, genero, fecha_nacimiento, condicion_principal, descripcion, fotoFinal, id]
            );
        } else {
            if (password && password.trim() !== '') {
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(password, salt);
                
                // 2. Aquí también se eliminó el 'estado' del final del arreglo
                await db.query(
                    `UPDATE Usuarios SET nombre_completo = ?, email = ?, password = ?, genero = ?, foto_perfil = ? WHERE id = ?`,
                    [nombre_completo, email, hashedPassword, genero, fotoFinal, id]
                );
            } else {
                // 3. Y aquí también está completamente limpio
                await db.query(
                    `UPDATE Usuarios SET nombre_completo = ?, email = ?, genero = ?, foto_perfil = ? WHERE id = ?`,
                    [nombre_completo, email, genero, fotoFinal, id]
                );
            }
        }

        res.json({ exito: true, mensaje: 'Usuario actualizado correctamente' });

    } catch (error) {
        console.error('Error al actualizar usuario:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

module.exports = {
    crearUsuario,
    eliminarUsuario,
    actualizarUsuario
};