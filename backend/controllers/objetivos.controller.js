// backend/controllers/objetivos.controller.js
const db = require('../config/db');

const sincronizarObjetivos = async (req, res) => {
    const { objetivos } = req.body;

    if (!objetivos || objetivos.length === 0) {
        return res.json({ exito: true, mensaje: 'No hay objetivos para sincronizar' });
    }

    try {
        // 1. Separamos las tareas en dos grupos: Las que se guardan/actualizan y las que se eliminan
        const paraGuardar = objetivos.filter(obj => obj.estado !== 'eliminado');
        const paraEliminar = objetivos.filter(obj => obj.estado === 'eliminado');

        const promesas = [];

        // 2. Tareas para guardar o actualizar (INSERT ON DUPLICATE KEY UPDATE)
        paraGuardar.forEach(obj => {
            promesas.push(
                db.query(`
                    INSERT INTO planificacion_objetivos 
                    (id, alumno_id, docente_id, titulo, estado, orden) 
                    VALUES (?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE 
                    estado = VALUES(estado), 
                    orden = VALUES(orden),
                    titulo = VALUES(titulo)
                `, [obj.id, obj.alumno_id, obj.docente_id, obj.titulo, obj.estado, obj.orden])
            );
        });

        // 3. Tareas para ELIMINAR (DELETE FROM)
        paraEliminar.forEach(obj => {
            promesas.push(
                db.query('DELETE FROM planificacion_objetivos WHERE id = ?', [obj.id])
            );
        });

        // Ejecutamos todo al mismo tiempo
        await Promise.all(promesas);

        res.json({ 
            exito: true, 
            mensaje: `Sincronización completa: ${paraGuardar.length} guardados, ${paraEliminar.length} eliminados.` 
        });

    } catch (error) {
        console.error('Error al sincronizar objetivos:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

module.exports = {
    sincronizarObjetivos
};