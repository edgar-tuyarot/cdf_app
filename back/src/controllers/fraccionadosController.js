const { Fraccionado, Producto, LogConversion, ProductoStock, ProductoVencimiento, Ubicacion, Notificacion, sequelize } = require('../models');
const wmsService = require('../services/wmsService');

// Obtener todos los fraccionados con los nombres de sus productos asociados
exports.obtenerFraccionados = async (req, res) => {
  try {
    const id_ubicacion = req.ubicacionId;
    const { Op } = require('sequelize');

    // 1. Sincronización automática con Catálogo:
    // Asegurar que cada producto activo que tenga 'codigo_fraccionado' tenga su registro en 'fraccionados'
    const productosMadre = await Producto.findAll({
      where: {
        codigo_fraccionado: {
          [Op.ne]: null,
          [Op.notIn]: ['', ' ']
        },
        activo: true
      }
    });

    for (const p of productosMadre) {
      const [fracc, created] = await Fraccionado.findOrCreate({
        where: {
          id_ubicacion,
          codigo_producto_original: p.codigo
        },
        defaults: {
          id_ubicacion,
          codigo_producto_original: p.codigo,
          codigo_fraccionado: p.codigo_fraccionado.trim(),
          peso_a_fraccionar: 0,
          peso_a_descontar: 0
        }
      });

      // Si cambió el producto destino en el catálogo, sincronizarlo en la plantilla
      if (!created && fracc.codigo_fraccionado !== p.codigo_fraccionado.trim()) {
        fracc.codigo_fraccionado = p.codigo_fraccionado.trim();
        await fracc.save();
      }
    }

    // 2. Traer todos los registros de la ubicación
    const fraccionados = await Fraccionado.findAll({
      where: { id_ubicacion },
      include: [
        { 
          model: Producto, 
          as: 'ProductoOriginal', 
          attributes: ['codigo', 'nombre', 'codigo_fraccionado', 'activo'],
          include: [{
            model: ProductoStock,
            as: 'Stocks',
            where: { id_ubicacion },
            required: false,
            attributes: ['stock']
          }]
        },
        { 
          model: Producto, 
          as: 'ProductoFraccionado', 
          attributes: ['codigo', 'nombre'],
          include: [{
            model: ProductoStock,
            as: 'Stocks',
            where: { id_ubicacion },
            required: false,
            attributes: ['stock']
          }]
        }
      ],
      order: [['id', 'ASC']]
    });

    const mapped = fraccionados.map(f => {
      const json = f.toJSON();
      const origStockObj = f.ProductoOriginal?.Stocks?.[0];
      const destStockObj = f.ProductoFraccionado?.Stocks?.[0];
      json.stock_origen = origStockObj ? (parseFloat(origStockObj.stock) || 0) : 0;
      json.stock_destino = destStockObj ? (parseFloat(destStockObj.stock) || 0) : 0;
      return json;
    });

    res.json(mapped);
  } catch (error) {
    console.error('Error al obtener fraccionados:', error);
    res.status(500).json({ error: 'Error al obtener fraccionados' });
  }
};

// Obtener un registro de fraccionado por ID
exports.obtenerFraccionadoPorId = async (req, res) => {
  try {
    const { id } = req.params;
    const id_ubicacion = req.ubicacionId;
    const fraccionado = await Fraccionado.findOne({
      where: { id, id_ubicacion },
      include: [
        { model: Producto, as: 'ProductoOriginal', attributes: ['nombre'] },
        { model: Producto, as: 'ProductoFraccionado', attributes: ['nombre'] }
      ]
    });
    if (!fraccionado) {
      return res.status(404).json({ error: 'Registro fraccionado no encontrado o no pertenece a su ubicacion' });
    }
    res.json(fraccionado);
  } catch (error) {
    console.error('Error al obtener fraccionado por ID:', error);
    res.status(500).json({ error: 'Error al obtener el fraccionado' });
  }
};

