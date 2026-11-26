<template>
  <div class="page-container animate-fade">
    <!-- Header Principal -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">
          <i class="ph ph-trend-down text-accent mr-1"></i>
          Reporte de Demanda Insatisfecha
        </h2>
        <p class="page-description">
          Análisis de pedidos con productos marcados sin stock (quiebre de inventario) solicitados por sucursales.
        </p>
      </div>
      <div class="d-flex items-center gap-2 flex-wrap">
        <button class="btn btn-secondary btn-sm" @click="fetchReporte" :disabled="loading">
          <i class="ph ph-arrows-clockwise" :class="{ 'spinner': loading }"></i>
          {{ loading ? 'Actualizando...' : 'Actualizar' }}
        </button>
        <button 
          class="btn btn-secondary btn-sm d-flex items-center gap-1"
          style="background: #1f7244; color: white; border: 1px solid #165230;"
          @click="exportarExcel"
          :disabled="loading || filteredItems.length === 0"
        >
          <i class="ph ph-file-xls"></i> Exportar a Excel
        </button>
      </div>
    </div>

    <!-- Alertas -->
    <div v-if="alert.show" :class="['alert-box mb-3', alert.type]">
      <i class="ph" :class="alert.type === 'error' ? 'ph-warning-circle' : 'ph-check-circle'"></i>
      <span>{{ alert.message }}</span>
    </div>

    <!-- Barra de Filtros -->
    <div class="card mb-3">
      <div class="card-header">
        <span class="card-title"><i class="ph ph-funnel mr-1"></i>Filtros de Búsqueda</span>
        <button 
          v-if="filtroDesde || filtroHasta || filtroSucursal || searchProdQuery" 
          @click="limpiarFiltros" 
          class="btn btn-secondary btn-xs"
        >
          Limpiar Filtros
        </button>
      </div>
      <div class="card-body">
        <div class="filter-grid">
          <div class="form-group mb-0">
            <label class="form-label text-xs">Fecha Desde:</label>
            <input 
              type="date" 
              v-model="filtroDesde" 
              class="form-control form-control-sm"
              @change="fetchReporte"
            />
          </div>

          <div class="form-group mb-0">
            <label class="form-label text-xs">Fecha Hasta:</label>
            <input 
              type="date" 
              v-model="filtroHasta" 
              class="form-control form-control-sm"
              @change="fetchReporte"
            />
          </div>

          <div class="form-group mb-0">
            <label class="form-label text-xs">Sucursal:</label>
            <select 
              v-model="filtroSucursal" 
              class="form-control form-control-sm"
              @change="fetchReporte"
            >
              <option value="">-- Todas las Sucursales --</option>
              <option v-for="suc in sucursalesList" :key="suc" :value="suc">
                {{ suc }}
              </option>
            </select>
          </div>

          <div class="form-group mb-0">
            <label class="form-label text-xs">Buscar Producto (Código / Nombre):</label>
            <div class="search-input-wrap">
              <i class="ph ph-magnifying-glass search-icon"></i>
              <input 
                type="text" 
                v-model="searchProdQuery" 
                placeholder="Ej. jamón, 2443..." 
                class="form-control form-control-sm pl-4"
              />
              <button v-if="searchProdQuery" @click="searchProdQuery = ''" class="btn-clear-inline">✕</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Tarjetas de Resumen KPI -->
    <div class="kpi-row mb-3">
      <div class="card kpi-item">
        <div class="kpi-label">Total Quiebres Reportados</div>
        <div class="kpi-val">{{ filteredItems.length }}</div>
        <div class="kpi-sub">ítems no abastecidos</div>
      </div>

      <div class="card kpi-item">
        <div class="kpi-label">Pedidos Afectados</div>
        <div class="kpi-val">{{ totalPedidosAfectadosFiltered }}</div>
        <div class="kpi-sub">órdenes con faltantes</div>
      </div>

      <div class="card kpi-item">
        <div class="kpi-label">Sucursales Afectadas</div>
        <div class="kpi-val">{{ totalSucursalesAfectadasFiltered }}</div>
        <div class="kpi-sub">puntos de venta con quiebre</div>
      </div>

      <div class="card kpi-item">
        <div class="kpi-label">Productos con Faltante</div>
        <div class="kpi-val">{{ totalProductosDistintosFiltered }}</div>
        <div class="kpi-sub">códigos distintos</div>
      </div>
    </div>

    <!-- Fila con Top 5 Productos y Distribución por Sucursal -->
    <div class="row-panels mb-3">
      <!-- Top 5 Productos con mayor quiebre -->
      <div class="card panel-box">
        <div class="card-header">
          <span class="card-title"><i class="ph ph-ranking mr-1"></i>Top 5 Productos más Solicitados sin Stock</span>
        </div>
        <div class="card-body p-0">
          <div v-if="topProductosFiltrados.length > 0" class="top-list">
            <div 
              v-for="(p, index) in topProductosFiltrados" 
              :key="p.codigo" 
              class="top-list-item"
            >
              <div class="top-rank">{{ index + 1 }}</div>
              <div class="top-info">
                <div class="d-flex items-center gap-2">
                  <span class="top-code">{{ p.codigo }}</span>
                  <span class="top-name" :title="p.nombre">{{ p.nombre }}</span>
                </div>
                <div class="top-meta text-xs text-muted">
                  Stock actual en planta: 
                  <strong :class="p.stock_actual > 0 ? 'text-green' : 'text-red'">
                    {{ p.stock_actual.toFixed(2) }} kg
                  </strong>
                </div>
              </div>
              <div class="top-badge">
                <span class="badge-count">{{ p.casos }} quiebres</span>
              </div>
            </div>
          </div>
          <div v-else class="empty-notice p-3">
            Sin datos para el período seleccionado
          </div>
        </div>
      </div>

      <!-- Quiebres por Sucursal -->
      <div class="card panel-box">
        <div class="card-header">
          <span class="card-title"><i class="ph ph-buildings mr-1"></i>Quiebres de Stock por Sucursal</span>
        </div>
        <div class="card-body p-0">
          <div v-if="topSucursalesFiltradas.length > 0" class="top-list">
            <div 
              v-for="(s, index) in topSucursalesFiltradas" 
              :key="s.sucursal" 
              class="top-list-item"
            >
              <div class="top-rank">{{ index + 1 }}</div>
              <div class="top-info">
                <span class="top-name font-bold">{{ s.sucursal }}</span>
                <div class="progress-bar-wrap mt-1">
                  <div 
                    class="progress-bar-fill" 
                    :style="{ width: `${(s.casos / filteredItems.length) * 100}%` }"
                  ></div>
                </div>
              </div>
              <div class="top-badge">
                <span class="badge-count">{{ s.casos }} pedidos</span>
              </div>
            </div>
          </div>
          <div v-else class="empty-notice p-3">
            Sin datos para el período seleccionado
          </div>
        </div>
      </div>
    </div>

    <!-- Tabla Detallada -->
    <div class="card">
      <div class="card-header d-flex justify-between items-center">
        <span class="card-title">
          <i class="ph ph-list-dashes mr-1"></i>
          Detalle de Solicitudes sin Stock ({{ filteredItems.length }})
        </span>
        <span class="text-xs text-muted">Ordenado por fecha más reciente</span>
      </div>

      <div class="table-container">
        <div v-if="loading" class="loading-state">
          <i class="ph ph-spinner spinner text-2xl"></i>
          <span>Cargando reporte de demanda insatisfecha...</span>
        </div>

        <table v-else-if="filteredItems.length > 0" class="table-data">
          <thead>
            <tr>
              <th class="w-80">Pedido</th>
              <th class="w-100">Fecha</th>
              <th>Sucursal</th>
              <th class="w-90">Código</th>
              <th>Producto Solicitado</th>
              <th class="text-right w-110">Solicitado</th>
              <th class="text-right w-100">Enviado</th>
              <th class="text-right w-120">Stock Hoy Planta</th>
              <th class="text-center w-100">Estado Pedido</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="it in filteredItems" :key="it.id">
              <td>
                <router-link :to="`/pedidos`" class="pedido-link" title="Ver pedido">
                  {{ it.codigo_pedido }}
                </router-link>
              </td>
              <td class="text-muted text-xs font-mono">
                {{ formatFecha(it.fecha_pedido) }}
              </td>
              <td class="font-bold">
                {{ it.sucursal }}
              </td>
              <td class="font-mono text-muted text-xs">
                {{ it.codigo_producto }}
              </td>
              <td>
                <span class="prod-title">{{ it.nombre_producto }}</span>
              </td>
              <td class="text-right font-mono">
                <span v-if="it.piezas_solicitadas > 0">{{ it.piezas_solicitadas }} pzs</span>
                <span v-else-if="it.fraccion_solicitada > 0">{{ it.fraccion_solicitada.toFixed(2) }} kg</span>
                <span v-else class="text-muted">-</span>
              </td>
              <td class="text-right font-mono">
                <span v-if="it.piezas_enviadas > 0">{{ it.piezas_enviadas }} pzs</span>
                <span v-else-if="it.peso_enviado > 0">{{ it.peso_enviado.toFixed(2) }} kg</span>
                <span v-else class="badge-sin-envio">0 (Sin Stock)</span>
              </td>
              <td class="text-right font-mono font-bold">
                <span :class="it.stock_actual > 0 ? 'stock-disponible' : 'stock-cero'">
                  {{ it.stock_actual.toFixed(2) }} kg
                  <i v-if="it.stock_actual > 0" class="ph ph-check-circle" title="Actualmente hay stock disponible en planta"></i>
                </span>
              </td>
              <td class="text-center">
                <span class="badge-estado">{{ it.estado_pedido }}</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-else class="empty-state">
          <i class="ph ph-check-circle text-4xl text-green mb-2"></i>
          <p class="font-bold">No se registraron quiebres de stock con los filtros aplicados</p>
          <p class="text-xs text-muted">Todos los pedidos dentro del rango fueron abastecidos o no cuentan con ítems marcados como sin stock.</p>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import * as XLSX from 'xlsx'

