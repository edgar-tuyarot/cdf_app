const { RelevamientoStock, RelevamientoStockItem, RegistroControlStock, Sucursal, SucursalProductoPermiso, Producto, Notificacion, sequelize } = require('../models');

// Helper para verificar si el producto comienza con "yogu" (primeras 4 letras)
const esProductoYogu = (nombre) => {
  return String(nombre || '').trim().toLowerCase().startsWith('yogu');
};

// Helper para formatear fecha como dd-mm-yyyy
const formatearFechaDDMMYYYY = (dateObj = new Date()) => {
  const d = new Date(dateObj);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

/**
 * Obtener productos habilitados para una sucursal para realizar el relevamiento móvil
 */
exports.getProductosPorSucursal = async (req, res) => {
  try {
    const { idSucursal } = req.params;

    const sucursal = await Sucursal.findByPk(idSucursal);
    if (!sucursal) {
      return res.status(404).json({ error: 'Sucursal no encontrada' });
    }

    // Buscar permisos de productos habilitados para esta sucursal
    const permisos = await SucursalProductoPermiso.findAll({
      where: { id_sucursal: idSucursal }
    });

    const codigosHabilitados = permisos.map(p => p.codigo_producto);

    if (codigosHabilitados.length === 0) {
      return res.json({
        sucursal: {
          id: sucursal.id,
          sucursal: sucursal.sucursal,
          tipo: sucursal.tipo
        },
        productos: [],
        ultimoRelevamiento: null
      });
    }

    // Traer los datos de los productos habilitados y excluir los que empiezan con "yogu"
    const productosRaw = await Producto.findAll({
      where: {
        codigo: codigosHabilitados
      },
      attributes: ['codigo', 'nombre', 'tipo_calculo_piezas', 'destacado', 'codigo_barra'],
      order: [
        ['destacado', 'DESC'],
        ['nombre', 'ASC']
      ]
    });

    const productos = productosRaw.filter(p => !esProductoYogu(p.nombre));

    // Obtener el último relevamiento realizado para esta sucursal (si existe)
    const ultimoRelevamiento = await RelevamientoStock.findOne({
      where: { id_sucursal: idSucursal },
      order: [['fecha', 'DESC']],
      include: [
        {
          model: RelevamientoStockItem,
          as: 'items',
          attributes: ['codigo_producto', 'tiene_stock', 'observaciones']
        }
      ]
    });

    return res.json({
      sucursal: {
        id: sucursal.id,
        sucursal: sucursal.sucursal,
        tipo: sucursal.tipo
      },
      productos,
      ultimoRelevamiento: ultimoRelevamiento ? {
        id: ultimoRelevamiento.id,
        fecha: ultimoRelevamiento.fecha,
        responsable: ultimoRelevamiento.responsable,
        total_productos: ultimoRelevamiento.total_productos,
        total_con_stock: ultimoRelevamiento.total_con_stock,
        total_sin_stock: ultimoRelevamiento.total_sin_stock,
        items: ultimoRelevamiento.items.map(it => ({
          codigo_producto: it.codigo_producto,
          tiene_stock: it.tiene_stock,
          otros: it.observaciones || ''
        }))
      } : null
    });
  } catch (error) {
    console.error('Error al obtener productos por sucursal para relevamiento:', error);
    return res.status(500).json({ error: 'Error al obtener productos de la sucursal' });
  }
};

/**
 * Guardar un nuevo relevamiento / control de existencia de stock
 */
exports.guardarRelevamiento = async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { id_sucursal, responsable, observaciones, items } = req.body;

    if (!id_sucursal) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Debe seleccionar una sucursal' });
    }

    if (!responsable || !String(responsable).trim()) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Debe ingresar el nombre del responsable del relevamiento' });
    }

    if (!Array.isArray(items) || items.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Debe incluir al menos un producto en el relevamiento' });
    }

    const sucursal = await Sucursal.findByPk(id_sucursal, { transaction });
    if (!sucursal) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Sucursal no encontrada' });
    }

    // Obtener mapa de nombres de productos para guardar el nombre exacto en el historial plano
    const codigosItems = items.map(it => it.codigo_producto).filter(Boolean);
    const productosDb = await Producto.findAll({
      where: { codigo: codigosItems },
      attributes: ['codigo', 'nombre'],
      transaction
    });
    const mapaNombresProductos = {};
    productosDb.forEach(p => {
      mapaNombresProductos[p.codigo] = p.nombre;
    });

    // Filtrar cualquier item cuyo producto empiece con "yogu"
    const itemsValidos = items.filter(it => {
      const nombreProd = it.producto || mapaNombresProductos[it.codigo_producto] || '';
      return !esProductoYogu(nombreProd);
    });

    const totalProductos = itemsValidos.length;
    const totalConStock = itemsValidos.filter(it => {
      if (typeof it.si_o_no === 'string') return it.si_o_no.toLowerCase() === 'si';
      return it.tiene_stock === true;
    }).length;
    const totalSinStock = itemsValidos.filter(it => {
      if (typeof it.si_o_no === 'string') return it.si_o_no.toLowerCase() === 'no';
      return it.tiene_stock === false;
    }).length;

    const ahora = new Date();
    const fechaPlana = formatearFechaDDMMYYYY(ahora);
    const nombreLimpio = String(responsable).trim();

    // Crear cabecera del relevamiento
    const nuevoRelevamiento = await RelevamientoStock.create({
      id_sucursal,
      responsable: nombreLimpio,
      fecha: ahora,
      total_productos: totalProductos,
      total_con_stock: totalConStock,
      total_sin_stock: totalSinStock,
      observaciones: observaciones ? String(observaciones).trim() : null
    }, { transaction });

    // Preparar items para relevamiento_stock_items y registros_control_stock
    const itemsParaCrear = [];
    const registrosPlanosParaCrear = [];

    for (const it of itemsValidos) {
      let tieneStockVal = null;
      if (typeof it.si_o_no === 'string') {
        const valLower = it.si_o_no.trim().toLowerCase();
        if (valLower === 'si') tieneStockVal = true;
        else if (valLower === 'no') tieneStockVal = false;
      } else if (it.tiene_stock === true || it.tiene_stock === false) {
        tieneStockVal = it.tiene_stock;
      }

      const siONoTexto = tieneStockVal === true ? 'Si' : tieneStockVal === false ? 'No' : '';
      const otrosTexto = (it.otros !== undefined ? it.otros : it.observaciones)
        ? String(it.otros !== undefined ? it.otros : it.observaciones).trim()
        : null;
      const nombreProducto = it.producto || mapaNombresProductos[it.codigo_producto] || it.codigo_producto;

      itemsParaCrear.push({
        id_relevamiento: nuevoRelevamiento.id,
        codigo_producto: it.codigo_producto,
        tiene_stock: tieneStockVal,
        observaciones: otrosTexto
      });

      if (siONoTexto !== '' || otrosTexto) {
        registrosPlanosParaCrear.push({
          nombre: nombreLimpio,
          sucursal: sucursal.sucursal,
          id_sucursal: sucursal.id,
          producto: nombreProducto,
          codigo_producto: it.codigo_producto,
          si_o_no: siONoTexto,
          otros: otrosTexto,
          fecha: fechaPlana,
          created_at: ahora
        });
      }
    }

    await RelevamientoStockItem.bulkCreate(itemsParaCrear, { transaction });
    if (registrosPlanosParaCrear.length > 0) {
      await RegistroControlStock.bulkCreate(registrosPlanosParaCrear, { transaction });
    }

    // Notificación en sistema
    try {
      await Notificacion.create({
        mensaje: `Control de Stock Móvil registrado para "${sucursal.sucursal}" por ${nombreLimpio} (${totalConStock} Si, ${totalSinStock} No).`,
        tipo: 'info',
        origen: 'Control Stock Móvil'
      }, { transaction });
    } catch (e) {
      console.warn('No se pudo crear la notificación de relevamiento:', e);
    }

    await transaction.commit();

    return res.status(201).json({
      message: 'Relevamiento guardado exitosamente',
      relevamiento: {
        id: nuevoRelevamiento.id,
        id_sucursal: nuevoRelevamiento.id_sucursal,
        sucursal: sucursal.sucursal,
        responsable: nuevoRelevamiento.responsable,
        fecha: fechaPlana,
        total_productos: nuevoRelevamiento.total_productos,
        total_con_stock: nuevoRelevamiento.total_con_stock,
        total_sin_stock: nuevoRelevamiento.total_sin_stock
      }
    });
  } catch (error) {
    await transaction.rollback();
    console.error('Error al guardar relevamiento de stock:', error);
    return res.status(500).json({ error: 'Error al registrar el relevamiento de stock' });
  }
};

