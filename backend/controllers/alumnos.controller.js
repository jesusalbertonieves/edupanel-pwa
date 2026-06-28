// backend/controllers/alumnos.controller.js
const db = require('../config/db');

const obtenerAlumnosPorDocente = async (req, res) => {
    try {
        const docenteId = req.params.docenteId; 

        // CORRECCIÓN: Cambiamos a.avatar_url por a.foto_perfil
        const [alumnos] = await db.query(`
            SELECT a.id, a.nombre_completo, a.foto_perfil, a.condicion_principal 
            FROM Alumnos a
            JOIN docente_alumno da ON a.id = da.alumno_id
            WHERE da.docente_id = ?
        `, [docenteId]);

        res.json({
            exito: true,
            cantidad: alumnos.length,
            datos: alumnos
        });

    } catch (error) {
        console.error('Error al obtener alumnos:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

const obtenerAlumnosDeRepresentante = async (req, res) => {
    try {
        const representanteId = req.params.id; 

        // CORRECCIÓN: Cambiamos a.avatar_url por a.foto_perfil
        const [alumnos] = await db.query(`
            SELECT a.id, a.nombre_completo, a.foto_perfil, a.condicion_principal 
            FROM Alumnos a
            JOIN representante_alumno ra ON a.id = ra.alumno_id
            WHERE ra.representante_id = ?
        `, [representanteId]);

        res.json({
            exito: true,
            cantidad: alumnos.length,
            datos: alumnos
        });

    } catch (error) {
        console.error('Error al obtener alumnos del representante:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

module.exports = {
    obtenerAlumnosPorDocente,
    obtenerAlumnosDeRepresentante
};