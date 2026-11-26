<template>
  <div class="page-container animate-fade">
    <!-- Encabezado de la página -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">
          <i class="ph ph-list-checks text-orange mr-1"></i>
          Logs de Armado de Pedidos
        </h2>
        <p class="page-description">Historial cronológico de ítems armados, modificados o excluidos por cada usuario.</p>
      </div>
      <div class="header-actions flex-wrap gap-2 mt-2">
        <button class="btn btn-secondary flex-center-gap-1" @click="fetchLogs" :disabled="loading">
          <i class="ph ph-spinner spinner" v-if="loading"></i>
          <i class="ph ph-arrows-clockwise" v-else></i>
          <span>Actualizar</span>
        </button>
        <button class="btn btn-success flex-center-gap-1" @click="exportarExcel" :disabled="loading || filteredLogs.length === 0">
          <i class="ph ph-file-xls"></i>
          <span>Exportar Excel</span>
        </button>
      </div>
    </div>

    <!-- Barra de Filtros -->
    <div class="card card-filters-log mb-4">
      <div class="card-body p-3">
        <div class="filters-grid">
          <!-- Fecha Desde -->
          <div class="filter-group">
            <label class="filter-label"><i class="ph ph-calendar"></i> Fecha Desde</label>
            <input 
              type="date" 
              v-model="fechaDesde" 
              class="win-input filter-input" 
              @change="fetchLogs"
            />
          </div>

          <!-- Fecha Hasta -->
          <div class="filter-group">
            <label class="filter-label"><i class="ph ph-calendar"></i> Fecha Hasta</label>
            <input 
              type="date" 
              v-model="fechaHasta" 
              class="win-input filter-input" 
              @change="fetchLogs"
            />
          </div>

          <!-- Usuario -->
          <div class="filter-group">
            <label class="filter-label"><i class="ph ph-user"></i> Usuario</label>
            <select v-model="selectedUsuario" class="win-input filter-input" @change="fetchLogs">
              <option value="TODOS">Todos los usuarios</option>
              <option v-for="u in usuariosDisponibles" :key="u" :value="u">
                {{ u }}
              </option>
            </select>
          </div>

          <!-- Sucursal -->
          <div class="filter-group">
            <label class="filter-label"><i class="ph ph-storefront"></i> Sucursal</label>
            <select v-model="selectedSucursal" class="win-input filter-input" @change="fetchLogs">
              <option value="TODAS">Todas las sucursales</option>
              <option v-for="s in sucursalesDisponibles" :key="s" :value="s">
                {{ s }}
              </option>
            </select>
          </div>

          <!-- Búsqueda rápida -->
          <div class="filter-group filter-group-search">
            <label class="filter-label"><i class="ph ph-magnifying-glass"></i> Búsqueda Rápida</label>
            <div class="pos-relative flex-center-y">
              <input 
                type="text" 
                v-model="searchQuery" 
                placeholder="Buscar por Nº Pedido, SKU o Producto..." 
                class="win-input filter-input filter-search-input" 
              />
              <button 
                v-if="searchQuery" 
                @click="searchQuery = ''" 
                type="button" 
                class="btn-clear-search"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Métricas Rápidas / Resumen -->
    <div class="metrics-grid mb-4">
      <div class="metric-card">
        <div class="metric-icon metric-icon-cyan">
          <i class="ph ph-list-numbers"></i>
        </div>
        <div class="metric-data">
          <span class="metric-label">Total Eventos</span>
          <span class="metric-val">{{ filteredLogs.length }}</span>
        </div>
      </div>

      <div class="metric-card">
        <div class="metric-icon metric-icon-green">
          <i class="ph ph-scales"></i>
        </div>
        <div class="metric-data">
          <span class="metric-label">Kilos Cargados</span>
          <span class="metric-val text-green-light">{{ totalKilosCargados.toFixed(3) }} kg</span>
        </div>
      </div>

      <div class="metric-card">
        <div class="metric-icon metric-icon-amber">
          <i class="ph ph-users"></i>
        </div>
        <div class="metric-data">
          <span class="metric-label">Usuarios Intervinientes</span>
          <span class="metric-val">{{ totalUsuariosUnicos }}</span>
        </div>
      </div>

      <div class="metric-card">
        <div class="metric-icon metric-icon-purple">
          <i class="ph ph-shopping-cart"></i>
        </div>
        <div class="metric-data">
          <span class="metric-label">Pedidos Involucrados</span>
          <span class="metric-val">{{ totalPedidosUnicos }}</span>
        </div>
      </div>
    </div>

    <!-- Tabla de Logs (Desktop) -->
    <div class="card">
      <div class="desktop-only-table table-container">
        <table v-if="!loading && filteredLogs.length > 0" class="win-table table-logs-desktop">
          <thead>
            <tr class="thead-tr-logs">
              <th class="th-log-date">Fecha y Hora</th>
              <th class="th-log-code">Nº Pedido</th>
              <th class="th-log-suc">Sucursal</th>
              <th class="th-log-sku">SKU</th>
              <th class="th-log-prod">Producto / Descripción</th>
              <th class="th-log-peso">Armado / Kilos</th>
              <th class="th-log-action">Acción</th>
              <th class="th-log-user">Usuario</th>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="log in filteredLogs" 
              :key="log.id" 
              class="tr-log-row row-hover"
            >
              <!-- Fecha y Hora -->
              <td class="td-log-date">
                {{ formatDateTime(log.fecha) }}
              </td>

              <!-- Nº Pedido -->
              <td class="td-log-code">
                {{ log.codigo_pedido || ('#' + log.id_pedido) }}
              </td>

              <!-- Sucursal -->
              <td class="td-log-suc">
                <i class="ph ph-storefront text-secondary mr-1"></i>
                {{ log.sucursal || '-' }}
              </td>

              <!-- Código SKU -->
              <td class="td-log-sku">
                {{ log.codigo_producto }}
              </td>

              <!-- Producto -->
              <td class="td-log-prod">
                {{ log.nombre_producto || log.codigo_producto }}
              </td>

              <!-- Armado / Kilos -->
              <td class="td-log-peso">
                <span v-if="log.sin_stock" class="badge-status-pill badge-ss">
                  S/S (Sin Stock)
                </span>
                <span v-else-if="log.no_envia" class="badge-status-pill badge-ne">
                  N/E (No Envía)
                </span>
                <span v-else-if="log.accion === 'LIBERADO'" class="text-muted text-xs">
                  0.000 kg (Liberado)
                </span>
                <div v-else>
                  <strong class="text-success text-sm fw-bold">
                    {{ (parseFloat(log.peso || 0) + parseFloat(log.fraccion || 0)).toFixed(3) }} kg
                  </strong>
                  <div v-if="log.piezas > 0" class="text-xs text-secondary">
                    ({{ log.piezas }} pz)
                  </div>
                </div>
              </td>

              <!-- Acción -->
              <td class="td-log-action">
                <span 
                  class="badge-action" 
                  :class="'action-' + (log.accion || 'CARGA').toLowerCase()"
                >
                  {{ log.accion || 'CARGA' }}
                </span>
              </td>

              <!-- Usuario -->
              <td class="td-log-user">
                <span class="badge-user">
                  <i class="ph ph-user"></i>
                  {{ log.usuario }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Estado de Carga -->
        <div v-if="loading" class="p-4 text-center text-secondary">
          <i class="ph ph-spinner spinner text-3xl d-block mb-2 text-primary"></i>
          <span>Cargando historial de armado...</span>
        </div>

        <!-- Estado Vacío -->
        <div v-else-if="filteredLogs.length === 0" class="p-5 text-center text-muted">
          <i class="ph ph-receipt text-4xl d-block mb-2 opacity-40"></i>
          <span v-if="searchQuery">No se encontraron logs que coincidan con "{{ searchQuery }}".</span>
          <span v-else>No hay registros de armado en el rango de fechas seleccionado.</span>
        </div>
      </div>

      <!-- Tarjetas MÓVIL -->
      <div class="mobile-only-cards p-3">
        <div 
          v-for="log in filteredLogs" 
          :key="'mob-' + log.id" 
          class="mobile-log-card"
        >
          <div class="mobile-log-header">
            <span class="badge-ord">PEDIDO {{ log.codigo_pedido || ('#' + log.id_pedido) }}</span>
            <span class="badge-action" :class="'action-' + (log.accion || 'CARGA').toLowerCase()">
              {{ log.accion || 'CARGA' }}
            </span>
          </div>

          <div class="mobile-log-product-name">
            {{ log.nombre_producto || log.codigo_producto }}
          </div>

          <div class="mobile-log-grid">
            <div><strong>SKU:</strong> {{ log.codigo_producto }}</div>
            <div><strong>Sucursal:</strong> {{ log.sucursal || '-' }}</div>
            <div><strong>Fecha:</strong> {{ formatDateTime(log.fecha) }}</div>
            <div>
              <strong>Cargado:</strong> 
              <span v-if="log.sin_stock" class="badge-status-pill badge-ss">S/S</span>
              <span v-else-if="log.no_envia" class="badge-status-pill badge-ne">N/E</span>
              <strong v-else class="text-success fw-bold">
                {{ (parseFloat(log.peso || 0) + parseFloat(log.fraccion || 0)).toFixed(3) }} kg
              </strong>
            </div>
          </div>

          <div class="flex-end-center mt-2">
            <span class="badge-user">
              <i class="ph ph-user"></i>
              {{ log.usuario }}
            </span>
          </div>
        </div>

        <div v-if="!loading && filteredLogs.length === 0" class="p-4 text-center text-muted">
          No se encontraron registros de armado.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import * as XLSX from 'xlsx'

const logs = ref([])
const loading = ref(false)
const fechaDesde = ref('')
const fechaHasta = ref('')
const selectedUsuario = ref('TODOS')
const selectedSucursal = ref('TODAS')
const searchQuery = ref('')
const usuariosDisponibles = ref([])
const sucursalesDisponibles = ref([])

// Formato de Fecha y Hora Legible
const formatDateTime = (dateStr) => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr

  const dia = String(d.getDate()).padStart(2, '0')
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const anio = d.getFullYear()
  const hora = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  const seg = String(d.getSeconds()).padStart(2, '0')

  return `${dia}/${mes}/${anio} ${hora}:${min}:${seg}`
}

