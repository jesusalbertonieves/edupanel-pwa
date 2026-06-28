const db = require('../config/db');

const obtenerTodasLasVinculaciones = async (req, res) => {
    try {
        // Traemos las tablas pivote crudas
        const [docentes] = await db.query('SELECT docente_id, alumno_id FROM Docente_Alumno');
        const [representantes] = await db.query('SELECT representante_id, alumno_id, parentesco FROM Representante_Alumno');
        
        res.json({ 
            exito: true, 
            datos: { docentes, representantes } 
        });

    } catch (error) {
        console.error('Error al obtener todas las vinculaciones:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

const obtenerVinculaciones = async (req, res) => {
    const { alumno_id } = req.params;

    try {
        // Buscamos los docentes vinculados
        const [docentes] = await db.query(`
            SELECT u.id, u.nombre_completo, u.foto_perfil, u.rol
            FROM Docente_Alumno da
            JOIN Usuarios u ON da.docente_id = u.id
            WHERE da.alumno_id = ?
        `, [alumno_id]);

        // Buscamos los representantes vinculados (incluyendo el parentesco)
        const [representantes] = await db.query(`
            SELECT u.id, u.nombre_completo, u.foto_perfil, u.rol, ra.parentesco
            FROM Representante_Alumno ra
            JOIN Usuarios u ON ra.representante_id = u.id
            WHERE ra.alumno_id = ?
        `, [alumno_id]);

        res.json({ 
            exito: true, 
            datos: { docentes, representantes } 
        });

    } catch (error) {
        console.error('Error al obtener vinculaciones:', error);
        res.status(500).json({ exito: false, mensaje: 'Error interno del servidor' });
    }
};

// 2. Asignar un Docente a un Estudiante
const vincularDocente = async (req, res) => {
    try {
        const { alumno_id, docente_id } = req.body;
        // Usamos INSERT IGNORE por si el administrador hace doble clic por error, no crashee la BD
        await db.query(
            'INSERT IGNORE INTO Docente_Alumno (docente_id, alumno_id) VALUES (?, ?)',
            [docente_id, alumno_id]
        );
        res.status(201).json({ exito: true, mensaje: 'Docente vinculado exitosamente' });
    } catch (error) {
        console.error('Error al vincular docente:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al vincular docente' });
    }
};

// 3. Quitar un Docente de un Estudiante
const desvincularDocente = async (req, res) => {
    const { alumno_id, docente_id } = req.params;
    try {
        await db.query(
            'DELETE FROM Docente_Alumno WHERE alumno_id = ? AND docente_id = ?',
            [alumno_id, docente_id]
        );
        res.json({ exito: true, mensaje: 'Docente desvinculado' });
    } catch (error) {
        console.error('Error al desvincular docente:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al desvincular docente' });
    }
};

// 4. Asignar un Representante a un Estudiante (Requiere Parentesco)
const vincularRepresentante = async (req, res) => {
    const { alumno_id, representante_id, parentesco } = req.body;
    try {
        await db.query(
            'INSERT IGNORE INTO Representante_Alumno (representante_id, alumno_id, parentesco) VALUES (?, ?, ?)',
            [representante_id, alumno_id, parentesco || 'Tutor']
        );
        res.status(201).json({ exito: true, mensaje: 'Representante vinculado exitosamente' });
    } catch (error) {
        console.error('Error al vincular representante:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al vincular representante' });
    }
};

// 5. Quitar un Representante de un Estudiante
const desvincularRepresentante = async (req, res) => {
    const { alumno_id, representante_id } = req.params;
    try {
        await db.query(
            'DELETE FROM Representante_Alumno WHERE alumno_id = ? AND representante_id = ?',
            [alumno_id, representante_id]
        );
        res.json({ exito: true, mensaje: 'Representante desvinculado' });
    } catch (error) {
        console.error('Error al desvincular representante:', error);
        res.status(500).json({ exito: false, mensaje: 'Error al desvincular representante' });
    }
};



module.exports = {
    obtenerTodasLasVinculaciones,
    obtenerVinculaciones,
    vincularDocente,
    desvincularDocente,
    vincularRepresentante,
    desvincularRepresentante
};