const express = require('express');
const router = express.Router();
const vinculacionController = require('../controllers/vinculacion.controller');

router.get('/todas', vinculacionController.obtenerTodasLasVinculaciones);

// Obtener todas las vinculaciones de un alumno específico
router.get('/:alumno_id', vinculacionController.obtenerVinculaciones);

// Rutas para Docentes
router.post('/docente', vinculacionController.vincularDocente);
router.delete('/docente/:alumno_id/:docente_id', vinculacionController.desvincularDocente);

// Rutas para Representantes
router.post('/representante', vinculacionController.vincularRepresentante);
router.delete('/representante/:alumno_id/:representante_id', vinculacionController.desvincularRepresentante);

module.exports = router;