const loading = ref(false)
const rawItems = ref([])
const alert = ref({ show: false, message: '', type: 'success' })

// Filtros
const filtroDesde = ref('')
const filtroHasta = ref('')
const filtroSucursal = ref('')
const searchProdQuery = ref('')

const showAlert = (message, type = 'success') => {
  alert.value = { show: true, message, type }
  setTimeout(() => { alert.value.show = false }, 4000)
}

const limpiarFiltros = () => {
  filtroDesde.value = ''
  filtroHasta.value = ''
  filtroSucursal.value = ''
  searchProdQuery.value = ''
  fetchReporte()
}

// Cargar reporte desde el backend
const fetchReporte = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams()
    if (filtroDesde.value) params.append('desde', filtroDesde.value)
    if (filtroHasta.value) params.append('hasta', filtroHasta.value)
    if (filtroSucursal.value) params.append('sucursal', filtroSucursal.value)

    const url = `/api/reportes/demanda-insatisfecha${params.toString() ? '?' + params.toString() : ''}`
    const res = await fetch(url)
    if (res.ok) {
      const data = await res.json()
      rawItems.value = data.items || []
    } else {
      showAlert('Error al obtener el reporte de demanda insatisfecha', 'error')
    }
  } catch (error) {
    console.error('Error fetching reporte:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    loading.value = false
  }
}

