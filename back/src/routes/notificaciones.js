const express = require('express');
const router = express.Router();
const notificacionesController = require('../controllers/notificacionesController');

// Listar notificaciones y total no leídas
router.get('/', notificacionesController.obtenerNotificaciones);

// Crear notificación
router.post('/', notificacionesController.crearNotificacion);

// Marcar todas las notificaciones como leídas
router.put('/marcar-todas', notificacionesController.marcarTodasLeidas);

// Marcar notificación individual como leída
router.put('/:id/leida', notificacionesController.marcarLeida);

// Eliminar notificación
router.delete('/:id', notificacionesController.eliminarNotificacion);

module.exports = router;
