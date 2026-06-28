const express = require('express');
const router = express.Router();
const bitacoraController = require('../controllers/bitacora.controller');

// Cuando React haga una petición POST a /api/bitacora/sincronizar, se ejecutará el controlador
router.post('/sincronizar', bitacoraController.sincronizarBitacora);

module.exports = router;