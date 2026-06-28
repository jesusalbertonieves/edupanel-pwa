// backend/routes/docente.routes.js
const express = require('express');
const router = express.Router();
const docenteController = require('../controllers/docente.controller');

// Ruta para obtener los alumnos de un docente. 
router.get('/:id/alumnos', docenteController.obtenerMisAlumnos);
router.get('/alumnos/:alumno_id', docenteController.obtenerAlumnoDetalle);

module.exports = router;