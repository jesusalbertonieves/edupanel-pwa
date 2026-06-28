// backend/controllers/grupos.controller.js
const db = require('../config/db');

const ejecutarMovimientoMasivo = async (req, res) => {
    const { accion, docenteOrigenId, docenteDestinoId } = req.body;

    // Validaciones de seguridad
    if (!accion || !docenteOrigenId || !docenteDestinoId) {
        return res.status(400).json({ exito: false, mensaje: 'Faltan datos para ejecutar la acción.' });
    }
    if (docenteOrigenId === docenteDestinoId) {
        return res.status(400).json({ exito: false, mensaje: 'El docente de origen y destino no pueden ser el mismo.' });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        if (accion === 'traspasar') {
            // TRASPASO SIMPLE: Todos los de A pasan a B
            await connection.query(
                'UPDATE Docente_Alumno SET docente_id = ? WHERE docente_id = ?',
                [docenteDestinoId, docenteOrigenId]
            );
        } 
        else if (accion === 'intercambiar') {
            // EL SWAP PERFECTO: Intercambio simultáneo usando CASE para respetar la Foreign Key
            await connection.query(
                `UPDATE Docente_Alumno 
                 SET docente_id = CASE 
                     WHEN docente_id = ? THEN ? 
                     WHEN docente_id = ? THEN ? 
                 END 
                 WHERE docente_id IN (?, ?)`,
                [
                    docenteOrigenId, docenteDestinoId, // Si es el Origen, ponle el ID del Destino
                    docenteDestinoId, docenteOrigenId, // Si es el Destino, ponle el ID del Origen
                    docenteOrigenId, docenteDestinoId  // Condición: Solo afecta a estos dos profesores
                ]
            );
        } else {
            throw new Error('Acción no reconocida');
        }

        await connection.commit();
        res.json({ exito: true, mensaje: 'Movimiento de grupos ejecutado correctamente.' });

    } catch (error) {
        await connection.rollback();
        console.error('Error en el movimiento masivo:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno al mover los grupos.' });
    } finally {
        connection.release();
    }
};

module.exports = { ejecutarMovimientoMasivo };