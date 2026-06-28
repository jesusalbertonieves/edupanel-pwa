// backend/controllers/docente.controller.js
const db = require('../config/db');

// Función para obtener solo los estudiantes asignados a un docente específico
const obtenerMisAlumnos = async (req, res) => {
    const docente_id = req.params.id;

    try {
        // CORRECCIÓN: Hacemos un INNER JOIN entre la tabla 'alumnos' real y 'docente_alumno'
        // Ya no buscamos en 'usuarios' ni filtramos por 'estado' porque la tabla alumnos no lo tiene.
        const [alumnos] = await db.query(`
            SELECT 
                a.id, 
                a.nombre_completo, 
                a.genero, 
                a.condicion_principal,
                a.descripcion, 
                a.fecha_nacimiento,
                a.foto_perfil 
            FROM alumnos a
            INNER JOIN docente_alumno da ON a.id = da.alumno_id
            WHERE da.docente_id = ?
            ORDER BY a.nombre_completo ASC
        `, [docente_id]);

        res.json({
            exito: true,
            datos: alumnos
        });

    } catch (error) {
        console.error('Error al obtener los alumnos del docente:', error);
        res.status(500).json({ 
            exito: false, 
            mensaje: 'Error interno del servidor al cargar los alumnos' 
        });
    }
};

// Obtener el detalle completo de un solo alumno
const obtenerAlumnoDetalle = async (req, res) => {
    const alumno_id = req.params.alumno_id;

    try {
        const [alumnos] = await db.query(`
            SELECT 
                id, 
                nombre_completo, 
                genero, 
                fecha_nacimiento, 
                condicion_principal, 
                descripcion, 
                foto_perfil
                /* Si tienes un campo 'perfil_sensorial' en tu tabla, añádelo aquí */
            FROM alumnos 
            WHERE id = ?
        `, [alumno_id]);

        if (alumnos.length === 0) {
            return res.status(404).json({ exito: false, mensaje: 'Alumno no encontrado' });
        }

        res.json({
            exito: true,
            datos: alumnos[0]
        });

    } catch (error) {
        console.error('Error al obtener el detalle del alumno:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

module.exports = {
    obtenerMisAlumnos,
    obtenerAlumnoDetalle
};