const db = require('../config/db');

const sincronizarBitacora = async (req, res) => {
    // 1. Recibimos la lista de reportes que manda React
    const { reportes } = req.body;

    // 2. Si la lista viene vacía, le decimos a React que todo está bien y detenemos la función
    if (!reportes || reportes.length === 0) {
        return res.json({ exito: true, mensaje: 'No hay reportes nuevos' });
    }

    try {
        // 3. Preparamos una orden de guardado (INSERT) por cada reporte en la lista
        const promesasInsercion = reportes.map(reporte => {
            
            // --- INICIO DE LA CORRECCIÓN DE ZONA HORARIA ---
            // A. Convertimos el texto que llega de React en un objeto de Fecha real
            const fechaOriginal = new Date(reporte.fecha_hora_local);
            
            // B. Calculamos la diferencia de tu zona horaria en milisegundos
            const desfaseHorario = fechaOriginal.getTimezoneOffset() * 60000;
            
            // C. Creamos una nueva fecha restando ese desfase para forzar tu hora local
            const fechaAjustada = new Date(fechaOriginal.getTime() - desfaseHorario);
            
            // D. Formateamos para MySQL. Como ya ajustamos la hora, al cortar la "Z" los números serán exactos
            const fechaMySQL = fechaAjustada.toISOString().slice(0, 19).replace('T', ' ');
            // --- FIN DE LA CORRECCIÓN ---

            // INSERT IGNORE evita que un reporte se guarde dos veces por accidente
            return db.query(`
                INSERT IGNORE INTO reportes_bitacora 
                (id, alumno_id, autor_id, tipo_reporte, categoria_reporte, contenido, fecha_hora) 
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [
                reporte.id, 
                reporte.alumno_id, 
                reporte.autor_id, 
                reporte.tipo_reporte, 
                reporte.categoria_reporte, 
                reporte.contenido, 
                fechaMySQL
            ]);
        });

        // 4. Ejecutamos todas las órdenes al mismo tiempo
        await Promise.all(promesasInsercion);

        // 5. Le respondemos a React que tuvimos éxito
        res.json({ exito: true, mensaje: 'Reportes guardados en MySQL con hora exacta' });

    } catch (error) {
        console.error('Error al guardar en MySQL:', error);
        res.status(500).json({ exito: false, mensaje: 'Error del servidor' });
    }
};

module.exports = {
    sincronizarBitacora
};