const express = require('express');
const router = express.Router();
const usuarioController = require('../controllers/usuario.controller');

// Esta es la URL exacta que tu syncService en React está intentando golpear
router.post('/nuevo', usuarioController.crearUsuario);

router.delete('/:id', usuarioController.eliminarUsuario);

router.put('/:id', usuarioController.actualizarUsuario);

module.exports = router;