// Lista única de sucursales para el combo
const sucursalesList = computed(() => {
  const sucs = rawItems.value.map(it => it.sucursal).filter(Boolean)
  return [...new Set(sucs)].sort()
})

// Filtrado reactivo en el frontend por buscador de producto
const filteredItems = computed(() => {
  let list = rawItems.value
  if (searchProdQuery.value.trim()) {
    const q = searchProdQuery.value.toLowerCase().trim()
    list = list.filter(it => 
      (it.codigo_producto && it.codigo_producto.toLowerCase().includes(q)) ||
      (it.nombre_producto && it.nombre_producto.toLowerCase().includes(q))
    )
  }
  return list
})

// Métricas reactivas del filtro actual
const totalPedidosAfectadosFiltered = computed(() => {
  return new Set(filteredItems.value.map(it => it.id_pedido)).size
})

const totalSucursalesAfectadasFiltered = computed(() => {
  return new Set(filteredItems.value.map(it => it.sucursal)).size
})

const totalProductosDistintosFiltered = computed(() => {
  return new Set(filteredItems.value.map(it => it.codigo_producto)).size
})

// Top 5 Productos
const topProductosFiltrados = computed(() => {
  const map = {}
  filteredItems.value.forEach(it => {
    if (!map[it.codigo_producto]) {
      map[it.codigo_producto] = {
        codigo: it.codigo_producto,
        nombre: it.nombre_producto,
        casos: 0,
        stock_actual: it.stock_actual
      }
    }
    map[it.codigo_producto].casos++
  })
  return Object.values(map).sort((a, b) => b.casos - a.casos).slice(0, 5)
})

// Top Sucursales
const topSucursalesFiltradas = computed(() => {
  const map = {}
  filteredItems.value.forEach(it => {
    if (!map[it.sucursal]) {
      map[it.sucursal] = {
        sucursal: it.sucursal,
        casos: 0
      }
    }
    map[it.sucursal].casos++
  })
  return Object.values(map).sort((a, b) => b.casos - a.casos).slice(0, 5)
})

