// backend/controllers/evidencias.controller.js
const db = require('../config/db');

const sincronizarEvidencias = async (req, res) => {
    const { evidencias } = req.body;

    if (!evidencias || evidencias.length === 0) return res.json({ exito: true });

    try {
        const promesas = evidencias.map(ev => {
            if (ev.estado === 'eliminado') {
                // Borrado físico en MySQL si viene con la etiqueta de "eliminado"
                return db.query('DELETE FROM evidencias_expediente WHERE id = ?', [ev.id]);
            } else {
                
                // --- INICIO DE LA CORRECCIÓN DE ZONA HORARIA ---
                const fechaOriginal = new Date(ev.fecha_subida);
                const desfaseHorario = fechaOriginal.getTimezoneOffset() * 60000;
                const fechaAjustada = new Date(fechaOriginal.getTime() - desfaseHorario);
                
                const fechaMySQL = fechaAjustada.toISOString().slice(0, 19).replace('T', ' ');
                // --- FIN DE LA CORRECCIÓN ---

                // Si es nuevo, lo insertamos
                return db.query(`
                    INSERT IGNORE INTO evidencias_expediente 
                    (id, alumno_id, tipo, nombre_archivo, archivo_base64, fecha_subida) 
                    VALUES (?, ?, ?, ?, ?, ?)
                `, [ev.id, ev.alumno_id, ev.tipo, ev.nombre_archivo, ev.archivo_base64, fechaMySQL]);
            }
        });

        await Promise.all(promesas);
        res.json({ exito: true, mensaje: 'Evidencias sincronizadas correctamente' });
    } catch (error) {
        console.error('Error sincronizando evidencias:', error);
        res.status(500).json({ exito: false });
    }
};

module.exports = { sincronizarEvidencias };