// Crear un nuevo registro de fraccionado (vincula en catálogo y en plantilla)
exports.crearFraccionado = async (req, res) => {
  try {
    const { codigo_producto_original, peso_a_fraccionar, codigo_fraccionado, peso_a_descontar } = req.body;
    const id_ubicacion = req.ubicacionId;

    if (!codigo_producto_original || !codigo_fraccionado) {
      return res.status(400).json({ error: 'Los campos "codigo_producto_original" y "codigo_fraccionado" son obligatorios.' });
    }

    // Validar producto original
    const originalExiste = await Producto.findByPk(codigo_producto_original);
    if (!originalExiste) {
      return res.status(400).json({ error: `El producto original con código ${codigo_producto_original} no existe.` });
    }

    // Validar producto fraccionado
    const fraccionadoExiste = await Producto.findByPk(codigo_fraccionado);
    if (!fraccionadoExiste) {
      return res.status(400).json({ error: `El producto fraccionado con código ${codigo_fraccionado} no existe.` });
    }

    // Validar unicidad estricta: un producto original no puede tener más de una conversión
    const yaExiste = await Fraccionado.findOne({
      where: { codigo_producto_original, id_ubicacion }
    });
    if (yaExiste) {
      return res.status(400).json({ 
        error: `Ya existe una conversión registrada para el producto ${codigo_producto_original} (ID #${yaExiste.id} hacia ${yaExiste.codigo_fraccionado}).` 
      });
    }

    // Actualizar catálogo para que sea la única fuente de la verdad
    originalExiste.codigo_fraccionado = String(codigo_fraccionado).trim();
    await originalExiste.save();

    const nuevoFraccionado = await Fraccionado.create({
      codigo_producto_original,
      peso_a_fraccionar: peso_a_fraccionar || 0,
      codigo_fraccionado: String(codigo_fraccionado).trim(),
      peso_a_descontar: peso_a_descontar || 0,
      id_ubicacion
    });

    res.status(201).json({
      mensaje: 'Registro fraccionado creado exitosamente',
      fraccionado: nuevoFraccionado
    });
  } catch (error) {
    console.error('Error al crear fraccionado:', error);
    res.status(500).json({ error: error.message || 'Error al registrar el fraccionado' });
  }
};

// Actualizar un registro de fraccionado
exports.actualizarFraccionado = async (req, res) => {
  try {
    const { id } = req.params;
    const id_ubicacion = req.ubicacionId;
    const fraccionado = await Fraccionado.findOne({ where: { id, id_ubicacion } });
    if (!fraccionado) {
      return res.status(404).json({ error: 'Registro fraccionado no encontrado o no pertenece a su ubicacion' });
    }

    if (req.body.codigo_producto_original && req.body.codigo_producto_original !== fraccionado.codigo_producto_original) {
      const originalExiste = await Producto.findByPk(req.body.codigo_producto_original);
      if (!originalExiste) {
        return res.status(400).json({ error: `El producto original con código ${req.body.codigo_producto_original} no existe.` });
      }
      const yaExiste = await Fraccionado.findOne({
        where: { codigo_producto_original: req.body.codigo_producto_original, id_ubicacion }
      });
      if (yaExiste && yaExiste.id !== parseInt(id, 10)) {
        return res.status(400).json({ error: `Ya existe una plantilla de conversión para el producto original ${req.body.codigo_producto_original}.` });
      }
    }

    if (req.body.codigo_fraccionado) {
      const fraccionadoExiste = await Producto.findByPk(req.body.codigo_fraccionado);
      if (!fraccionadoExiste) {
        return res.status(400).json({ error: `El producto fraccionado con código ${req.body.codigo_fraccionado} no existe.` });
      }
      // Actualizar también en el catálogo para mantener integridad
      await Producto.update(
        { codigo_fraccionado: String(req.body.codigo_fraccionado).trim() },
        { where: { codigo: fraccionado.codigo_producto_original } }
      );
    }

    await fraccionado.update(req.body);

    res.json({
      mensaje: 'Registro fraccionado actualizado exitosamente',
      fraccionado
    });
  } catch (error) {
    console.error('Error al actualizar fraccionado:', error);
    res.status(500).json({ error: error.message || 'Error al actualizar el fraccionado' });
  }
};

// Eliminar un registro de fraccionado (desvincula en catálogo y elimina la plantilla)
exports.eliminarFraccionado = async (req, res) => {
  try {
    const { id } = req.params;
    const id_ubicacion = req.ubicacionId;
    const fraccionado = await Fraccionado.findOne({ where: { id, id_ubicacion } });
    if (!fraccionado) {
      return res.status(404).json({ error: 'Registro fraccionado no encontrado o no pertenece a su ubicacion' });
    }

    const codOriginal = fraccionado.codigo_producto_original;

    // Desvincular en el catálogo de productos (fuente de la verdad)
    await Producto.update(
      { codigo_fraccionado: null },
      { where: { codigo: codOriginal } }
    );

    // Eliminar la plantilla en todas las ubicaciones
    await Fraccionado.destroy({
      where: { codigo_producto_original: codOriginal }
    });

    res.json({ mensaje: `Conversión desvinculada del catálogo y eliminada exitosamente para el producto ${codOriginal}.` });
  } catch (error) {
    console.error('Error al eliminar fraccionado:', error);
    res.status(500).json({ error: 'Error al eliminar el fraccionado' });
  }
};

