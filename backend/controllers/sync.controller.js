// backend/controllers/sync.controller.js
const db = require('../config/db');

const descargarTodo = async (req, res) => {
    try {
        const [mensajes] = await db.query(`
            SELECT 
                me.id, me.alumno_id, me.emisor_id, me.contenido, me.fecha_hora, 
                u.nombre_completo AS emisor_nombre, 
                u.rol AS emisor_rol 
            FROM mensajes_expediente me
            LEFT JOIN Usuarios u ON me.emisor_id = u.id
        `);

        const [lecturas] = await db.query('SELECT * FROM lecturas_mensajes');
        const [boletines] = await db.query('SELECT * FROM boletines_expediente');
        const [evidencias] = await db.query('SELECT * FROM evidencias_expediente');
        const [objetivos] = await db.query('SELECT * FROM planificacion_objetivos'); 
        const [rutinas] = await db.query('SELECT * FROM rutina_docente');
        
        // CORRECCIÓN: Agregamos 'condicion_principal' a la consulta global de usuarios
        const [usuarios] = await db.query('SELECT id, nombre_completo, email, rol, foto_perfil FROM Usuarios'); 
        
        const [vinculaciones_docentes] = await db.query('SELECT alumno_id, docente_id FROM Docente_Alumno');

        // --- NUEVA CONSULTA: Descargamos las relaciones de los representantes ---
        const [vinculaciones_representantes] = await db.query('SELECT alumno_id, representante_id, parentesco FROM Representante_Alumno');

        const [reportes] = await db.query(`
            SELECT 
                rb.id, 
                rb.alumno_id, 
                rb.autor_id, 
                rb.tipo_reporte, 
                rb.categoria_reporte, 
                rb.contenido, 
                rb.fecha_hora,
                u.nombre_completo AS autor_nombre,
                u.rol AS autor_rol
            FROM reportes_bitacora rb
            LEFT JOIN Usuarios u ON rb.autor_id = u.id
        `); 

        res.json({
            exito: true,
            datos: {
                mensajes,
                lecturas, 
                boletines,
                evidencias,
                reportes,   
                objetivos,
                rutinas, 
                usuarios,
                vinculaciones_docentes,
                vinculaciones_representantes // <-- Inyectado al paquete general
            }
        });
    } catch (error) {
        console.error('Error descargando datos:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al descargar datos de MySQL' });
    }
};

module.exports = { descargarTodo };