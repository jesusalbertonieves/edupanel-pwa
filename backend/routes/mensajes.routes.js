// backend/routes/mensajes.routes.js (o el nombre que tenga en tu proyecto)
const express = require('express');
const router = express.Router();
const mensajesController = require('../controllers/mensajes.controller'); // Asegúrate de que apunte al controlador correcto

// La ruta que ya tenías y que funciona perfectamente
router.post('/sincronizar', mensajesController.sincronizarMensajes);

router.post('/lecturas/sincronizar', mensajesController.sincronizarLecturas);

module.exports = router;