exports.procesarFraccionamiento = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { usuario } = req.body;
    let { comprobante } = req.body;
    const id_ubicacion = req.ubicacionId;

    // 1. Buscar registro fraccionado
    const fraccionado = await Fraccionado.findOne({ where: { id, id_ubicacion }, transaction });
    if (!fraccionado) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Registro fraccionado no encontrado o no pertenece a su ubicacion.' });
    }

    const valPesoAFraccionar = parseFloat(fraccionado.peso_a_fraccionar) || 0;
    const valPesoADescontar = parseFloat(fraccionado.peso_a_descontar) || 0;
    const codigoDestino = fraccionado.codigo_fraccionado;

    if (valPesoAFraccionar <= 0) {
      await transaction.rollback();
      return res.status(400).json({ error: 'No hay peso a fraccionar en este registro (el peso es 0).' });
    }

    // 2. Buscar producto fraccionado (destino) y original
    const productoDestino = await Producto.findByPk(codigoDestino, { transaction });
    if (!productoDestino) {
      await transaction.rollback();
      return res.status(400).json({ error: `El producto fraccionado de destino con código ${codigoDestino} no existe.` });
    }
    const productoOriginal = await Producto.findByPk(fraccionado.codigo_producto_original, { transaction });

    // 3. Preparar e invocar Orden de Ajuste en BlockWMS sincrónicamente (Baja ID 57 y Alta ID 28)
    let idOrdenWms = null;
    const wmsItems = [];
    if (valPesoADescontar > 0) {
      wmsItems.push({
        codigoProducto: fraccionado.codigo_producto_original,
        codigoBarra: productoOriginal?.codigo_barra || '',
        cantidad: valPesoADescontar,
        operador: 'resta',
        idMotivo: '57' // 57 = Baja Fiam p/ Envasado al vacío
      });
    }
    if (valPesoAFraccionar > 0) {
      wmsItems.push({
        codigoProducto: fraccionado.codigo_fraccionado,
        codigoBarra: productoDestino?.codigo_barra || '',
        cantidad: valPesoAFraccionar,
        operador: 'suma',
        idMotivo: '28' // 28 = Elaboración del Sector
      });
    }

    if (wmsItems.length > 0) {
      // Para conversiones en CD Chaco, el sitio en Block WMS es estrictamente 194326 (Distribución Chaco - Depot 026)
      const siteId = '194326';
      const wmsCreds = {
        sessionId: req.headers['x-wms-session-id'] || req.body?.sessionId || '',
        siteId,
        host: req.headers['x-wms-host'] || req.body?.host || 'http://192.168.10.2'
      };

      try {
        console.log(`[WMS-Conversión] Emitiendo orden de ajuste en BlockWMS para conversión #${id}...`);
        const resWms = await wmsService.ejecutarAjusteMultipleWMS({
          items: wmsItems,
          observaciones: `Conversión Fraccionados (ID: ${id})`,
          ...wmsCreds
        });
        if (resWms && resWms.idOrdenes) {
          idOrdenWms = String(resWms.idOrdenes);
          console.log(`[WMS-Conversión] Orden de ajuste #${idOrdenWms} completada y confirmada con éxito en BlockWMS.`);
        }
      } catch (errWms) {
        console.error('[WMS-Conversión] Error al emitir orden en BlockWMS:', errWms.message);
        await transaction.rollback();
        return res.status(500).json({ error: `Error en BlockWMS: ${errWms.message || 'No se pudo comunicar con BlockWMS'}` });
      }
    }

    // El comprobante oficial es el número retornado por BlockWMS (o manual si existe, o fallback automático)
    const numComprobante = idOrdenWms || comprobante || `CONV-${Date.now().toString().slice(-6)}`;

    // 4. Sumar peso_a_fraccionar a stock del ProductoStock
    const [pStockRecord, created] = await ProductoStock.findOrCreate({
      where: { codigo_producto: codigoDestino, id_ubicacion },
      defaults: { stock: 0.0000 },
      transaction
    });
    const kilosCalculadoActual = parseFloat(pStockRecord.stock) || 0;
    pStockRecord.stock = kilosCalculadoActual + valPesoAFraccionar;
    await pStockRecord.save({ 
      transaction,
      tipo_movimiento: 'CONVERSION',
      concepto: `Ingreso de stock por fraccionamiento de ${valPesoAFraccionar.toFixed(3)} kg del producto original ${fraccionado.codigo_producto_original} (Orden Block: ${numComprobante})`
    });

    // 5. Crear el registro en el log de conversiones con id_orden_wms y comprobante
    const nuevoLog = await LogConversion.create({
      id_ubicacion,
      codigo_producto_original: fraccionado.codigo_producto_original,
      peso_descontado: valPesoADescontar,
      codigo_fraccionado: fraccionado.codigo_fraccionado,
      peso_fraccionado: valPesoAFraccionar,
      comprobante: numComprobante,
      id_orden_wms: idOrdenWms,
      usuario: usuario || 'Sistema',
      fecha: new Date()
    }, { transaction });

    // 6. Deducción por FEFO en ProductoVencimiento para el producto original
    const pesoADescontarVenc = valPesoADescontar > 0 ? valPesoADescontar : valPesoAFraccionar;
    if (pesoADescontarVenc > 0) {
      const vencimientos = await ProductoVencimiento.findAll({
        where: { codigo_producto: fraccionado.codigo_producto_original, id_ubicacion },
        order: [['vencimiento', 'ASC']],
        transaction
      });

      let remainingWeightToDeduct = pesoADescontarVenc;
      for (const v of vencimientos) {
        if (remainingWeightToDeduct <= 0) break;
        const currentPeso = parseFloat(v.peso) || 0;
        if (currentPeso <= remainingWeightToDeduct) {
          remainingWeightToDeduct -= currentPeso;
          await v.destroy({ transaction });
        } else {
          v.peso = parseFloat((currentPeso - remainingWeightToDeduct).toFixed(3));
          remainingWeightToDeduct = 0;
          await v.save({ transaction });
        }
      }
    }

    // 7. Limpiar los pesos del registro fraccionado (poner a 0)
    fraccionado.peso_a_fraccionar = 0;
    fraccionado.peso_a_descontar = 0;
    await fraccionado.save({ transaction });

    await transaction.commit();

    try {
      await Notificacion.create({
        mensaje: `Nuevo proceso de fraccionado: ${valPesoAFraccionar.toFixed(2)} kg convertidos a "${productoDestino.nombre}" por ${usuario || 'Operario'}.`,
        rol: null,
        tipo: 'success',
        origen: 'fraccionados',
        id_ubicacion: id_ubicacion || 1
      });
    } catch (notifErr) {
      console.error('[fraccionadosController] Error al crear notificación:', notifErr.message);
    }

    res.json({
      mensaje: `Fraccionamiento procesado exitosamente (Orden Block #${idOrdenWms || numComprobante})`,
      id_orden_wms: idOrdenWms,
      comprobante: numComprobante,
      productoDestinoActualizado: {
        codigo: productoDestino.codigo,
        nombre: productoDestino.nombre,
        stock_nuevo: parseFloat(pStockRecord.stock),
        kilos_calculado_nuevo: parseFloat(pStockRecord.stock)
      },
      fraccionadoLimpio: fraccionado
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    console.error('Error al procesar fraccionamiento:', error);
    res.status(500).json({ error: error.message || 'Error al procesar el fraccionamiento' });
  }
};