// Cargar Logs del Backend
const fetchLogs = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams()
    if (fechaDesde.value) params.append('fechaDesde', fechaDesde.value)
    if (fechaHasta.value) params.append('fechaHasta', fechaHasta.value)
    if (selectedUsuario.value && selectedUsuario.value !== 'TODOS') params.append('usuario', selectedUsuario.value)
    if (selectedSucursal.value && selectedSucursal.value !== 'TODAS') params.append('sucursal', selectedSucursal.value)

    const res = await fetch(`/api/pedidos/logs-armado?${params.toString()}`)
    if (!res.ok) throw new Error('Error al consultar logs de armado.')

    const data = await res.json()
    logs.value = data.logs || []
    
    if (data.usuariosDisponibles && data.usuariosDisponibles.length > 0) {
      usuariosDisponibles.value = data.usuariosDisponibles
    }
    if (data.sucursalesDisponibles && data.sucursalesDisponibles.length > 0) {
      sucursalesDisponibles.value = data.sucursalesDisponibles
    }
  } catch (err) {
    console.error('Error fetching logs armado:', err)
  } finally {
    loading.value = false
  }
}

// Filtrar en Frontend por Búsqueda Rápida
const filteredLogs = computed(() => {
  if (!logs.value) return []
  if (!searchQuery.value.trim()) return logs.value

  const q = searchQuery.value.trim().toLowerCase()
  return logs.value.filter(l => 
    String(l.codigo_pedido || '').toLowerCase().includes(q) ||
    String(l.codigo_producto || '').toLowerCase().includes(q) ||
    String(l.nombre_producto || '').toLowerCase().includes(q) ||
    String(l.usuario || '').toLowerCase().includes(q) ||
    String(l.sucursal || '').toLowerCase().includes(q)
  )
})