/**
 * Obtener historial completo plano de registros de control de stock:
 * id | nombre | sucursal | producto | si_o_no | otros | fecha (dd-mm-yyyy)
 */
exports.obtenerHistorial = async (req, res) => {
  try {
    const { id_sucursal, sucursal, limit = 1000 } = req.query;

    // Si la tabla plana está vacía pero existen relevamientos previos, sincronizarlos automáticamente una única vez
    const countPlanos = await RegistroControlStock.count();
    if (countPlanos === 0) {
      const relevamientosPrevios = await RelevamientoStock.findAll({
        include: [
          { model: Sucursal, as: 'Sucursal', attributes: ['id', 'sucursal'] },
          {
            model: RelevamientoStockItem,
            as: 'items',
            include: [{ model: Producto, as: 'producto', attributes: ['codigo', 'nombre'] }]
          }
        ],
        order: [['id', 'ASC']]
      });

      const backfillRows = [];
      for (const rel of relevamientosPrevios) {
        const fechaStr = formatearFechaDDMMYYYY(rel.fecha);
        const sucNombre = rel.Sucursal ? rel.Sucursal.sucursal : `Sucursal #${rel.id_sucursal}`;
        for (const it of (rel.items || [])) {
          const prodNombre = it.producto ? it.producto.nombre : it.codigo_producto;
          if (esProductoYogu(prodNombre)) continue;
          backfillRows.push({
            nombre: rel.responsable,
            sucursal: sucNombre,
            id_sucursal: rel.id_sucursal,
            producto: prodNombre,
            codigo_producto: it.codigo_producto,
            si_o_no: it.tiene_stock ? 'Si' : 'No',
            otros: it.observaciones || null,
            fecha: fechaStr,
            created_at: rel.fecha
          });
        }
      }
      if (backfillRows.length > 0) {
        await RegistroControlStock.bulkCreate(backfillRows);
      }
    }

    const where = {};
    if (id_sucursal) {
      where.id_sucursal = id_sucursal;
    }
    if (sucursal) {
      where.sucursal = sucursal;
    }

    const registros = await RegistroControlStock.findAll({
      where,
      order: [['id', 'DESC']],
      limit: parseInt(limit, 10) || 1000
    });

    // Filtrar preventivamente productos yogu
    const resultado = registros.filter(r => !esProductoYogu(r.producto));

    return res.json(resultado);
  } catch (error) {
    console.error('Error al obtener historial de relevamientos:', error);
    return res.status(500).json({ error: 'Error al obtener historial de relevamientos' });
  }
};

