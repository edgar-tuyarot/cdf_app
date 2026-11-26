const { PedidoSinStock, Pedido, Producto, ProductoPedido, ProductoStock, sequelize } = require('../models');
const { Op } = require('sequelize');

/**
 * Reporte de Demanda Insatisfecha (Quiebres de Stock en Pedidos)
 */
exports.getDemandaInsatisfecha = async (req, res) => {
  try {
    const { desde, hasta, sucursal, codigo_producto } = req.query;

    const where = {};
    const pedidoWhere = {};

    // Filtro por rango de fechas
    if (desde && hasta) {
      where.fecha = {
        [Op.between]: [new Date(`${desde}T00:00:00.000Z`), new Date(`${hasta}T23:59:59.999Z`)]
      };
    } else if (desde) {
      where.fecha = { [Op.gte]: new Date(`${desde}T00:00:00.000Z`) };
    } else if (hasta) {
      where.fecha = { [Op.lte]: new Date(`${hasta}T23:59:59.999Z`) };
    }

    if (sucursal) {
      pedidoWhere.sucursal = sucursal;
    }

    if (codigo_producto) {
      where.codigo_producto = codigo_producto;
    }

    const sinStockRecords = await PedidoSinStock.findAll({
      where,
      include: [
        {
          model: Pedido,
          as: 'Pedido',
          where: Object.keys(pedidoWhere).length > 0 ? pedidoWhere : undefined,
          attributes: ['id', 'codigo', 'fecha', 'sucursal', 'estado', 'id_ubicacion']
        },
        {
          model: Producto,
          as: 'Producto',
          attributes: ['codigo', 'nombre', 'peso_pieza', 'peso_fraccion', 'activo'],
          include: [
            {
              model: ProductoStock,
              as: 'Stocks',
              where: { id_ubicacion: 1 },
              required: false,
              attributes: ['stock', 'kg_fraccionados']
            }
          ]
        }
      ],
      order: [
        ['fecha', 'DESC'],
        ['id', 'DESC']
      ]
    });

    if (sinStockRecords.length === 0) {
      return res.json({
        resumen: {
          totalCasos: 0,
          totalPedidosAfectados: 0,
          totalSucursalesAfectadas: 0,
          totalProductosDistintos: 0,
          topProductos: [],
          topSucursales: []
        },
        items: []
      });
    }

    // Obtener en paralelo los ProductoPedido correspondientes para saber qué cantidad se pidió
    const pedidoIds = [...new Set(sinStockRecords.map(r => r.id_pedido))];
    const codigosProd = [...new Set(sinStockRecords.map(r => r.codigo_producto))];

    const detallesPedido = await ProductoPedido.findAll({
      where: {
        id_pedido: { [Op.in]: pedidoIds },
        codigo_producto: { [Op.in]: codigosProd }
      },
      attributes: ['id_pedido', 'codigo_producto', 'pieza', 'fraccion', 'peso_enviado', 'cantidad_enviada', 'sin_stock', 'no_envia']
    });

    // Mapear ProductoPedido por clave "id_pedido_codigo_producto"
    const detalleMap = new Map();
    detallesPedido.forEach(d => {
      detalleMap.set(`${d.id_pedido}_${d.codigo_producto}`, d);
    });

    // Construir lista procesada de ítems
    const items = sinStockRecords.map(record => {
      const p = record.Pedido || {};
      const prod = record.Producto || {};
      const stockObj = prod.Stocks && prod.Stocks[0];
      const stockActual = parseFloat(stockObj?.stock || 0);
      const det = detalleMap.get(`${record.id_pedido}_${record.codigo_producto}`) || {};

      return {
        id: record.id,
        id_pedido: record.id_pedido,
        codigo_pedido: p.codigo || `#${record.id_pedido}`,
        fecha_pedido: p.fecha || record.fecha,
        fecha_registro: record.fecha,
        sucursal: p.sucursal || 'Desconocida',
        estado_pedido: p.estado || 'Desconocido',
        codigo_producto: record.codigo_producto,
        nombre_producto: prod.nombre || 'Producto no identificado',
        peso_pieza: prod.peso_pieza,
        stock_actual: stockActual,
        piezas_solicitadas: parseInt(det.pieza || 0, 10),
        fraccion_solicitada: parseFloat(det.fraccion || 0),
        piezas_enviadas: parseInt(det.cantidad_enviada || 0, 10),
        peso_enviado: parseFloat(det.peso_enviado || 0)
      };
    });

    // Métricas de Resumen
    const prodCounts = {};
    const sucursalCounts = {};
    const pedidosSet = new Set();
    const sucursalesSet = new Set();

    items.forEach(it => {
      pedidosSet.add(it.id_pedido);
      sucursalesSet.add(it.sucursal);

      // Conteo por producto
      if (!prodCounts[it.codigo_producto]) {
        prodCounts[it.codigo_producto] = {
          codigo: it.codigo_producto,
          nombre: it.nombre_producto,
          casos: 0,
          piezas_solicitadas: 0,
          fraccion_solicitada: 0,
          stock_actual: it.stock_actual
        };
      }
      prodCounts[it.codigo_producto].casos++;
      prodCounts[it.codigo_producto].piezas_solicitadas += it.piezas_solicitadas;
      prodCounts[it.codigo_producto].fraccion_solicitada += it.fraccion_solicitada;

      // Conteo por sucursal
      if (!sucursalCounts[it.sucursal]) {
        sucursalCounts[it.sucursal] = {
          sucursal: it.sucursal,
          casos: 0
        };
      }
      sucursalCounts[it.sucursal].casos++;
    });

    const topProductos = Object.values(prodCounts)
      .sort((a, b) => b.casos - a.casos)
      .slice(0, 10);

    const topSucursales = Object.values(sucursalCounts)
      .sort((a, b) => b.casos - a.casos);

    res.json({
      resumen: {
        totalCasos: items.length,
        totalPedidosAfectados: pedidosSet.size,
        totalSucursalesAfectadas: sucursalesSet.size,
        totalProductosDistintos: Object.keys(prodCounts).length,
        topProductos,
        topSucursales
      },
      items
    });
  } catch (error) {
    console.error('Error al generar reporte de demanda insatisfecha:', error);
    res.status(500).json({ error: 'Error interno al generar el reporte de demanda insatisfecha' });
  }
};