// Métricas Computadas
const totalKilosCargados = computed(() => {
  return filteredLogs.value.reduce((acc, l) => {
    if (l.sin_stock || l.no_envia) return acc
    return acc + (parseFloat(l.peso || 0) + parseFloat(l.fraccion || 0))
  }, 0)
})

const totalUsuariosUnicos = computed(() => {
  const users = new Set(filteredLogs.value.map(l => l.usuario).filter(Boolean))
  return users.size
})

const totalPedidosUnicos = computed(() => {
  const pedidos = new Set(filteredLogs.value.map(l => l.codigo_pedido || l.id_pedido).filter(Boolean))
  return pedidos.size
})

// Exportar a Excel
const exportarExcel = () => {
  if (!filteredLogs.value || filteredLogs.value.length === 0) return

  const rows = filteredLogs.value.map(l => ({
    'Fecha y Hora': formatDateTime(l.fecha),
    'Nº Pedido': l.codigo_pedido || ('#' + l.id_pedido),
    'Sucursal': l.sucursal || '-',
    'Código SKU': l.codigo_producto,
    'Producto': l.nombre_producto || '-',
    'Kilos Cargados': (parseFloat(l.peso || 0) + parseFloat(l.fraccion || 0)).toFixed(3),
    'Piezas': l.piezas || 0,
    'Sin Stock': l.sin_stock ? 'SÍ' : 'NO',
    'No Envía': l.no_envia ? 'SÍ' : 'NO',
    'Acción': l.accion || 'CARGA',
    'Usuario': l.usuario
  }))

  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.json_to_sheet(rows)
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Logs de Armado')

  XLSX.writeFile(workbook, `Logs_Armado_Pedidos_${fechaDesde.value}_al_${fechaHasta.value}.xlsx`)
}

