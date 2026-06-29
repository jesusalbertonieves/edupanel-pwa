// backend/controllers/rutina.controller.js
const db = require('../config/db');

const sincronizarRutina = async (req, res) => {
    const { rutinas } = req.body;

    if (!rutinas || rutinas.length === 0) {
        return res.json({ exito: true, mensaje: 'No hay rutinas por sincronizar.' });
    }

    try {
        const promesas = rutinas.map(act => {
            return db.query(`
                INSERT INTO rutina_docente 
                (id, docente_id, dia, texto, duracion, estado, orden) 
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE 
                dia = VALUES(dia), 
                texto = VALUES(texto), 
                duracion = VALUES(duracion), 
                estado = VALUES(estado), 
                orden = VALUES(orden)
            `, [act.id, act.docente_id, act.dia, act.texto, act.duracion, act.estado, act.orden]);
        });

        await Promise.all(promesas);
        res.json({ exito: true, mensaje: 'Rutina sincronizada correctamente' });
    } catch (error) {
        console.error('Error sincronizando rutina:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

const eliminarRutina = async (req, res) => {
    const { id } = req.params;

    try {
        // Borramos directamente de la tabla basándonos en el ID de la actividad
        await db.query('DELETE FROM rutina_docente WHERE id = ?', [id]);
        res.json({ exito: true, mensaje: 'Actividad eliminada correctamente de MySQL' });
    } catch (error) {
        console.error('Error al eliminar actividad de la rutina:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

module.exports = { sincronizarRutina, eliminarRutina };