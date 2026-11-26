const { Notificacion } = require('../models');
const { Op } = require('sequelize');

// Función auxiliar para obtener fecha y hora actuales en formato local
function getFechaHoraActual() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  const horas = String(ahora.getHours()).padStart(2, '0');
  const minutos = String(ahora.getMinutes()).padStart(2, '0');

  return {
    fecha: `${anio}-${mes}-${dia}`,
    hora: `${horas}:${minutos}`
  };
}

/**
 * Obtener listado de notificaciones y conteo de no leídas filtradas por rol y ubicación
 */
exports.obtenerNotificaciones = async (req, res) => {
  try {
    const { leida, limit = 50, id_ubicacion, rol } = req.query;
    const where = {};

    if (leida !== undefined) {
      where.leida = leida === 'true' || leida === '1' || leida === true;
    }

    if (id_ubicacion) {
      where.id_ubicacion = parseInt(id_ubicacion, 10);
    }

    // Filtrado por Rol:
    // - Si el usuario es 'Admin', tiene acceso a todas las notificaciones.
    // - Si tiene otro rol, ve las notificaciones de su rol específico + las generales (rol null, vacío o 'todos').
    if (rol) {
      const rolTrim = String(rol).trim();
      if (rolTrim.toLowerCase() !== 'admin') {
        where[Op.or] = [
          { rol: null },
          { rol: '' },
          { rol: 'todos' },
          { rol: rolTrim }
        ];
      }
    }

    const notificaciones = await Notificacion.findAll({
      where,
      order: [
        ['id', 'DESC']
      ],
      limit: parseInt(limit, 10) || 50
    });

    // Conteo de no leídas respetando los mismos filtros de rol y ubicación
    const unreadWhere = { ...where, leida: false };
    const unreadCount = await Notificacion.count({ where: unreadWhere });

    return res.json({
      success: true,
      unreadCount,
      notificaciones
    });
  } catch (error) {
    console.error('[notificacionesController] Error al obtener notificaciones:', error);
    return res.status(500).json({
      error: 'Error al obtener notificaciones',
      detalles: error.message
    });
  }
};

/**
 * Crear una nueva notificación
 */
exports.crearNotificacion = async (req, res) => {
  try {
    const { mensaje, fecha, hora, rol, tipo = 'info', origen, id_ubicacion } = req.body;

    if (!mensaje || !mensaje.trim()) {
      return res.status(400).json({ error: 'El mensaje es obligatorio' });
    }

    const currentDT = getFechaHoraActual();
    const nuevaFecha = fecha || currentDT.fecha;
    const nuevaHora = hora || currentDT.hora;

    const notificacion = await Notificacion.create({
      fecha: nuevaFecha,
      hora: nuevaHora,
      mensaje: mensaje.trim(),
      rol: rol && String(rol).trim() ? String(rol).trim() : null,
      tipo: tipo || 'info',
      origen: origen || null,
      id_ubicacion: id_ubicacion || req.ubicacionId || null,
      leida: false
    });

    return res.status(201).json({
      success: true,
      notificacion
    });
  } catch (error) {
    console.error('[notificacionesController] Error al crear notificación:', error);
    return res.status(500).json({
      error: 'Error al crear la notificación',
      detalles: error.message
    });
  }
};

/**
 * Marcar una notificación individual como leída
 */
exports.marcarLeida = async (req, res) => {
  try {
    const { id } = req.params;
    const notificacion = await Notificacion.findByPk(id);

    if (!notificacion) {
      return res.status(404).json({ error: 'Notificación no encontrada' });
    }

    notificacion.leida = true;
    await notificacion.save();

    return res.json({
      success: true,
      notificacion
    });
  } catch (error) {
    console.error('[notificacionesController] Error al marcar leída:', error);
    return res.status(500).json({
      error: 'Error al actualizar la notificación',
      detalles: error.message
    });
  }
};

/**
 * Marcar todas las notificaciones como leídas (respetando filtros de rol y ubicación)
 */
exports.marcarTodasLeidas = async (req, res) => {
  try {
    const { id_ubicacion, rol } = req.body;
    const where = { leida: false };

    if (id_ubicacion) {
      where.id_ubicacion = parseInt(id_ubicacion, 10);
    }

    if (rol) {
      const rolTrim = String(rol).trim();
      if (rolTrim.toLowerCase() !== 'admin') {
        where[Op.or] = [
          { rol: null },
          { rol: '' },
          { rol: 'todos' },
          { rol: rolTrim }
        ];
      }
    }

    const [actualizadas] = await Notificacion.update(
      { leida: true },
      { where }
    );

    return res.json({
      success: true,
      mensaje: `${actualizadas} notificaciones marcadas como leídas`,
      actualizadas
    });
  } catch (error) {
    console.error('[notificacionesController] Error al marcar todas como leídas:', error);
    return res.status(500).json({
      error: 'Error al marcar todas las notificaciones como leídas',
      detalles: error.message
    });
  }
};

/**
 * Eliminar una notificación
 */
exports.eliminarNotificacion = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Notificacion.destroy({
      where: { id }
    });

    if (!deleted) {
      return res.status(404).json({ error: 'Notificación no encontrada' });
    }

    return res.json({
      success: true,
      mensaje: 'Notificación eliminada correctamente'
    });
  } catch (error) {
    console.error('[notificacionesController] Error al eliminar notificación:', error);
    return res.status(500).json({
      error: 'Error al eliminar la notificación',
      detalles: error.message
    });
  }
};
