const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

// Ruta pública para iniciar sesión
router.post('/login', authController.login);

router.post('/forgot-password', authController.solicitarCodigo);
router.post('/verify-code', authController.verificarCodigo);
router.post('/reset-password', authController.cambiarContrasena);

module.exports = router;