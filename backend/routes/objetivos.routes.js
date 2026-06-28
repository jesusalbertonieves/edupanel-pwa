const express = require('express');
const router = express.Router();
const objetivosController = require('../controllers/objetivos.controller');

router.post('/sincronizar', objetivosController.sincronizarObjetivos);

module.exports = router;