// Procesar lote de fraccionamientos (agrupados y por lotes transaccionales)
exports.procesarFraccionamientoLote = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { ids, usuario } = req.body;
    let { comprobante } = req.body;
    const id_ubicacion = req.ubicacionId;

    if (!Array.isArray(ids) || ids.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Debe enviar un array "ids" con los identificadores de conversiones a procesar.' });
    }

    const fraccionadosData = [];
    const wmsItemsCache = [];

    // 1. Validar y preparar cada registro del lote
    for (const id of ids) {
      const fraccionado = await Fraccionado.findOne({ where: { id, id_ubicacion }, transaction });
      if (!fraccionado) {
        await transaction.rollback();
        return res.status(404).json({ error: `Registro de conversión ID ${id} no encontrado o no pertenece a su ubicacion.` });
      }

      const valPesoAFraccionar = parseFloat(fraccionado.peso_a_fraccionar) || 0;
      const valPesoADescontar = parseFloat(fraccionado.peso_a_descontar) || 0;
      const codigoDestino = fraccionado.codigo_fraccionado;

      if (valPesoAFraccionar <= 0) {
        await transaction.rollback();
        return res.status(400).json({ error: `La conversión ID ${id} no tiene peso a fraccionar (el peso es 0).` });
      }

      // Buscar producto original y fraccionado (destino)
      const productoDestino = await Producto.findByPk(codigoDestino, { transaction });
      if (!productoDestino) {
        await transaction.rollback();
        return res.status(400).json({ error: `El producto fraccionado de destino con código ${codigoDestino} para la conversión ID ${id} no existe.` });
      }
      const productoOriginal = await Producto.findByPk(fraccionado.codigo_producto_original, { transaction });

      fraccionadosData.push({
        fraccionado,
        productoDestino,
        productoOriginal,
        valPesoAFraccionar,
        valPesoADescontar
      });

      // Guardar ítems para la orden de BlockWMS
      if (valPesoADescontar > 0) {
        wmsItemsCache.push({
          codigoProducto: fraccionado.codigo_producto_original,
          codigoBarra: productoOriginal?.codigo_barra || '',
          cantidad: valPesoADescontar,
          operador: 'resta',
          idMotivo: '57' // 57 = Baja Fiam p/ Envasado al vacío
        });
      }
      if (valPesoAFraccionar > 0) {
        wmsItemsCache.push({
          codigoProducto: fraccionado.codigo_fraccionado,
          codigoBarra: productoDestino?.codigo_barra || '',
          cantidad: valPesoAFraccionar,
          operador: 'suma',
          idMotivo: '28' // 28 = Elaboración del Sector
        });
      }
    }

    // 2. Emitir Orden de Ajuste en Lote en BlockWMS sincrónicamente (Baja ID 57 y Alta ID 28)
    let idOrdenWms = null;
    if (wmsItemsCache.length > 0) {
      // Para conversiones en CD Chaco, el sitio en Block WMS es estrictamente 194326 (Distribución Chaco - Depot 026)
      const siteId = '194326';
      const wmsCreds = {
        sessionId: req.headers['x-wms-session-id'] || req.body?.sessionId || '',
        siteId,
        host: req.headers['x-wms-host'] || req.body?.host || 'http://192.168.10.2'
      };

      try {
        console.log(`[WMS-Conversión Lote] Iniciando emisión sincrónica en BlockWMS para lote de ${ids.length} conversiones (${wmsItemsCache.length} renglones)...`);
        const resWms = await wmsService.ejecutarAjusteMultipleWMS({
          items: wmsItemsCache,
          observaciones: `Conversión Lote Fraccionados (${ids.length} items)`,
          ...wmsCreds
        });
        if (resWms && resWms.idOrdenes) {
          idOrdenWms = String(resWms.idOrdenes);
          console.log(`[WMS-Conversión Lote] Orden de ajuste #${idOrdenWms} generada y confirmada con éxito en BlockWMS con ${resWms.totalRenglones} renglones.`);
        }
      } catch (errWms) {
        console.error('[WMS-Conversión Lote] Error al emitir lote en BlockWMS:', errWms.message);
        await transaction.rollback();
        return res.status(500).json({ error: `Error en BlockWMS: ${errWms.message || 'No se pudo comunicar con BlockWMS'}` });
      }
    }

    const numComprobante = idOrdenWms || comprobante || `LOTE-${Date.now().toString().slice(-6)}`;
    const detalles = [];

    // 3. Aplicar cambios locales en base de datos
    for (const data of fraccionadosData) {
      const { fraccionado, productoDestino, valPesoAFraccionar, valPesoADescontar } = data;

      // Sumar al stock de la ubicación activa en ProductoStock
      const [pStockRecord, created] = await ProductoStock.findOrCreate({
        where: { codigo_producto: fraccionado.codigo_fraccionado, id_ubicacion },
        defaults: { stock: 0.0000 },
        transaction
      });
      const kilosCalculadoActual = parseFloat(pStockRecord.stock) || 0;
      pStockRecord.stock = kilosCalculadoActual + valPesoAFraccionar;
      await pStockRecord.save({ 
        transaction,
        tipo_movimiento: 'CONVERSION',
        concepto: `Ingreso de stock por fraccionamiento de ${valPesoAFraccionar.toFixed(3)} kg del producto original ${fraccionado.codigo_producto_original} (Orden Block: ${numComprobante})`
      });

      // Crear log de conversión
      await LogConversion.create({
        id_ubicacion,
        codigo_producto_original: fraccionado.codigo_producto_original,
        peso_descontado: valPesoADescontar,
        codigo_fraccionado: fraccionado.codigo_fraccionado,
        peso_fraccionado: valPesoAFraccionar,
        comprobante: numComprobante,
        id_orden_wms: idOrdenWms,
        usuario: usuario || 'Sistema',
        fecha: new Date()
      }, { transaction });

      // Deducción por FEFO en ProductoVencimiento para el producto original
      const pesoADescontarLoteVenc = valPesoADescontar > 0 ? valPesoADescontar : valPesoAFraccionar;
      if (pesoADescontarLoteVenc > 0) {
        const vencimientos = await ProductoVencimiento.findAll({
          where: { codigo_producto: fraccionado.codigo_producto_original, id_ubicacion },
          order: [['vencimiento', 'ASC']],
          transaction
        });

        let remainingWeightToDeduct = pesoADescontarLoteVenc;
        for (const v of vencimientos) {
          if (remainingWeightToDeduct <= 0) break;
          const currentPeso = parseFloat(v.peso) || 0;
          if (currentPeso <= remainingWeightToDeduct) {
            remainingWeightToDeduct -= currentPeso;
            await v.destroy({ transaction });
          } else {
            v.peso = parseFloat((currentPeso - remainingWeightToDeduct).toFixed(3));
            remainingWeightToDeduct = 0;
            await v.save({ transaction });
          }
        }
      }

      // Limpiar pesos de la plantilla
      fraccionado.peso_a_fraccionar = 0;
      fraccionado.peso_a_descontar = 0;
      await fraccionado.save({ transaction });

      detalles.push({
        id: fraccionado.id,
        codigo_original: fraccionado.codigo_producto_original,
        codigo_fraccionado: fraccionado.codigo_fraccionado,
        nombre_fraccionado: productoDestino.nombre,
        peso_fraccionado: valPesoAFraccionar
      });
    }

    await transaction.commit();

    try {
      await Notificacion.create({
        mensaje: `Lote de fraccionado procesado: ${ids.length} conversiones finalizadas por ${usuario || 'Operario'}.`,
        rol: null,
        tipo: 'success',
        origen: 'fraccionados',
        id_ubicacion: id_ubicacion || 1
      });
    } catch (notifErr) {
      console.error('[fraccionadosController] Error al crear notificación de lote:', notifErr.message);
    }

    res.json({
      mensaje: `Lote de ${ids.length} conversiones procesado exitosamente en BlockWMS (Orden #${idOrdenWms || numComprobante})`,
      id_orden_wms: idOrdenWms,
      comprobante: numComprobante,
      detalles
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    console.error('Error al procesar lote de fraccionamiento:', error);
    res.status(500).json({ error: error.message || 'Error al procesar el lote de fraccionamiento' });
  }
};

