const wmsService = require('../services/wmsService');

/**
 * Helper para extraer credenciales dinámicas de las cabeceras HTTP del cliente
 */
const extractWmsCredentials = (req) => {
  const sessionId = req.headers['x-wms-session-id'] || req.query.sessionId || (req.body ? req.body.sessionId : '') || '';
  const siteId = req.headers['x-wms-site-id'] || req.query.siteId || (req.body ? req.body.siteId : '') || '194326';
  const host = req.headers['x-wms-host'] || req.query.host || (req.body ? req.body.host : '') || 'http://192.168.10.2';
  return { sessionId, siteId, host };
};

/**
 * Obtener estado de configuración
 */
const getConfig = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const config = wmsService.cargarConfiguracion();
    res.json({
      host: creds.host || config.host || 'http://192.168.10.2',
      siteId: creds.siteId || config.siteId || '194326',
      usuario: config.usuario || 'edgar',
      sessionId: creds.sessionId || config.sessionId || '',
      soloBorrador: Boolean(config.soloBorrador)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Guardar configuración en archivo wms_config.json
 */
const saveConfig = async (req, res, next) => {
  try {
    const configData = req.body || {};
    const updated = wmsService.guardarConfiguracion(configData);
    res.json({ ok: true, config: updated });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

/**
 * Probador de Login en BlockWMS
 */
const login = async (req, res, next) => {
  try {
    const { usuario, password, host, siteId } = req.body;
    const result = await wmsService.loginWMS({ usuario, password, host, siteId });
    res.json(result);
  } catch (error) {
    res.status(401).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Cerrar sesión en BlockWMS y limpiar credenciales activas del servidor
 */
const logout = async (req, res, next) => {
  try {
    const result = wmsService.logoutWMS();
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const getActiveWmsSession = () => {
  const cfg = wmsService.cargarConfiguracion();
  const activeSess = cfg.sessionId || wmsService.getActiveSessionId() || '';
  if (!activeSess) {
    return null;
  }
  return {
    sessionId: activeSess,
    siteId: cfg.siteId || '194326',
    host: cfg.host || 'http://192.168.10.2',
    usuario: cfg.usuario || ''
  };
};

/**
 * Obtener lista de productos parseados desde BlockWMS
 */
const getProductos = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const result = await wmsService.obtenerProductosWMS(creds);
    res.json({
      ok: true,
      totalItems: result.totalItems,
      excelFileUrl: result.excelFileUrl,
      items: result.items,
      productos: result.productos || result.items || [],
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Sincronizar cantidades de stock locales con las de BlockWMS
 */
const syncStock = async (req, res, next) => {
  try {
    const id_ubicacion = req.ubicacionId || 1;
    const usuarioEjecutor = req.user ? req.user.nombre : 'Administrador';
    const creds = extractWmsCredentials(req);

    const report = await wmsService.sincronizarStock(id_ubicacion, usuarioEjecutor, creds);
    const msg = `Sincronización finalizada: ${report.actualizados} productos actualizados (${report.coincidentes} de ${report.totalWms} productos WMS vinculados, ${report.sinCambios} sin variación de stock, ${report.noEncontradosCount} no en BD).`;
    res.json({
      ok: true,
      message: msg,
      mensaje: msg,
      report,
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Obtener lista de motivos de ajuste disponibles en BlockWMS
 */
const getMotivos = async (req, res, next) => {
  try {
    const motivos = wmsService.obtenerMotivosAjusteWMS();
    res.json({ ok: true, motivos });
  } catch (error) {
    next(error);
  }
};

/**
 * Helper para obtener nombre legible del motivo de ajuste
 */
const getNombreMotivo = (idMotivo) => {
  const motivos = {
    '55': 'Decomiso',
    '49': 'Baja para picadas',
    '28': 'Elaboración del Sector',
    '57': 'Baja para envasado al vacío',
    '54': 'Diferencia Stock',
    '24': 'Ajuste de Maquila',
    '25': 'Merma-Pérdida',
    '27': 'Baja por consumo',
    '53': 'Baja Merc p/Produccion Interna',
    '63': 'Alta p/Produccion Interna',
    '58': 'Faltante de Proveedores'
  };
  return motivos[String(idMotivo)] || `Motivo #${idMotivo}`;
};

/**
 * Ejecutar un ajuste de stock en BlockWMS desde la app (por defecto en BORRADOR)
 */
const ejecutarAjuste = async (req, res, next) => {
  try {
    const { 
      codigoProducto, 
      cantidad, 
      operador = 'resta', 
      idMotivo = '55', 
      observaciones = '', 
      ubicacion, 
      lote, 
      serie, 
      fechaVencimiento, 
      soloBorrador = true,
      items: rawItems
    } = req.body;
    
    const creds = extractWmsCredentials(req);
    const usuario = req.user?.nombre || req.user?.usuario || req.body?.usuario || 'Sistema';

    // Construir lista de renglones a procesar
    let itemsAjuste = [];
    if (rawItems && Array.isArray(rawItems) && rawItems.length > 0) {
      itemsAjuste = rawItems.map(it => ({
        codigoProducto: String(it.codigoProducto || it.codigo || '').trim(),
        codigoBarra: String(it.codigoBarra || it.codigo_barra || it.ean || '').trim(),
        cantidad: parseFloat(it.cantidad) || 0,
        operador: it.operador || 'resta',
        idMotivo: String(it.idMotivo || idMotivo || '55'),
        ubicacion: it.ubicacion || ubicacion,
        lote: it.lote || '',
        serie: it.serie || '',
        fechaVencimiento: it.fechaVencimiento || ''
      })).filter(it => it.codigoProducto && it.cantidad > 0);
    } else if (codigoProducto && cantidad !== undefined && parseFloat(cantidad) > 0) {
      itemsAjuste = [{
        codigoProducto: String(codigoProducto).trim(),
        codigoBarra: String(req.body.codigoBarra || req.body.codigo_barra || req.body.ean || '').trim(),
        cantidad: parseFloat(cantidad),
        operador: operador || 'resta',
        idMotivo: String(idMotivo || '55'),
        ubicacion,
        lote,
        serie,
        fechaVencimiento
      }];
    }

    if (itemsAjuste.length === 0) {
      return res.status(400).json({ 
        ok: false, 
        error: 'Debe especificar al menos un ítem válido con código y cantidad mayor a 0.' 
      });
    }

    const obsTexto = observaciones ? `Ajuste App CDF: ${observaciones}` : `Ajuste App CDF (${getNombreMotivo(itemsAjuste[0]?.idMotivo)})`;

    // Ejecutar en BlockWMS siempre en modo borrador
    const result = await wmsService.ejecutarAjusteMultipleWMS({
      items: itemsAjuste,
      observaciones: obsTexto,
      soloBorrador: true, // Forzar borrador
      ...creds
    });

    const idOrdenWms = result?.idOrdenes || '0';

    // Registrar en MovimientoStock local como auditoría
    try {
      const { MovimientoStock } = require('../models');
      if (MovimientoStock) {
        for (const item of itemsAjuste) {
          const motivoStr = getNombreMotivo(item.idMotivo);
          await MovimientoStock.create({
            codigo_producto: item.codigoProducto,
            tipo_movimiento: 'AJUSTE_DIRECTO',
            referencia_id: parseInt(idOrdenWms, 10) || null,
            concepto: `Ajuste Directo Block #${idOrdenWms} [BORRADOR]: ${motivoStr} (${item.operador === 'resta' ? '-' : '+'}${item.cantidad} kg)${observaciones ? ' - ' + observaciones : ''}`,
            kilos_calculado: item.cantidad,
            usuario,
            fecha: new Date()
          });
        }
      }
    } catch (logErr) {
      console.warn('[wmsController] No se pudo guardar MovimientoStock local:', logErr.message);
    }

    res.json({
      ok: true,
      idOrdenes: idOrdenWms,
      estado: 'Pendiente (Borrador)',
      message: `Orden de ajuste #${idOrdenWms} generada en BlockWMS en estado BORRADOR con ${itemsAjuste.length} renglón(es).`,
      result
    });
  } catch (error) {
    console.error('[wmsController] Error en ejecutarAjuste:', error.message);
    res.status(500).json({
      ok: false,
      error: error.message || 'Error al procesar el ajuste en BlockWMS'
    });
  }
};

/**
 * Obtener últimos ajustes directos generados
 */
const getUltimosAjustesDirectos = async (req, res, next) => {
  try {
    const { MovimientoStock, Producto } = require('../models');
    const movimientos = await MovimientoStock.findAll({
      where: { tipo_movimiento: 'AJUSTE_DIRECTO' },
      include: [
        { 
          model: Producto, 
          as: 'Producto', 
          attributes: ['codigo', 'nombre', 'unidad_medida'] 
        }
      ],
      order: [['fecha', 'DESC']],
      limit: 30
    });
    res.json({ ok: true, data: movimientos });
  } catch (error) {
    console.warn('[wmsController] Error al obtener últimos ajustes directos:', error.message);
    res.json({ ok: false, data: [] });
  }
};

/**
 * Obtener listado de entidades activas
 */
const getEntidades = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const entidades = await wmsService.obtenerEntidadesWMS(creds);
    res.json({ ok: true, entidades });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

/**
 * Obtener listado de sites/ubicaciones disponibles
 */
const getSitesDisponibles = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const id_ubicacion = req.query.id_ubicacion || req.headers['x-ubicacion-id'] || req.ubicacionId;
    const sites = await wmsService.obtenerSitesDisponiblesWMS(creds, id_ubicacion);
    res.json({ ok: true, sites });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

/**
 * Consultar stock en tiempo real de cualquier siteId/ubicación
 */
const getStockPorUbicacion = async (req, res, next) => {
  try {
    const siteId = req.params.siteId || req.headers['x-wms-site-id'];
    const creds = extractWmsCredentials(req);
    const result = await wmsService.obtenerStockPorUbicacionWMS(siteId || creds.siteId, creds);
    res.json({ ok: true, ...result });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};


/**
 * Obtener listado de todas las tablas y vistas de BlockWMS
 */
const getTablas = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const result = await wmsService.obtenerTablasWMS(creds);
    res.json({
      ok: true,
      total: result.length,
      tablas: result
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Ejecutar una consulta SQL SELECT arbitraria contra BlockWMS
 */
const ejecutarConsultaSql = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const sql = req.body?.sql || req.query?.sql;
    if (!sql) {
      return res.status(400).json({ ok: false, error: 'Se requiere el parámetro sql' });
    }

    const result = await wmsService.consultarSqlWMS(sql, creds);
    res.json({
      ok: true,
      total: result.length,
      rows: result
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Consulta el stock consolidado por sucursal para un código de producto
 */
const getStockSucursales = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const codigoProducto = req.query.codigoProducto || req.body?.codigoProducto || req.query.codigo || req.body?.codigo || '';
    const result = await wmsService.obtenerStockSucursalesWMS(codigoProducto, creds);
    res.json({
      ok: true,
      ...result,
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Consulta el stock matricial (productos x sucursales) para un grupo de siteIds
 */
const getStockSucursalesMatriz = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const siteIds = req.body?.siteIds || (req.query?.siteIds ? String(req.query.siteIds).split(',') : []);
    const codigoProducto = req.body?.codigoProducto || req.query?.codigoProducto || '';

    const result = await wmsService.obtenerStockMatrizSucursalesWMS({ siteIds, codigoProducto }, { ...creds, ubicacionId: req.ubicacionId || 1 });
    res.json({
      ok: true,
      ...result,
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Consulta órdenes de ingreso (y sus ítems) por rango de fecha y site
 */
const getOrdenesIngreso = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const filtros = {
      siteId: req.query.siteId || req.body?.siteId || req.headers['x-wms-site-id'] || '194326',
      fechaDesde: req.query.fechaDesde || req.body?.fechaDesde || '',
      fechaHasta: req.query.fechaHasta || req.body?.fechaHasta || '',
      tipoComprobante: req.query.tipoComprobante || req.body?.tipoComprobante || req.query.documento || req.body?.documento || ''
    };

    const result = await wmsService.obtenerOrdenesIngresoWMS(filtros, creds);
    res.json({
      ok: true,
      ...result,
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Suma los pesos recibidos de una orden de ingreso al campo 'recorte' de productos_stock
 */
const impactarRecortesOrden = async (req, res) => {
  const { sequelize } = require('../models');
  const transaction = await sequelize.transaction();
  try {
    const { orden, items, destino } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ ok: false, error: 'Se requieren los ítems de la orden para impactar.' });
    }

    const isDecomiso = String(destino || '').toLowerCase() === 'decomiso';
    const campoTarget = isDecomiso ? 'decomiso' : 'recorte';
    const tipoMovimiento = isDecomiso ? 'INGRESO_DECOMISO' : 'INGRESO_RECORTE';
    const conceptoTexto = isDecomiso ? 'Ingreso a Decomisos' : 'Ingreso a Recortes';

    const { ProductoStock, MovimientoStock, Ubicacion, Producto, ProductoVencimiento } = require('../models');

    let id_ubicacion = req.ubicacionId;
    if (!id_ubicacion) {
      const ub = await Ubicacion.findOne({ transaction });
      id_ubicacion = ub ? ub.id : 1;
    }

    let itemsImpactados = 0;
    let totalKilosSumados = 0;

    for (const item of items) {
      const codigo = String(item.codigo || '').trim();
      const pesoRecibido = parseFloat(item.recibida !== undefined && item.recibida !== null ? item.recibida : (item.despachada !== undefined && item.despachada !== null ? item.despachada : 0));

      if (!codigo || pesoRecibido <= 0) continue;

      const productoExistente = await Producto.findByPk(codigo, { transaction });
      if (!productoExistente) {
        await Producto.create({
          codigo,
          nombre: String(item.producto || `Producto ${codigo}`).trim(),
          activo: true
        }, { transaction });
      }

      const [stockObj, created] = await ProductoStock.findOrCreate({
        where: {
          codigo_producto: codigo,
          id_ubicacion
        },
        defaults: {
          stock: 0.0000,
          recorte: isDecomiso ? 0.000 : pesoRecibido,
          decomiso: isDecomiso ? pesoRecibido : 0.000,
          kg_fraccionados: 0.000,
          cantidad_piezas: 0
        },
        transaction
      });

      if (!created) {
        const valActual = parseFloat(stockObj[campoTarget] || 0);
        const nuevoValor = parseFloat((valActual + pesoRecibido).toFixed(3));
        await stockObj.update({ [campoTarget]: nuevoValor }, { transaction });
      }

      // Procesar vencimiento y lote en la BBDD local (tabla producto_vencimientos)
      const vencimientoFecha = item.vencimiento ? String(item.vencimiento).trim() : null;
      const loteCode = item.loteVencimiento ? String(item.loteVencimiento).trim() : null;

      if (vencimientoFecha && vencimientoFecha !== '-') {
        const pxp = parseFloat(productoExistente.peso_pieza) || 0;
        const valPiezas = (pxp > 0 && pesoRecibido >= pxp) ? Math.round(pesoRecibido / pxp) : (pesoRecibido > 0 ? 1 : 0);
        const cleanOrden = String(orden || '').trim();

        let vencObj = null;
        if (cleanOrden && cleanOrden !== 'S/N') {
          vencObj = await ProductoVencimiento.findOne({
            where: {
              codigo_producto: codigo,
              orden_wms: cleanOrden,
              id_ubicacion
            },
            transaction
          });
        }

        if (vencObj) {
          await vencObj.update({
            vencimiento: vencimientoFecha,
            lote: loteCode,
            peso: pesoRecibido,
            piezas: valPiezas
          }, { transaction });
        } else {
          await ProductoVencimiento.create({
            codigo_producto: codigo,
            vencimiento: vencimientoFecha,
            lote: loteCode,
            orden_wms: cleanOrden || null,
            piezas: valPiezas,
            peso: pesoRecibido,
            id_ubicacion
          }, { transaction });
        }
      }

      const detalleVenc = (vencimientoFecha && vencimientoFecha !== '-') ? ` [Vto: ${vencimientoFecha}${loteCode ? ' Lote: ' + loteCode : ''}]` : '';

      const movData = {
        codigo_producto: codigo,
        id_ubicacion,
        tipo_movimiento: tipoMovimiento,
        referencia_id: null,
        concepto: `${conceptoTexto} desde Orden WMS Nº ${orden || 'S/N'}${detalleVenc}`,
        usuario: req.user ? req.user.nombre : 'Sistema',
        fecha: new Date()
      };
      if (isDecomiso) {
        movData.kg_decomiso = pesoRecibido;
      } else {
        movData.kg_recorte = pesoRecibido;
      }

      await MovimientoStock.create(movData, { transaction });

      itemsImpactados++;
      totalKilosSumados += pesoRecibido;
    }

    await transaction.commit();

    return res.json({
      ok: true,
      mensaje: `Se sumaron con éxito ${totalKilosSumados.toFixed(3)} kg al campo '${campoTarget}' de ${itemsImpactados} producto(s) en la base de datos local.`,
      itemsImpactados,
      totalKilosSumados: parseFloat(totalKilosSumados.toFixed(3)),
      destino: campoTarget
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error al impactar orden:', error);
    return res.status(500).json({ ok: false, error: error.message || 'Error al actualizar stock en la base de datos.' });
  }
};

/**
 * Consulta órdenes de egreso / despacho / salida (y sus ítems) por rango de fecha y site
 */
const getOrdenesEgreso = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const filtros = {
      siteId: req.query.siteId || req.body?.siteId || req.headers['x-wms-site-id'] || '194326',
      fechaDesde: req.query.fechaDesde || req.body?.fechaDesde || '',
      fechaHasta: req.query.fechaHasta || req.body?.fechaHasta || '',
      tipoComprobante: req.query.tipoComprobante || req.body?.tipoComprobante || req.query.documento || req.body?.documento || ''
    };

    const result = await wmsService.obtenerOrdenesEgresoWMS(filtros, creds);
    res.json({
      ok: true,
      ...result,
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Obtener órdenes de ingreso pendientes reales desde BlockWMS
 */
const getOrdenesIngresoPendientes = async (req, res, next) => {
  try {
    const creds = extractWmsCredentials(req);
    const filtros = {
      search: req.query.search || req.body?.search || '',
      proveedor: req.query.proveedor || req.body?.proveedor || ''
    };

    const result = await wmsService.obtenerOrdenesIngresoPendientesWMS(filtros, creds);
    res.json({
      ok: true,
      ...result,
      wmsSession: getActiveWmsSession()
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Procesar la recepción de una orden de ingreso WMS
 */
const procesarRecepcionOrden = async (req, res, next) => {
  try {
    const { ordenWms, idOrdenes, items, id_ubicacion, observaciones } = req.body;
    const creds = extractWmsCredentials(req);
    const usuarioEjecutor = req.user ? (req.user.nombre || req.user.username) : 'Sistema';

    if (!ordenWms || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ ok: false, error: 'Debe especificar la orden WMS y al menos un ítem a recepcionar.' });
    }

    const result = await wmsService.procesarRecepcionOrdenWMS({
      ordenWms,
      idOrdenes,
      items,
      id_ubicacion: id_ubicacion || 1,
      observaciones,
      usuarioEjecutor
    }, creds);

    res.json(result);
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error.message
    });
  }
};

/**
 * Registra vencimientos y lotes de los productos seleccionados de una orden de ingreso en producto_vencimientos
 */
const registrarVencimientosOrden = async (req, res) => {
  const { sequelize } = require('../models');
  const transaction = await sequelize.transaction();
  try {
    const { orden, items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ ok: false, error: 'Se requieren los ítems de la orden para registrar vencimientos.' });
    }

    const { MovimientoStock, Ubicacion, Producto, ProductoVencimiento } = require('../models');

    let id_ubicacion = req.ubicacionId;
    if (!id_ubicacion) {
      const ub = await Ubicacion.findOne({ transaction });
      id_ubicacion = ub ? ub.id : 1;
    }

    let itemsProcesados = 0;
    let totalKilosRegistrados = 0;

    for (const item of items) {
      const codigo = String(item.codigo || '').trim();
      const pesoRecibido = parseFloat(item.recibida !== undefined && item.recibida !== null ? item.recibida : (item.despachada !== undefined && item.despachada !== null ? item.despachada : 0));
      const vencimientoFecha = item.vencimiento ? String(item.vencimiento).trim() : null;
      const loteCode = item.loteVencimiento ? String(item.loteVencimiento).trim() : null;

      if (!codigo || !vencimientoFecha || vencimientoFecha === '-') continue;

      const productoExistente = await Producto.findByPk(codigo, { transaction });
      if (!productoExistente) {
        await Producto.create({
          codigo,
          nombre: String(item.producto || `Producto ${codigo}`).trim(),
          activo: true
        }, { transaction });
      }

      const pxp = parseFloat(productoExistente.peso_pieza) || 0;
      const valPiezas = (pxp > 0 && pesoRecibido >= pxp) ? Math.round(pesoRecibido / pxp) : (pesoRecibido > 0 ? 1 : 0);
      const cleanOrden = String(orden || '').trim();

      // Buscar si ya existía un registro de vencimiento previo para esta misma orden y producto
      let vencObj = null;
      if (cleanOrden && cleanOrden !== 'S/N') {
        vencObj = await ProductoVencimiento.findOne({
          where: {
            codigo_producto: codigo,
            orden_wms: cleanOrden,
            id_ubicacion
          },
          transaction
        });
      }

      if (vencObj) {
        // Actualizar el lote correspondiente a esta orden específica
        await vencObj.update({
          vencimiento: vencimientoFecha,
          lote: loteCode,
          peso: pesoRecibido,
          piezas: valPiezas
        }, { transaction });
      } else {
        // Crear un nuevo lote asociado a esta orden, preservando todos los demás lotes existentes del producto
        await ProductoVencimiento.create({
          codigo_producto: codigo,
          vencimiento: vencimientoFecha,
          lote: loteCode,
          orden_wms: cleanOrden || null,
          piezas: valPiezas,
          peso: pesoRecibido,
          id_ubicacion
        }, { transaction });
      }

      // Crear registro de movimiento de stock para auditoría
      const movData = {
        codigo_producto: codigo,
        id_ubicacion,
        tipo_movimiento: 'REGISTRO_VENCIMIENTO',
        referencia_id: null,
        concepto: `Registro de Vencimiento (${vencimientoFecha}${loteCode ? ' Lote: ' + loteCode : ''}) desde Orden WMS Nº ${orden || 'S/N'}`,
        usuario: req.user ? req.user.nombre : 'Sistema',
        fecha: new Date()
      };

      await MovimientoStock.create(movData, { transaction });

      itemsProcesados++;
      totalKilosRegistrados += pesoRecibido;
    }

    await transaction.commit();

    if (itemsProcesados === 0) {
      return res.status(400).json({ ok: false, error: 'Ninguno de los productos seleccionados posee fecha de vencimiento ingresada.' });
    }

    return res.json({
      ok: true,
      mensaje: `Se registraron con éxito los vencimientos para ${itemsProcesados} producto(s) (${totalKilosRegistrados.toFixed(3)} kg) en la base de datos local.`,
      itemsProcesados,
      totalKilosRegistrados: parseFloat(totalKilosRegistrados.toFixed(3))
    });

  } catch (error) {
    await transaction.rollback();
    console.error('Error al registrar vencimientos de orden:', error);
    return res.status(500).json({ ok: false, error: error.message || 'Error al guardar vencimientos en la base de datos.' });
  }
};

/**
 * Obtiene el archivo PDF original de la orden generado directamente por Block WMS (pdf_export.php)
 */
const obtenerPdfOrdenWMS = async (req, res) => {
  const wmsService = require('../services/wmsService');
  try {
    const creds = extractWmsCredentials(req);
    const ordenNum = req.query.orden || req.body?.orden || '';

    const pdfBuffer = await wmsService.obtenerPdfOrdenWMS(ordenNum, creds);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="Orden_Ingreso_${ordenNum || 'BlockWMS'}.pdf"`);
    return res.send(pdfBuffer);
  } catch (error) {
    console.error('Error al obtener PDF desde Block WMS:', error);
    return res.status(500).json({ ok: false, error: error.message || 'Error al descargar el PDF desde Block WMS.' });
  }
};


const guardarStockObjetivos = async (req, res, next) => {
  try {
    const items = req.body?.items || [];
    const result = await wmsService.guardarStockObjetivosWMS(items);
    res.json(result);
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

const calcularStockObjetivoHistorico = async (req, res, next) => {
  try {
    const params = req.body || {};
    const result = await wmsService.calcularStockObjetivoHistoricoWMS(params);
    res.json(result);
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

/**
 * Obtiene los vencimientos y lotes guardados previamente para una orden de ingreso específica
 */
const obtenerVencimientosOrden = async (req, res) => {
  try {
    const orden = String(req.query.orden || req.params.orden || '').trim();
    if (!orden) {
      return res.status(400).json({ ok: false, error: 'Debe especificar el número de orden.' });
    }

    const { Ubicacion, ProductoVencimiento } = require('../models');
    let id_ubicacion = req.ubicacionId;
    if (!id_ubicacion) {
      const ub = await Ubicacion.findOne();
      id_ubicacion = ub ? ub.id : 1;
    }

    const vencimientos = await ProductoVencimiento.findAll({
      where: {
        orden_wms: orden,
        id_ubicacion
      }
    });

    const map = {};
    vencimientos.forEach(v => {
      map[v.codigo_producto] = {
        id: v.id,
        vencimiento: v.vencimiento,
        lote: v.lote,
        peso: parseFloat(v.peso) || 0,
        piezas: v.piezas || 0
      };
    });

    return res.json({ ok: true, orden, vencimientos: map });
  } catch (error) {
    console.error('Error al obtener vencimientos de la orden:', error);
    return res.status(500).json({ ok: false, error: error.message });
  }
};

const generarPedidoReposicion = async (req, res, next) => {
  try {
    const payload = req.body || {};
    payload.id_ubicacion = req.ubicacionId || 1;
    const result = await wmsService.generarPedidoReposicionWMS(payload);
    res.json(result);
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = {
  getConfig,
  saveConfig,
  login,
  logout,
  testLogin: login,
  getProductos,
  getEntidades,
  getSitesDisponibles,
  getStockPorUbicacion,
  getStockSucursales,
  getStockSucursalesMatriz,
  getOrdenesIngreso,
  getOrdenesIngresoPendientes,
  procesarRecepcionOrden,
  getOrdenesEgreso,
  impactarRecortesOrden,
  registrarVencimientosOrden,
  obtenerVencimientosOrden,
  obtenerPdfOrdenWMS,
  getTablas,
  ejecutarConsultaSql,
  syncStock,
  getMotivos,
  ejecutarAjuste,
  getUltimosAjustesDirectos,
  guardarStockObjetivos,
  calcularStockObjetivoHistorico,
  generarPedidoReposicion
};
