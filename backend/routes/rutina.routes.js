const express = require('express');
const router = express.Router();
const rutinaController = require('../controllers/rutina.controller');

router.post('/sync', rutinaController.sincronizarRutina);

router.delete('/:id', rutinaController.eliminarRutina);

module.exports = router;