onMounted(() => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  // Por defecto mes actual
  fechaDesde.value = `${year}-${month}-01`
  fechaHasta.value = `${year}-${month}-${day}`

  fetchLogs()
})
</script>

<style scoped>
.filters-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.85rem;
  align-items: flex-end;
}
.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.filter-group-search {
  grid-column: span 2;
}
@media (max-width: 900px) {
  .filter-group-search {
    grid-column: span 1;
  }
}
.filter-label {
  font-size: 0.74rem;
  font-weight: 800;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.3px;
  display: flex;
  align-items: center;
  gap: 0.3rem;
}
.filter-input {
  height: 36px;
  padding: 0 0.6rem;
  font-size: 0.85rem;
  font-weight: 700;
  border: 1.5px solid var(--bevel-dark);
  background: var(--bg-window);
  border-radius: 4px;
}

/* Métricas */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 0.85rem;
}
.metric-card {
  background: var(--bg-window);
  border: 1.5px solid var(--bevel-dark);
  border-radius: 6px;
  padding: 0.75rem 1rem;
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.metric-icon {
  width: 40px;
  height: 40px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.35rem;
  flex-shrink: 0;
}
.metric-data {
  display: flex;
  flex-direction: column;
}
.metric-label {
  font-size: 0.72rem;
  text-transform: uppercase;
  font-weight: 800;
  color: var(--text-secondary);
  letter-spacing: 0.4px;
}
.metric-val {
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--text-primary);
}

/* Badges */
.badge-user {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  font-weight: 800;
  background: var(--bg-tertiary);
  border: 1px solid var(--bevel-dark);
  color: var(--text-primary);
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
}

.badge-action {
  font-size: 0.74rem;
  font-weight: 800;
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
  text-transform: uppercase;
}
.badge-action.action-carga {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
}
.badge-action.action-modificacion {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
}
.badge-action.action-reemplazo {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.3);
}
.badge-action.action-liberado {
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  border: 1px solid var(--bevel-dark);
}

.badge-status-pill {
  font-size: 0.74rem;
  font-weight: 800;
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
}
.badge-ss {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.3);
}
.badge-ne {
  background: var(--bg-tertiary);
  color: var(--text-muted);
  border: 1px solid var(--bevel-dark);
}

.badge-ord {
  font-family: monospace;
  font-weight: 800;
  font-size: 0.85rem;
  color: var(--accent-primary);
  background: rgba(56, 189, 248, 0.12);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  border: 1px solid rgba(56, 189, 248, 0.3);
}

