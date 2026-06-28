// backend/controllers/dashboard.controller.js
const db = require('../config/db');

const obtenerMetricasAdmin = async (req, res) => {
    try {
        // Ejecutamos tres consultas en paralelo para mayor velocidad
        const [alumnos] = await db.query('SELECT COUNT(*) as total FROM Alumnos');
        const [docentes] = await db.query('SELECT COUNT(*) as total FROM Usuarios WHERE rol = "docente"');
        const [representantes] = await db.query('SELECT COUNT(*) as total FROM Usuarios WHERE rol = "representante"');

        // Enviamos la respuesta estructurada a React
        res.json({
            exito: true,
            datos: {
                totalAlumnos: alumnos[0].total,
                totalDocentes: docentes[0].total,
                totalRepresentantes: representantes[0].total
            }
        });

    } catch (error) {
        console.error('Error al obtener métricas:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

const obtenerTodosLosUsuarios = async (req, res) => {
    try {
        const [usuarios] = await db.query(`
            SELECT id, nombre_completo, email, rol, estado, foto_perfil, genero, 
                NULL as fecha_nacimiento, NULL as condicion_principal, NULL as descripcion 
            FROM Usuarios
            UNION ALL
            SELECT id, nombre_completo, '---' AS email, 'estudiante' AS rol, 'activo' AS estado, foto_perfil, genero, 
                fecha_nacimiento, condicion_principal, descripcion 
            FROM Alumnos
            ORDER BY rol, nombre_completo
        `);

        res.json({ exito: true, datos: usuarios });

    } catch (error) {
        console.error('Error al obtener el directorio:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno' });
    }
};

module.exports = {
    obtenerMetricasAdmin,
    obtenerTodosLosUsuarios
};