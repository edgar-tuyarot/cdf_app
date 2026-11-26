const express = require('express');
const router = express.Router();
const relevamientoController = require('../controllers/relevamientoStockController');

// Obtener productos habilitados para una sucursal (para el formulario móvil)
router.get('/productos/:idSucursal', relevamientoController.getProductosPorSucursal);

// Guardar relevamiento de stock
router.post('/', relevamientoController.guardarRelevamiento);

// Obtener historial de relevamientos
router.get('/historial', relevamientoController.obtenerHistorial);

// Obtener productos sin stock por sucursal específica
router.get('/sin-stock/:idSucursal', relevamientoController.getProductosSinStockPorSucursal);

// Obtener matriz comparativa general de todas las sucursales y productos
router.get('/matriz', relevamientoController.getMatrizExistenciaSucursales);

// Obtener detalle de un relevamiento por ID
router.get('/:id', relevamientoController.obtenerDetalle);

module.exports = router;
