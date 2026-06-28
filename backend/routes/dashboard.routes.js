const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');

router.get('/metricas', dashboardController.obtenerMetricasAdmin);
router.get('/usuarios', dashboardController.obtenerTodosLosUsuarios);

module.exports = router;