/**
 * Obtener detalle de un relevamiento específico
 */
exports.obtenerDetalle = async (req, res) => {
  try {
    const { id } = req.params;

    const relevamiento = await RelevamientoStock.findByPk(id, {
      include: [
        {
          model: Sucursal,
          as: 'Sucursal',
          attributes: ['id', 'sucursal', 'tipo']
        },
        {
          model: RelevamientoStockItem,
          as: 'items',
          include: [
            {
              model: Producto,
              as: 'producto',
              attributes: ['codigo', 'nombre']
            }
          ]
        }
      ]
    });

    if (!relevamiento) {
      return res.status(404).json({ error: 'Relevamiento no encontrado' });
    }

    return res.json(relevamiento);
  } catch (error) {
    console.error('Error al obtener detalle del relevamiento:', error);
    return res.status(500).json({ error: 'Error al obtener detalle del relevamiento' });
  }
};

/**
 * Obtener productos SIN stock para una sucursal específica según su último relevamiento
 */
exports.getProductosSinStockPorSucursal = async (req, res) => {
  try {
    const { idSucursal } = req.params;

    const sucursal = await Sucursal.findByPk(idSucursal);
    if (!sucursal) {
      return res.status(404).json({ error: 'Sucursal no encontrada' });
    }

    // Buscar el último relevamiento registrado para esta sucursal
    const ultimoRelevamiento = await RelevamientoStock.findOne({
      where: { id_sucursal: idSucursal },
      order: [['fecha', 'DESC']],
      include: [
        {
          model: RelevamientoStockItem,
          as: 'items',
          include: [
            {
              model: Producto,
              as: 'producto',
              attributes: ['codigo', 'nombre', 'tipo_calculo_piezas', 'destacado']
            }
          ]
        }
      ]
    });

    if (!ultimoRelevamiento) {
      return res.json({
        sucursal: {
          id: sucursal.id,
          sucursal: sucursal.sucursal,
          tipo: sucursal.tipo
        },
        relevamiento: null,
        productosSinStock: [],
        productosConStock: [],
        totalProductos: 0,
        totalSinStock: 0,
        totalConStock: 0
      });
    }

    const sinStock = [];
    const conStock = [];

    for (const it of ultimoRelevamiento.items) {
      const nombreProd = it.producto ? it.producto.nombre : it.codigo_producto;
      if (esProductoYogu(nombreProd)) continue;

      const itemData = {
        codigo: it.codigo_producto,
        nombre: nombreProd,
        destacado: it.producto ? it.producto.destacado : false,
        tipo_calculo_piezas: it.producto ? it.producto.tipo_calculo_piezas : 'normal',
        tiene_stock: it.tiene_stock,
        si_o_no: it.tiene_stock === true ? 'Si' : it.tiene_stock === false ? 'No' : '',
        otros: it.observaciones || ''
      };
      if (it.tiene_stock === false) {
        sinStock.push(itemData);
      } else if (it.tiene_stock === true) {
        conStock.push(itemData);
      }
    }

    sinStock.sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0) || a.nombre.localeCompare(b.nombre));
    conStock.sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0) || a.nombre.localeCompare(b.nombre));

    return res.json({
      sucursal: {
        id: sucursal.id,
        sucursal: sucursal.sucursal,
        tipo: sucursal.tipo
      },
      relevamiento: {
        id: ultimoRelevamiento.id,
        fecha: ultimoRelevamiento.fecha,
        fecha_ddmmyyyy: formatearFechaDDMMYYYY(ultimoRelevamiento.fecha),
        responsable: ultimoRelevamiento.responsable,
        observaciones: ultimoRelevamiento.observaciones,
        total_productos: sinStock.length + conStock.length,
        total_con_stock: conStock.length,
        total_sin_stock: sinStock.length
      },
      productosSinStock: sinStock,
      productosConStock: conStock,
      totalProductos: sinStock.length + conStock.length,
      totalSinStock: sinStock.length,
      totalConStock: conStock.length
    });
  } catch (error) {
    console.error('Error al obtener productos sin stock de sucursal:', error);
    return res.status(500).json({ error: 'Error al consultar productos sin stock' });
  }
};