const formatFecha = (fechaStr) => {
  if (!fechaStr) return '-'
  const d = String(fechaStr).split('T')[0]
  const parts = d.split('-')
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`
  return fechaStr
}

// Exportar a Excel
const exportarExcel = () => {
  if (filteredItems.value.length === 0) return

  const dataExport = filteredItems.value.map(it => ({
    'Pedido': it.codigo_pedido,
    'Fecha': formatFecha(it.fecha_pedido),
    'Sucursal': it.sucursal,
    'Código Producto': it.codigo_producto,
    'Producto': it.nombre_producto,
    'Piezas Solicitadas': it.piezas_solicitadas || 0,
    'Fracción Solicitada': it.fraccion_solicitada || 0,
    'Piezas Enviadas': it.piezas_enviadas || 0,
    'Peso Enviado (Kg)': it.peso_enviado || 0,
    'Stock Actual Planta (Kg)': it.stock_actual,
    'Estado Pedido': it.estado_pedido
  }))

  const ws = XLSX.utils.json_to_sheet(dataExport)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Demanda Insatisfecha')

  const fechaHoy = new Date().toISOString().split('T')[0]
  XLSX.writeFile(wb, `Reporte_Demanda_Insatisfecha_${fechaHoy}.xlsx`)
  showAlert('Planilla Excel exportada exitosamente')
}

onMounted(() => {
  fetchReporte()
})
</script>

<style scoped>
.filter-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
}

@media (max-width: 900px) {
  .filter-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .filter-grid {
    grid-template-columns: 1fr;
  }
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 8px;
  color: var(--text-muted);
  font-size: 0.9rem;
}

.pl-4 {
  padding-left: 2rem !important;
}

.btn-clear-inline {
  position: absolute;
  right: 6px;
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 0.75rem;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
}

@media (max-width: 900px) {
  .kpi-row {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 600px) {
  .kpi-row {
    grid-template-columns: 1fr;
  }
}

.kpi-item {
  padding: 0.75rem 1rem !important;
  margin-bottom: 0 !important;
}

.kpi-label {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
  letter-spacing: 0.05em;
}

.kpi-val {
  font-size: 1.8rem;
  font-weight: 850;
  line-height: 1.1;
  color: var(--text-primary);
  margin: 0.15rem 0;
}

.kpi-sub {
  font-size: 0.72rem;
  color: var(--text-muted);
}

.row-panels {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
}

@media (max-width: 900px) {
  .row-panels {
    grid-template-columns: 1fr;
  }
}

.panel-box {
  margin-bottom: 0 !important;
}

.top-list {
  display: flex;
  flex-direction: column;
}

.top-list-item {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.5rem 0.85rem;
  border-bottom: 1px solid var(--bevel-dark);
}

.top-list-item:last-child {
  border-bottom: none;
}

.top-rank {
  width: 22px;
  height: 22px;
  background: var(--card-header-bg);
  border: 1px solid var(--bevel-dark);
  font-size: 0.72rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
}

.top-info {
  flex: 1;
  overflow: hidden;
}

.top-code {
  font-family: monospace;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--text-muted);
}

.top-name {
  font-size: 0.78rem;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.badge-count {
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--bg-tertiary);
  color: var(--text-primary);
  padding: 0.15rem 0.45rem;
  border: 1px solid var(--bevel-dark);
}

.progress-bar-wrap {
  width: 100%;
  height: 4px;
  background: var(--bg-window);
  border-radius: 2px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: var(--accent-primary);
}

.table-data {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}

.table-data th {
  background: var(--card-header-bg);
  color: var(--table-header-color);
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  padding: 0.5rem 0.65rem;
  border-bottom: 1px solid var(--bevel-dark);
  text-align: left;
}

.table-data td {
  padding: 0.45rem 0.65rem;
  border-bottom: 1px solid var(--bevel-dark);
  vertical-align: middle;
}

.table-data tr:hover td {
  background: var(--table-hover-bg);
}

.pedido-link {
  color: var(--accent-primary);
  text-decoration: none;
  font-weight: 700;
}

.pedido-link:hover {
  text-decoration: underline;
}

.badge-sin-envio {
  color: #dc2626;
  font-weight: 600;
  font-size: 0.72rem;
}

.stock-disponible {
  color: #16a34a;
}

.stock-cero {
  color: var(--text-muted);
}

.badge-estado {
  font-size: 0.7rem;
  padding: 0.1rem 0.35rem;
  background: var(--bg-tertiary);
  border: 1px solid var(--bevel-dark);
  color: var(--text-secondary);
}

.empty-state {
  padding: 2.5rem 1rem;
  text-align: center;
  color: var(--text-muted);
}

.loading-state {
  padding: 2rem;
  text-align: center;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.spinner {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.text-green { color: #16a34a; }
.text-red { color: #dc2626; }
.w-80 { width: 80px; }
.w-90 { width: 90px; }
.w-100 { width: 100px; }
.w-110 { width: 110px; }
.w-120 { width: 120px; }
</style>
