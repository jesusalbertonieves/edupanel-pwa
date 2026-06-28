const express = require('express');
const router = express.Router();
const rutinaController = require('../controllers/rutina.controller');

router.post('/sync', rutinaController.sincronizarRutina);

module.exports = router;