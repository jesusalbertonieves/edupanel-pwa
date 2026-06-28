// backend/routes/alumnos.routes.js
const express = require('express');
const router = express.Router();
const alumnosController = require('../controllers/alumnos.controller');

// Definimos la ruta GET para el Docente
router.get('/docente/:docenteId', alumnosController.obtenerAlumnosPorDocente);

// --- NUEVA RUTA GET PARA EL REPRESENTANTE ---
// Esta es la ruta exacta que llama PortalFamiliar.jsx
router.get('/representante/:id', alumnosController.obtenerAlumnosDeRepresentante);

module.exports = router;