// Obtener historial del log de conversiones
exports.obtenerLogsConversiones = async (req, res) => {
  try {
    const id_ubicacion = req.ubicacionId;
    const logs = await LogConversion.findAll({
      where: { id_ubicacion },
      include: [
        { model: Producto, as: 'ProductoOriginal', attributes: ['nombre'] },
        { model: Producto, as: 'ProductoFraccionado', attributes: ['nombre'] }
      ],
      order: [['fecha', 'DESC'], ['id', 'DESC']]
    });
    res.json(logs);
  } catch (error) {
    console.error('Error al obtener logs de conversiones:', error);
    res.status(500).json({ error: 'Error al obtener logs de conversiones' });
  }
};

// Revertir una conversión del log (solo app local, restablece plantilla y ajusta stock)
exports.revertirLogConversion = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { id } = req.params;
    const id_ubicacion = req.ubicacionId;

    // 1. Buscar el registro en el log de conversiones
    const log = await LogConversion.findOne({ where: { id, id_ubicacion }, transaction });
    if (!log) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Registro de conversión en el log no encontrado o no pertenece a su ubicación.' });
    }

    const valPesoFraccionado = parseFloat(log.peso_fraccionado) || 0;
    const valPesoDescontado = parseFloat(log.peso_descontado) || 0;
    const codigoDestino = log.codigo_fraccionado;
    const codigoOrigen = log.codigo_producto_original;

    // 2. Revertir stock del producto destino en ProductoStock (restar peso_fraccionado)
    if (valPesoFraccionado > 0) {
      const [pStockDestino] = await ProductoStock.findOrCreate({
        where: { codigo_producto: codigoDestino, id_ubicacion },
        defaults: { stock: 0.0000 },
        transaction
      });
      const stockActualDestino = parseFloat(pStockDestino.stock) || 0;
      pStockDestino.stock = Math.max(0, stockActualDestino - valPesoFraccionado);
      await pStockDestino.save({
        transaction,
        tipo_movimiento: 'REVERSION_CONVERSION',
        concepto: `Reversión de conversión (Log #${log.id}): Deducción de ${valPesoFraccionado.toFixed(3)} kg del producto destino (Comprobante: ${log.comprobante})`
      });
    }

    // 3. Restablecer stock/vencimiento del producto origen (sumar peso_descontado)
    const pesoARestaurarOrigen = valPesoDescontado > 0 ? valPesoDescontado : valPesoFraccionado;
    if (pesoARestaurarOrigen > 0) {
      // Buscar o crear un lote de vencimiento para el producto origen
      let loteVenc = await ProductoVencimiento.findOne({
        where: { codigo_producto: codigoOrigen, id_ubicacion },
        order: [['vencimiento', 'ASC']],
        transaction
      });

      if (loteVenc) {
        loteVenc.peso = parseFloat((parseFloat(loteVenc.peso || 0) + pesoARestaurarOrigen).toFixed(3));
        await loteVenc.save({ transaction });
      } else {
        // Si no tenía lote de vencimiento activo, crear uno por defecto (vencimiento a 30 días)
        const fechaDefecto = new Date();
        fechaDefecto.setDate(fechaDefecto.getDate() + 30);
        const yyyy = fechaDefecto.getFullYear();
        const mm = String(fechaDefecto.getMonth() + 1).padStart(2, '0');
        const dd = String(fechaDefecto.getDate()).padStart(2, '0');
        const vencStr = `${yyyy}-${mm}-${dd}`;

        await ProductoVencimiento.create({
          codigo_producto: codigoOrigen,
          vencimiento: vencStr,
          piezas: 0,
          peso: pesoARestaurarOrigen,
          id_ubicacion
        }, { transaction });
      }

      // También asegurar actualización del ProductoStock origen
      const [pStockOrigen] = await ProductoStock.findOrCreate({
        where: { codigo_producto: codigoOrigen, id_ubicacion },
        defaults: { stock: 0.0000 },
        transaction
      });
      const stockActualOrigen = parseFloat(pStockOrigen.stock) || 0;
      pStockOrigen.stock = stockActualOrigen + pesoARestaurarOrigen;
      await pStockOrigen.save({
        transaction,
        skipAuditLog: true
      });
    }

    // 4. Restaurar la plantilla de conversión (Fraccionado) para que aparezca disponible nuevamente
    let fraccionado = await Fraccionado.findOne({
      where: {
        codigo_producto_original: codigoOrigen,
        codigo_fraccionado: codigoDestino,
        id_ubicacion
      },
      transaction
    });

    if (fraccionado) {
      fraccionado.peso_a_fraccionar = parseFloat((parseFloat(fraccionado.peso_a_fraccionar || 0) + valPesoFraccionado).toFixed(3));
      fraccionado.peso_a_descontar = parseFloat((parseFloat(fraccionado.peso_a_descontar || 0) + valPesoDescontado).toFixed(3));
      await fraccionado.save({ transaction });
    } else {
      fraccionado = await Fraccionado.create({
        id_ubicacion,
        codigo_producto_original: codigoOrigen,
        codigo_fraccionado: codigoDestino,
        peso_a_fraccionar: valPesoFraccionado,
        peso_a_descontar: valPesoDescontado
      }, { transaction });
    }

    // 5. Eliminar el registro del LogConversion revertido
    await log.destroy({ transaction });

    await transaction.commit();

    res.json({
      mensaje: `Conversión del comprobante ${log.comprobante} revertida exitosamente. La plantilla volvió a habilitarse con sus pesos originales.`,
      fraccionadoRestaurado: fraccionado
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    console.error('Error al revertir conversión del log:', error);
    res.status(500).json({ error: 'Error interno al revertir la conversión.' });
  }
};

