// backend/routes/grupos.routes.js
const express = require('express');
const router = express.Router();
const { ejecutarMovimientoMasivo } = require('../controllers/grupos.controller');

// POST /api/grupos/mover
router.post('/mover', ejecutarMovimientoMasivo);

module.exports = router;