/* Tarjetas Móvil */
.mobile-log-card {
  background: var(--bg-window);
  border: 1.5px solid var(--bevel-dark);
  border-radius: 6px;
  padding: 0.85rem;
  margin-bottom: 0.75rem;
}
.mobile-log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.4rem;
}
.mobile-log-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;
  font-size: 0.82rem;
  background: var(--bg-secondary);
  padding: 0.6rem 0.75rem;
  border-radius: 4px;
  border: 1px solid var(--bevel-dark);
}

@media (max-width: 768px) {
  .desktop-only-table {
    display: none !important;
  }
  .mobile-only-cards {
    display: block !important;
  }
}
@media (min-width: 769px) {
  .mobile-only-cards {
    display: none !important;
  }
}

/* Card filters & input */
.card-filters-log {
  background: var(--bg-secondary);
  border: 2px solid var(--bevel-dark);
}

.filter-search-input {
  width: 100%;
  padding-right: 2rem;
}

.btn-clear-search-log {
  position: absolute;
  right: 0.5rem;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
}

/* Metric icon colors */
.metric-icon-cyan {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}

.metric-icon-green {
  background: rgba(34, 197, 94, 0.15);
  color: #4ade80;
}

.text-green-light {
  color: #4ade80;
}

.metric-icon-amber {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
}

.metric-icon-purple {
  background: rgba(168, 85, 247, 0.15);
  color: #c084fc;
}

/* Desktop Table Styles */
.table-logs-desktop {
  width: 100%;
  border-collapse: collapse;
  font-family: 'Nunito', sans-serif;
}

.thead-tr-logs {
  background: var(--bg-secondary);
  border-bottom: 2px solid var(--bevel-dark);
  font-size: 0.78rem;
  text-transform: uppercase;
}

.th-log-date {
  padding: 0.65rem 0.75rem;
  text-align: center;
  width: 140px;
  white-space: nowrap;
}

.th-log-code {
  padding: 0.65rem 0.75rem;
  text-align: center;
  width: 110px;
  white-space: nowrap;
}

.th-log-suc {
  padding: 0.65rem 0.75rem;
  text-align: left;
  width: 150px;
  white-space: nowrap;
}

.th-log-sku {
  padding: 0.65rem 0.75rem;
  text-align: center;
  width: 95px;
  white-space: nowrap;
}

.th-log-prod {
  padding: 0.65rem 0.75rem;
  text-align: left;
}

.th-log-peso {
  padding: 0.65rem 0.75rem;
  text-align: right;
  width: 130px;
  white-space: nowrap;
}

.th-log-action {
  padding: 0.65rem 0.75rem;
  text-align: center;
  width: 120px;
  white-space: nowrap;
}

.th-log-user {
  padding: 0.65rem 0.75rem;
  text-align: center;
  width: 140px;
  white-space: nowrap;
}

.tr-log-row {
  border-bottom: 1.5px solid var(--bevel-dark);
  font-size: 0.88rem;
}

.td-log-date {
  padding: 0.55rem 0.75rem;
  text-align: center;
  font-family: monospace;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.td-log-code {
  padding: 0.55rem 0.75rem;
  text-align: center;
  font-family: monospace;
  font-weight: 800;
  color: var(--accent-primary);
  white-space: nowrap;
}

.td-log-suc {
  padding: 0.55rem 0.75rem;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
}

.td-log-sku {
  padding: 0.55rem 0.75rem;
  text-align: center;
  font-family: monospace;
  font-weight: 800;
  color: #475569;
  white-space: nowrap;
}

.td-log-prod {
  padding: 0.55rem 0.75rem;
  font-weight: 700;
  color: var(--text-primary);
}

.td-log-peso {
  padding: 0.55rem 0.75rem;
  text-align: right;
  white-space: nowrap;
}

.td-log-action {
  padding: 0.55rem 0.75rem;
  text-align: center;
  white-space: nowrap;
}

.td-log-user {
  padding: 0.55rem 0.75rem;
  text-align: center;
  white-space: nowrap;
}

.mobile-log-product-name {
  font-weight: 800;
  font-size: 0.95rem;
  margin: 0.35rem 0;
  color: var(--text-primary);
}
</style>
