// backend/controllers/boletines.controller.js
const db = require('../config/db');

const sincronizarBoletines = async (req, res) => {
    const { boletines } = req.body;

    if (!boletines || boletines.length === 0) return res.json({ exito: true });

    try {
        const promesas = boletines.map(bol => {
            // Si el boletín viene marcado con la etiqueta de "eliminado", lo borramos de MySQL
            if (bol.estado === 'eliminado') {
                return db.query('DELETE FROM boletines_expediente WHERE id = ?', [bol.id]);
            } 
            // Si no, significa que es uno nuevo y lo guardamos
            else {
                // --- INICIO DE LA CORRECCIÓN DE ZONA HORARIA ---
                const fechaOriginal = new Date(bol.fecha_subida);
                const desfaseHorario = fechaOriginal.getTimezoneOffset() * 60000;
                const fechaAjustada = new Date(fechaOriginal.getTime() - desfaseHorario);
                
                const fechaMySQL = fechaAjustada.toISOString().slice(0, 19).replace('T', ' ');
                // --- FIN DE LA CORRECCIÓN ---

                return db.query(`
                    INSERT IGNORE INTO boletines_expediente 
                    (id, alumno_id, nombre_archivo, archivo_base64, fecha_subida) 
                    VALUES (?, ?, ?, ?, ?)
                `, [bol.id, bol.alumno_id, bol.nombre_archivo, bol.archivo_base64, fechaMySQL]);
            }
        });

        await Promise.all(promesas);
        res.json({ exito: true, mensaje: 'Sincronización de boletines (Creación y Eliminación) completada' });
    } catch (error) {
        console.error('Error sincronizando boletines:', error);
        res.status(500).json({ exito: false });
    }
};

module.exports = { sincronizarBoletines };