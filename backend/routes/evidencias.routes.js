const express = require('express');
const router = express.Router();
const evidenciasController = require('../controllers/evidencias.controller');

router.post('/sincronizar', evidenciasController.sincronizarEvidencias);

module.exports = router;