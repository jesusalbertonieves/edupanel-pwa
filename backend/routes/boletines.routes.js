const express = require('express');
const router = express.Router();
const boletinesController = require('../controllers/boletines.controller');

router.post('/sincronizar', boletinesController.sincronizarBoletines);

module.exports = router;