/**
 * Obtener matriz comparativa general de todas las sucursales (columnas) y productos (filas)
 */
exports.getMatrizExistenciaSucursales = async (req, res) => {
  try {
    // 1. Todas las sucursales
    const sucursales = await Sucursal.findAll({
      attributes: ['id', 'sucursal', 'tipo', 'numero'],
      order: [['sucursal', 'ASC']]
    });

    // 2. Permisos de productos por sucursal
    const permisos = await SucursalProductoPermiso.findAll();
    const setPermisos = new Set();
    permisos.forEach(p => {
      setPermisos.add(`${p.id_sucursal}_${p.codigo_producto}`);
    });

    // 3. Último relevamiento de cada sucursal
    const ultimosRelevamientosPorSucursal = await RelevamientoStock.findAll({
      attributes: [
        'id_sucursal',
        [sequelize.fn('MAX', sequelize.col('id')), 'max_id']
      ],
      group: ['id_sucursal']
    });

    const maxIds = ultimosRelevamientosPorSucursal
      .map(r => r.get('max_id'))
      .filter(Boolean);

    const mapaStocks = {};
    const mapaOtros = {};
    const mapaInfoRelevamiento = {};

    if (maxIds.length > 0) {
      const relevamientos = await RelevamientoStock.findAll({
        where: { id: maxIds },
        include: [
          {
            model: RelevamientoStockItem,
            as: 'items',
            attributes: ['codigo_producto', 'tiene_stock', 'observaciones']
          }
        ]
      });

      for (const rel of relevamientos) {
        mapaInfoRelevamiento[rel.id_sucursal] = {
          fecha: rel.fecha,
          responsable: rel.responsable
        };
        for (const item of rel.items) {
          mapaStocks[`${rel.id_sucursal}_${item.codigo_producto}`] = item.tiene_stock;
          mapaOtros[`${rel.id_sucursal}_${item.codigo_producto}`] = item.observaciones || '';
        }
      }
    }

    // 4. Catálogo de productos (excluyendo productos que comiencen con "yogu")
    const productosRaw = await Producto.findAll({
      attributes: ['codigo', 'nombre', 'destacado', 'tipo_calculo_piezas'],
      order: [['destacado', 'DESC'], ['nombre', 'ASC']]
    });
    const productos = productosRaw.filter(p => !esProductoYogu(p.nombre));

    // 5. Armar matriz filas x columnas
    const matriz = productos.map(prod => {
      const sucursalesStock = {};
      let totalConStock = 0;
      let totalSinStock = 0;
      let totalSinRelevamiento = 0;

      for (const suc of sucursales) {
        const key = `${suc.id}_${prod.codigo}`;
        const habilitado = setPermisos.has(key);
        const tieneStock = mapaStocks[key] !== undefined ? mapaStocks[key] : null;
        const otros = mapaOtros[key] || '';

        if (habilitado) {
          if (tieneStock === true) totalConStock++;
          else if (tieneStock === false) totalSinStock++;
          else totalSinRelevamiento++;
        }

        sucursalesStock[suc.id] = {
          habilitado,
          tiene_stock: tieneStock,
          otros,
          relevamiento_info: mapaInfoRelevamiento[suc.id] || null
        };
      }

      return {
        codigo: prod.codigo,
        nombre: prod.nombre,
        destacado: prod.destacado,
        totalConStock,
        totalSinStock,
        totalSinRelevamiento,
        sucursales: sucursalesStock
      };
    });

    return res.json({
      sucursales: sucursales.map(s => ({
        id: s.id,
        nombre: s.sucursal,
        numero: s.numero,
        ultimoRelevamiento: mapaInfoRelevamiento[s.id] || null
      })),
      productos: matriz
    });
  } catch (error) {
    console.error('Error al generar matriz de existencia por sucursales:', error);
    return res.status(500).json({ error: 'Error al generar matriz de existencia' });
  }
};

