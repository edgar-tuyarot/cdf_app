const express = require('express');
const router = express.Router();
const proximosIngresosController = require('../controllers/proximosIngresosController');

router.get('/', proximosIngresosController.getProximosIngresos);
router.post('/', proximosIngresosController.crearProximoIngreso);
router.put('/:id', proximosIngresosController.actualizarProximoIngreso);
router.delete('/:id', proximosIngresosController.eliminarProximoIngreso);

module.exports = router;
