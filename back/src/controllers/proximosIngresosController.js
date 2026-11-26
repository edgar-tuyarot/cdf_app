const { ProximoIngreso, Proveedor, Producto, sequelize } = require('../models');
const { Op } = require('sequelize');

// Obtener próximos ingresos con filtros flexibles
exports.getProximosIngresos = async (req, res) => {
  try {
    const { fecha, desde, hasta, mes, id_proveedor, estado } = req.query;
    const where = {};

    if (fecha) {
      where.fecha = fecha;
    } else if (desde && hasta) {
      where.fecha = { [Op.between]: [desde, hasta] };
    } else if (desde) {
      where.fecha = { [Op.gte]: desde };
    } else if (hasta) {
      where.fecha = { [Op.lte]: hasta };
    } else if (mes) {
      // mes formato YYYY-MM
      const startOfMonth = `${mes}-01`;
      const [year, month] = mes.split('-').map(Number);
      const lastDay = new Date(year, month, 0).getDate();
      const endOfMonth = `${mes}-${String(lastDay).padStart(2, '0')}`;
      where.fecha = { [Op.between]: [startOfMonth, endOfMonth] };
    }

    if (id_proveedor) {
      where.id_proveedor = id_proveedor;
    }

    if (estado) {
      where.estado = estado;
    }

    const ingresos = await ProximoIngreso.findAll({
      where,
      include: [
        {
          model: Proveedor,
          as: 'proveedor',
          attributes: ['id', 'nombre']
        },
        {
          model: Producto,
          as: 'producto',
          attributes: ['codigo', 'nombre', 'peso_pieza', 'peso_caja_vacia']
        }
      ],
      order: [
        ['fecha', 'ASC'],
        ['id_proveedor', 'ASC'],
        ['id', 'ASC']
      ]
    });

    res.json(ingresos);
  } catch (error) {
    console.error('Error al obtener próximos ingresos:', error);
    res.status(500).json({ error: 'Error al obtener los próximos ingresos' });
  }
};

// Crear uno o múltiples próximos ingresos
exports.crearProximoIngreso = async (req, res) => {
  const t = await sequelize.transaction();
  try {
    const body = req.body;
    let registrosACrear = [];

    // Caso 1: Se envía un array directo
    if (Array.isArray(body)) {
      registrosACrear = body.map(r => ({
        id_proveedor: r.id_proveedor || r.proveedor_id,
        fecha: r.fecha,
        codigo_producto: r.codigo_producto || r.producto_codigo,
        cajas: r.cajas || r.cantidad_cajas || 1,
        observaciones: r.observaciones || null,
        estado: r.estado || 'Pendiente',
        id_ubicacion: r.id_ubicacion || req.ubicacionId || 1
      }));
    }
    // Caso 2: Se envía objeto con items [{ codigo_producto, cajas }, ...]
    else if (body.items && Array.isArray(body.items) && body.items.length > 0) {
      registrosACrear = body.items.map(item => ({
        id_proveedor: body.id_proveedor || body.proveedor_id,
        fecha: body.fecha,
        codigo_producto: item.codigo_producto || item.producto_codigo,
        cajas: item.cajas || item.cantidad_cajas || 1,
        observaciones: body.observaciones || item.observaciones || null,
        estado: body.estado || item.estado || 'Pendiente',
        id_ubicacion: req.ubicacionId || 1
      }));
    }
    // Caso 3: Registro individual directo
    else {
      registrosACrear = [{
        id_proveedor: body.id_proveedor || body.proveedor_id,
        fecha: body.fecha,
        codigo_producto: body.codigo_producto || body.producto_codigo,
        cajas: body.cajas || body.cantidad_cajas || 1,
        observaciones: body.observaciones || null,
        estado: body.estado || 'Pendiente',
        id_ubicacion: req.ubicacionId || 1
      }];
    }

    // Validar cada elemento
    for (const r of registrosACrear) {
      if (!r.id_proveedor) {
        await t.rollback();
        return res.status(400).json({ error: 'El proveedor es requerido' });
      }
      if (!r.fecha) {
        await t.rollback();
        return res.status(400).json({ error: 'La fecha es requerida' });
      }
      if (!r.codigo_producto) {
        await t.rollback();
        return res.status(400).json({ error: 'El producto es requerido' });
      }
      if (r.cajas === undefined || r.cajas === null || Number(r.cajas) <= 0) {
        await t.rollback();
        return res.status(400).json({ error: 'La cantidad de cajas debe ser mayor a 0' });
      }
    }

    const creados = await ProximoIngreso.bulkCreate(registrosACrear, { transaction: t });
    await t.commit();

    // Obtener creados con relaciones
    const ids = creados.map(c => c.id);
    const resultado = await ProximoIngreso.findAll({
      where: { id: ids },
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Producto, as: 'producto', attributes: ['codigo', 'nombre', 'peso_pieza', 'peso_caja_vacia'] }
      ]
    });

    res.status(201).json(Array.isArray(body) || (body.items && body.items.length > 1) ? resultado : resultado[0]);
  } catch (error) {
    await t.rollback();
    console.error('Error al registrar próximo ingreso:', error);
    res.status(500).json({ error: 'Error al registrar el próximo ingreso: ' + error.message });
  }
};

// Actualizar un próximo ingreso
exports.actualizarProximoIngreso = async (req, res) => {
  try {
    const { id } = req.params;
    const { fecha, codigo_producto, cajas, id_proveedor, estado, observaciones } = req.body;

    const ingreso = await ProximoIngreso.findByPk(id);
    if (!ingreso) {
      return res.status(404).json({ error: 'Próximo ingreso no encontrado' });
    }

    if (fecha !== undefined) ingreso.fecha = fecha;
    if (codigo_producto !== undefined) ingreso.codigo_producto = codigo_producto;
    if (cajas !== undefined) ingreso.cajas = cajas;
    if (id_proveedor !== undefined) ingreso.id_proveedor = id_proveedor;
    if (estado !== undefined) ingreso.estado = estado;
    if (observaciones !== undefined) ingreso.observaciones = observaciones;

    await ingreso.save();

    const actualizado = await ProximoIngreso.findByPk(id, {
      include: [
        { model: Proveedor, as: 'proveedor', attributes: ['id', 'nombre'] },
        { model: Producto, as: 'producto', attributes: ['codigo', 'nombre', 'peso_pieza', 'peso_caja_vacia'] }
      ]
    });

    res.json(actualizado);
  } catch (error) {
    console.error('Error al actualizar próximo ingreso:', error);
    res.status(500).json({ error: 'Error al actualizar el próximo ingreso' });
  }
};

// Eliminar un próximo ingreso
exports.eliminarProximoIngreso = async (req, res) => {
  try {
    const { id } = req.params;
    const ingreso = await ProximoIngreso.findByPk(id);
    if (!ingreso) {
      return res.status(404).json({ error: 'Próximo ingreso no encontrado' });
    }

    await ingreso.destroy();
    res.json({ message: 'Próximo ingreso eliminado correctamente', id });
  } catch (error) {
    console.error('Error al eliminar próximo ingreso:', error);
    res.status(500).json({ error: 'Error al eliminar el próximo ingreso' });
  }
};