// Revertir un lote completo de conversiones (por array de IDs o por comprobante)
exports.revertirLoteConversiones = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { ids, comprobante, usuario } = req.body;
    const id_ubicacion = req.ubicacionId;

    let logs = [];
    if (Array.isArray(ids) && ids.length > 0) {
      logs = await LogConversion.findAll({
        where: { id: ids, id_ubicacion },
        include: [
          { model: Producto, as: 'ProductoOriginal', attributes: ['nombre'] },
          { model: Producto, as: 'ProductoFraccionado', attributes: ['nombre'] }
        ],
        transaction
      });
    } else if (comprobante) {
      logs = await LogConversion.findAll({
        where: { comprobante, id_ubicacion },
        include: [
          { model: Producto, as: 'ProductoOriginal', attributes: ['nombre'] },
          { model: Producto, as: 'ProductoFraccionado', attributes: ['nombre'] }
        ],
        transaction
      });
    } else {
      await transaction.rollback();
      return res.status(400).json({ error: 'Debe especificar los "ids" o el "comprobante" del lote a revertir.' });
    }

    if (logs.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ error: 'No se encontraron registros de conversiones para revertir.' });
    }

    const revertidos = [];

    for (const log of logs) {
      const valPesoFraccionado = parseFloat(log.peso_fraccionado) || 0;
      const valPesoDescontado = parseFloat(log.peso_descontado) || 0;
      const codigoDestino = log.codigo_fraccionado;
      const codigoOrigen = log.codigo_producto_original;

      // 1. Revertir stock del producto destino en ProductoStock (restar peso_fraccionado)
      if (valPesoFraccionado > 0) {
        const [pStockDestino] = await ProductoStock.findOrCreate({
          where: { codigo_producto: codigoDestino, id_ubicacion },
          defaults: { stock: 0.0000 },
          transaction
        });
        const stockActualDestino = parseFloat(pStockDestino.stock) || 0;
        pStockDestino.stock = Math.max(0, parseFloat((stockActualDestino - valPesoFraccionado).toFixed(4)));
        await pStockDestino.save({
          transaction,
          tipo_movimiento: 'REVERSION_CONVERSION',
          concepto: `Reversión lote de conversión (Log #${log.id}): Deducción de ${valPesoFraccionado.toFixed(3)} kg del producto destino (Comprobante: ${log.comprobante})`
        });
      }

      // 2. Restablecer stock/vencimiento del producto origen (sumar peso_descontado)
      const pesoARestaurarOrigen = valPesoDescontado > 0 ? valPesoDescontado : valPesoFraccionado;
      if (pesoARestaurarOrigen > 0) {
        let loteVenc = await ProductoVencimiento.findOne({
          where: { codigo_producto: codigoOrigen, id_ubicacion },
          order: [['vencimiento', 'ASC']],
          transaction
        });

        if (loteVenc) {
          loteVenc.peso = parseFloat((parseFloat(loteVenc.peso || 0) + pesoARestaurarOrigen).toFixed(3));
          await loteVenc.save({ transaction });
        } else {
          const fechaDefecto = new Date();
          fechaDefecto.setDate(fechaDefecto.getDate() + 30);
          const yyyy = fechaDefecto.getFullYear();
          const mm = String(fechaDefecto.getMonth() + 1).padStart(2, '0');
          const dd = String(fechaDefecto.getDate()).padStart(2, '0');
          const vencStr = `${yyyy}-${mm}-${dd}`;

          await ProductoVencimiento.create({
            codigo_producto: codigoOrigen,
            vencimiento: vencStr,
            piezas: 0,
            peso: pesoARestaurarOrigen,
            id_ubicacion
          }, { transaction });
        }

        const [pStockOrigen] = await ProductoStock.findOrCreate({
          where: { codigo_producto: codigoOrigen, id_ubicacion },
          defaults: { stock: 0.0000 },
          transaction
        });
        const stockActualOrigen = parseFloat(pStockOrigen.stock) || 0;
        pStockOrigen.stock = parseFloat((stockActualOrigen + pesoARestaurarOrigen).toFixed(4));
        await pStockOrigen.save({
          transaction,
          skipAuditLog: true
        });
      }

      // 3. Restaurar la plantilla de conversión (Fraccionado)
      let fraccionado = await Fraccionado.findOne({
        where: {
          codigo_producto_original: codigoOrigen,
          codigo_fraccionado: codigoDestino,
          id_ubicacion
        },
        transaction
      });

      if (fraccionado) {
        fraccionado.peso_a_fraccionar = parseFloat((parseFloat(fraccionado.peso_a_fraccionar || 0) + valPesoFraccionado).toFixed(3));
        fraccionado.peso_a_descontar = parseFloat((parseFloat(fraccionado.peso_a_descontar || 0) + valPesoDescontado).toFixed(3));
        await fraccionado.save({ transaction });
      } else {
        await Fraccionado.create({
          id_ubicacion,
          codigo_producto_original: codigoOrigen,
          codigo_fraccionado: codigoDestino,
          peso_a_fraccionar: valPesoFraccionado,
          peso_a_descontar: valPesoDescontado
        }, { transaction });
      }

      // 4. Eliminar el log
      await log.destroy({ transaction });

      revertidos.push({
        id: log.id,
        comprobante: log.comprobante,
        codigo_original: codigoOrigen,
        codigo_fraccionado: codigoDestino,
        peso_restaurado: pesoARestaurarOrigen,
        peso_deducido: valPesoFraccionado
      });
    }

    await transaction.commit();

    try {
      await Notificacion.create({
        mensaje: `Lote de conversiones revertido: ${logs.length} conversión(es) restauradas por ${usuario || 'Operario'}.`,
        rol: null,
        tipo: 'warning',
        origen: 'fraccionados',
        id_ubicacion: id_ubicacion || 1
      });
    } catch (notifErr) {
      console.error('[fraccionadosController] Error al crear notificación de reversión lote:', notifErr.message);
    }

    res.json({
      mensaje: `Lote de ${logs.length} conversión(es) revertido exitosamente. Las plantillas volvieron a habilitarse con sus pesos originales.`,
      cantidad: logs.length,
      revertidos
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    console.error('Error al revertir lote de conversiones:', error);
    res.status(500).json({ error: error.message || 'Error interno al revertir el lote de conversiones.' });
  }
};
