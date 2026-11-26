const wmsService = require('./wmsService');

let isSyncingStock = false;
let isCheckingIngresos = false;
let stockIntervalTimer = null;

/**
 * Ejecuta la sincronización de stock con Block WMS con protección de concurrencia
 */
const ejecutarSincronizacionStock = async () => {
  if (isSyncingStock) {
    console.log('[cronService] Sincronización de stock omitida: ya hay una tarea en ejecución.');
    return;
  }

  isSyncingStock = true;
  const inicio = Date.now();
  console.log('[cronService] Iniciando sincronización programada de stock con Block WMS (5 min)...');

  try {
    const report = await wmsService.sincronizarStock(1, 'Auto-Sync Block (5 min)');
    const duracion = ((Date.now() - inicio) / 1000).toFixed(2);
    console.log(`[cronService] Sincronización de stock completada en ${duracion}s. Actualizados: ${report.actualizados || 0}, No encontrados: ${report.noEncontrados || 0}`);
  } catch (error) {
    console.error('[cronService] Error en sincronización programada de stock:', error.message);
  } finally {
    isSyncingStock = false;
  }
};

/**
 * Ejecuta la verificación de nuevos ingresos pendientes en Block WMS
 */
const ejecutarVerificacionIngresos = async () => {
  if (isCheckingIngresos) {
    return;
  }

  isCheckingIngresos = true;
  try {
    const res = await wmsService.verificarNuevosIngresosBlock();
    if (res.nuevas > 0) {
      console.log(`[cronService] Se encontraron y notificaron ${res.nuevas} nuevas órdenes de ingreso en Block.`);
    }
  } catch (error) {
    console.error('[cronService] Error en verificación programada de ingresos Block:', error.message);
  } finally {
    isCheckingIngresos = false;
  }
};

/**
 * Iniciar el servicio de sincronización automática y verificación periódica
 * (SUSPENDIDO: Todas las consultas y sincronizaciones con Block WMS son manuales)
 */
const iniciarTareasProgramadas = () => {
  console.log('[cronService] Tareas automáticas en segundo plano suspendidas. Operación de Block WMS en modo manual.');
  return null;
};

/**
 * Detener temporizadores (para shutdown limpio)
 */
const detenerTareasProgramadas = () => {
  if (stockIntervalTimer) {
    clearInterval(stockIntervalTimer);
    stockIntervalTimer = null;
    console.log('[cronService] Tareas programadas detenidas.');
  }
};

module.exports = {
  iniciarTareasProgramadas,
  detenerTareasProgramadas,
  ejecutarSincronizacionStock,
  ejecutarVerificacionIngresos
};
