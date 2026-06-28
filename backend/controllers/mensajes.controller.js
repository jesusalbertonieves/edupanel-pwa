// backend/controllers/mensajes.controller.js
const db = require('../config/db');

const sincronizarMensajes = async (req, res) => {
    const { mensajes } = req.body;

    if (!mensajes || mensajes.length === 0) {
        return res.json({ exito: true, mensaje: 'No hay mensajes.' });
    }

    try {
        // Cambiamos el .map por un bucle for...of para asegurar la secuencia y evitar errores de sintaxis del driver
        for (const msg of mensajes) {
            
            // --- CORRECCIÓN DE ZONA HORARIA ---
            const fechaOriginal = new Date(msg.fecha_hora);
            const desfaseHorario = fechaOriginal.getTimezoneOffset() * 60000;
            const fechaAjustada = new Date(fechaOriginal.getTime() - desfaseHorario);
            const fechaMySQL = fechaAjustada.toISOString().slice(0, 19).replace('T', ' ');
            
            // 1. Guardar el mensaje principal (Omitimos la columna 'leido')
            await db.query(`
                INSERT INTO mensajes_expediente 
                (id, alumno_id, emisor_id, contenido, fecha_hora) 
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE 
                contenido = VALUES(contenido)
            `, [msg.id, msg.alumno_id, msg.emisor_id, msg.contenido, fechaMySQL]);

            // 2. LÓGICA FAN-OUT: Buscar a todos los destinatarios de este expediente
            const [docentes] = await db.query('SELECT docente_id FROM Docente_Alumno WHERE alumno_id = ?', [msg.alumno_id]);
            const [reps] = await db.query('SELECT representante_id FROM Representante_Alumno WHERE alumno_id = ?', [msg.alumno_id]);

            const destinatarios = [];
            // Agregamos a todos excepto al que escribió el mensaje
            docentes.forEach(d => { if (d.docente_id !== msg.emisor_id) destinatarios.push(d.docente_id) });
            reps.forEach(r => { if (r.representante_id !== msg.emisor_id) destinatarios.push(r.representante_id) });

            // 3. MODELO VOLÁTIL: Inserción segura e individual para cada destinatario en formato VARCHAR
            for (const uId of destinatarios) {
                await db.query(
                    'INSERT IGNORE INTO lecturas_mensajes (mensaje_id, usuario_id) VALUES (?, ?)', 
                    [msg.id, uId]
                );
            }
        }

        // Enviamos la respuesta exitosa una vez que TODO el bucle finalice correctamente
        res.json({ exito: true, mensaje: 'Mensajes sincronizados' });
    } catch (error) {
        console.error('Error sincronizando mensajes:', error);
        res.status(500).json({ exito: false, mensaje: 'Error del servidor al sincronizar mensajes' });
    }
};

const sincronizarLecturas = async (req, res) => {
    const { lecturas } = req.body;

    if (!lecturas || lecturas.length === 0) {
        return res.json({ exito: true, mensaje: 'No hay lecturas pendientes.' });
    }

    try {
        const promesas = lecturas.map(lectura => {
            return db.query(`
                DELETE FROM lecturas_mensajes 
                WHERE mensaje_id = ? AND usuario_id = ?
            `, [lectura.mensaje_id, lectura.usuario_id]);
        });

        await Promise.all(promesas);
        res.json({ exito: true, mensaje: 'Lecturas eliminadas correctamente' });
    } catch (error) {
        console.error('Error al sincronizar lecturas:', error);
        res.status(500).json({ exito: false, mensaje: 'Error del servidor al eliminar lecturas' });
    }
};

module.exports = { 
    sincronizarMensajes,
    sincronizarLecturas 
};