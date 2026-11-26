<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const isLoading = ref(false)

// ─── FECHA DE HOY ────────────────────────────────────────────────
const getTodayStr = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const formatFechaHoy = () => {
  const d = new Date()
  const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
  const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
  return `${dias[d.getDay()]} ${d.getDate()} de ${meses[d.getMonth()]}, ${d.getFullYear()}`
}

// ─── 1. CONVERSIONES PENDIENTES ──────────────────────────────────
const conversionesPendientes = ref([])

const totalKilosADescontar = computed(() => {
  return conversionesPendientes.value.reduce((acc, f) => acc + (parseFloat(f.peso_a_descontar) || 0), 0)
})

const totalKilosAFraccionar = computed(() => {
  return conversionesPendientes.value.reduce((acc, f) => acc + (parseFloat(f.peso_a_fraccionar) || 0), 0)
})

// ─── 2. ENTREGAS DEL DÍA ─────────────────────────────────────────
const entregasHoy = ref([])
const proximaEntregaFutura = ref(null)

const totalCajasHoy = computed(() => {
  return entregasHoy.value.reduce((acc, e) => acc + (parseFloat(e.cajas) || 0), 0)
})

const proveedoresHoy = computed(() => {
  const provs = entregasHoy.value.map(e => e.proveedor?.nombre).filter(Boolean)
  return [...new Set(provs)]
})

// ─── 3. PEDIDOS (PENDIENTES / PREPARANDO) ─────────────────────────
const pedidosPendientes = ref([])
const countPedidosPendientes = computed(() => {
  return pedidosPendientes.value.filter(p => !p.estado || p.estado.toLowerCase() === 'pendiente').length
})
const countPedidosPreparando = computed(() => {
  return pedidosPendientes.value.filter(p => p.estado && p.estado.toLowerCase() === 'preparando').length
})
const countPedidosListos = computed(() => {
  return pedidosPendientes.value.filter(p => p.estado && p.estado.toLowerCase() === 'listo').length
})
const totalPedidosActivos = computed(() => {
  return countPedidosPendientes.value + countPedidosPreparando.value + countPedidosListos.value
})

// ─── 4. VENCIMIENTOS (LOS 5 MÁS CERCANOS) ─────────────────────────
const vencimientosCercanos = ref([])

const formatDateDDMM = (dateStr) => {
  if (!dateStr) return '-'
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (match) {
    return `${match[3]}/${match[2]}`
  }
  return dateStr
}

const getDaysRemainingText = (vencDateStr) => {
  if (!vencDateStr) return '-'
  const cleanDate = String(vencDateStr).split('T')[0]
  const parts = cleanDate.split('-').map(Number)
  if (parts.length !== 3) return '-'
  
  const target = new Date(parts[0], parts[1] - 1, parts[2])
  target.setHours(0, 0, 0, 0)
  
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const diffTime = target - today
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  
  if (diffDays < 0) return `Vencido (${Math.abs(diffDays)}d)`
  if (diffDays === 0) return 'Hoy'
  return `${diffDays}d`
}

// ─── CARGA DE DATOS ──────────────────────────────────────────────
const cargarDashboard = async () => {
  isLoading.value = true
  const todayStr = getTodayStr()

  try {
    const [resFrac, resEntregas, resPedidos, resVenc] = await Promise.all([
      fetch('/api/fraccionados'),
      fetch('/api/proximos-ingresos'),
      fetch('/api/pedidos?estado=pendientes'),
      fetch('/api/productos/vencimientos-cercanos')
    ])

    // 1. Conversiones Pendientes
    if (resFrac.ok) {
      const dataFrac = await resFrac.json()
      conversionesPendientes.value = dataFrac.filter(f => {
        const pFrac = parseFloat(f.peso_a_fraccionar) || 0
        const pDesc = parseFloat(f.peso_a_descontar) || 0
        return pFrac > 0 || pDesc > 0
      })
    }

    // 2. Entregas del Día
    if (resEntregas.ok) {
      const dataEntregas = await resEntregas.json()
      entregasHoy.value = dataEntregas.filter(e => {
        const fStr = e.fecha ? String(e.fecha).split('T')[0] : ''
        return fStr === todayStr
      })
      const futuras = dataEntregas.filter(e => {
        const fStr = e.fecha ? String(e.fecha).split('T')[0] : ''
        return fStr > todayStr
      }).sort((a, b) => (a.fecha > b.fecha ? 1 : -1))
      proximaEntregaFutura.value = futuras.length > 0 ? futuras[0] : null
    }

    // 3. Pedidos (Pendientes / Preparando)
    if (resPedidos.ok) {
      const dataPedidos = await resPedidos.json()
      pedidosPendientes.value = Array.isArray(dataPedidos) ? dataPedidos : []
    }

    // 4. Vencimientos los 5 más cercanos
    if (resVenc.ok) {
      const dataVenc = await resVenc.json()
      vencimientosCercanos.value = Array.isArray(dataVenc) ? dataVenc.slice(0, 5) : []
    }
  } catch (error) {
    console.error('Error al cargar datos del Dashboard:', error)
  } finally {
    isLoading.value = false
  }
}

const isAdmin = computed(() => {
  return authStore.user?.rol?.toLowerCase() === 'admin'
})

onMounted(() => {
  if (isAdmin.value) {
    cargarDashboard()
  }
})
</script>

<template>
  <div v-if="isAdmin" class="page-container animate-fade">

    <!-- ── Encabezado Principal del Dashboard ── -->
    <div class="dashboard-header mb-3">
      <div class="header-titles">
        <h1 class="dashboard-title">
          Panel de Control
        </h1>
        <p class="dashboard-subtitle">
          {{ formatFechaHoy() }} &bull; Usuario activo: <strong>{{ authStore.user?.usuario || 'Invitado' }}</strong>
        </p>
      </div>
      <div class="header-actions">
        <button 
          class="btn btn-secondary btn-sm d-flex items-center gap-1 font-bold" 
          @click="cargarDashboard" 
          :disabled="isLoading"
          title="Actualizar métricas del sistema"
        >
          <i class="ph ph-arrows-clockwise" :class="{ 'spinner': isLoading }"></i>
          <span>{{ isLoading ? 'Actualizando...' : 'Actualizar' }}</span>
        </button>
      </div>
    </div>

    <!-- ── Grilla de 4 Tarjetas Principales ── -->
    <div class="dashboard-grid">

      <!-- TARJETA 1: CONVERSIONES PENDIENTES -->
      <div class="card dashboard-card" @click="router.push('/conversiones')">
        <div class="card-header dashboard-card-header">
          <div class="header-title-group">
            <i class="ph ph-arrows-left-right text-muted"></i>
            <span class="card-heading-title">Conversiones Pendientes</span>
          </div>
        </div>

        <div class="card-body dashboard-card-body">
          <div class="main-metric">
            <span class="metric-number">{{ conversionesPendientes.length }}</span>
            <span class="metric-caption">plantillas con stock pendiente</span>
          </div>

          <div class="metric-details">
            <div class="detail-row">
              <span class="detail-label">A Descontar:</span>
              <span class="detail-val">{{ totalKilosADescontar.toFixed(2) }} kg</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">A Ingresar:</span>
              <span class="detail-val">{{ totalKilosAFraccionar.toFixed(2) }} kg</span>
            </div>
          </div>
        </div>

        <div class="card-footer dashboard-card-footer">
          <span class="action-link">Ir a Conversiones <i class="ph ph-arrow-right"></i></span>
        </div>
      </div>

      <!-- TARJETA 2: ENTREGAS DEL DÍA -->
      <div class="card dashboard-card" @click="router.push('/proximas-entregas')">
        <div class="card-header dashboard-card-header">
          <div class="header-title-group">
            <i class="ph ph-calendar-check text-muted"></i>
            <span class="card-heading-title">Entregas del Día</span>
          </div>
        </div>

        <div class="card-body dashboard-card-body">
          <div class="main-metric">
            <span class="metric-number">{{ entregasHoy.length }}</span>
            <span class="metric-caption">
              {{ entregasHoy.length === 1 ? 'entrega programada' : 'entregas programadas' }}
            </span>
          </div>

          <div class="metric-details">
            <template v-if="entregasHoy.length > 0">
              <div class="detail-row">
                <span class="detail-label">Cajas totales:</span>
                <span class="detail-val">{{ totalCajasHoy.toFixed(0) }} bultos</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">Proveedores:</span>
                <span class="detail-val text-truncate" :title="proveedoresHoy.join(', ')">
                  {{ proveedoresHoy.join(', ') || '-' }}
                </span>
              </div>
            </template>
            <template v-else>
              <div class="empty-state-notice">
                <span v-if="proximaEntregaFutura">
                  Próxima: {{ formatDateDDMM(proximaEntregaFutura.fecha) }} ({{ proximaEntregaFutura.proveedor?.nombre }})
                </span>
                <span v-else>Sin entregas programadas hoy</span>
              </div>
            </template>
          </div>
        </div>

        <div class="card-footer dashboard-card-footer">
          <span class="action-link">Ver Próximas Entregas <i class="ph ph-arrow-right"></i></span>
        </div>
      </div>

      <!-- TARJETA 3: PEDIDOS (PENDIENTES / PREPARANDO) -->
      <div class="card dashboard-card" @click="router.push('/pedidos?estado=pendientes')">
        <div class="card-header dashboard-card-header">
          <div class="header-title-group">
            <i class="ph ph-shopping-cart text-muted"></i>
            <span class="card-heading-title">Pedidos</span>
          </div>
        </div>

        <div class="card-body dashboard-card-body">
          <div class="main-metric">
            <span class="metric-number">{{ totalPedidosActivos }}</span>
            <span class="metric-caption">pedidos en circuito</span>
          </div>

          <div class="metric-details">
            <div class="detail-row">
              <span class="detail-label">Pendientes:</span>
              <span class="detail-val">{{ countPedidosPendientes }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">En Preparación:</span>
              <span class="detail-val">{{ countPedidosPreparando }}</span>
            </div>
          </div>
        </div>

        <div class="card-footer dashboard-card-footer">
          <span class="action-link">Gestionar Pedidos <i class="ph ph-arrow-right"></i></span>
        </div>
      </div>

      <!-- TARJETA 4: VENCIMIENTOS (LOS 5 MÁS CERCANOS) -->
      <div class="card dashboard-card" @click="router.push('/vencimientos')">
        <div class="card-header dashboard-card-header">
          <div class="header-title-group">
            <i class="ph ph-calendar-x text-muted"></i>
            <span class="card-heading-title">Vencimientos (5 más cercanos)</span>
          </div>
        </div>

        <div class="card-body dashboard-card-body p-0">
          <div v-if="vencimientosCercanos.length > 0" class="vencimientos-mini-list">
            <div 
              v-for="v in vencimientosCercanos" 
              :key="v.id" 
              class="vencimiento-item"
            >
              <div class="venc-info">
                <span class="venc-code">{{ v.codigo_producto }}</span>
                <span class="venc-name" :title="v.producto?.nombre">{{ v.producto?.nombre || 'Producto' }}</span>
              </div>
              <div class="venc-meta">
                <span class="venc-peso">{{ parseFloat(v.peso || 0).toFixed(1) }} kg</span>
                <span class="venc-date">
                  {{ formatDateDDMM(v.vencimiento) }} ({{ getDaysRemainingText(v.vencimiento) }})
                </span>
              </div>
            </div>
          </div>
          <div v-else class="empty-state-notice p-3">
            <span>Sin vencimientos registrados</span>
          </div>
        </div>

        <div class="card-footer dashboard-card-footer">
          <span class="action-link">Ver Todos los Vencimientos <i class="ph ph-arrow-right"></i></span>
        </div>
      </div>

    </div>

    <!-- ── SEPARADOR (<HR>) ── -->
    <hr class="dashboard-divider" />

    <!-- ── SECCIÓN INFERIOR PARA PRÓXIMAS CARDS ── -->
    <div class="dashboard-secondary-section">
      <!-- Espacio reservado para las próximas cards a definir -->
    </div>

  </div>
  <div v-else></div>
</template>

<style scoped>
/* ─── Encabezado del Dashboard ────────────────────────────── */
.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.4rem 0.2rem;
  border-bottom: 2px solid var(--bevel-dark);
}

.dashboard-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text-primary);
  margin: 0;
  letter-spacing: -0.5px;
}

.dashboard-subtitle {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin: 0.15rem 0 0 0;
}

/* ─── Grilla Principal de Tarjetas ───────────────────────── */
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.85rem;
  margin-top: 0.6rem;
}

@media (max-width: 1200px) {
  .dashboard-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .dashboard-grid {
    grid-template-columns: 1fr;
  }
}

/* ─── Tarjeta Dashboard Unificada ───────────────────────── */
.dashboard-card {
  display: flex;
  flex-direction: column;
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  box-shadow: none;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
  user-select: none;
  min-height: 220px;
}

.dashboard-card:hover {
  border-color: var(--bevel-darker);
  background: #152033;
}

/* ─── Card Header Estándar ───────────────────────────────── */
.dashboard-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.6rem 0.85rem;
  background: var(--card-header-bg);
  border-bottom: 1.5px solid var(--bevel-dark);
}

.header-title-group {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.header-title-group i {
  font-size: 1rem;
}

.card-heading-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-primary);
}

/* ─── Card Body Estándar ─────────────────────────────────── */
.dashboard-card-body {
  padding: 0.85rem !important;
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.65rem;
  background: transparent;
}

.dashboard-card-body.p-0 {
  padding: 0 !important;
}

.main-metric {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.metric-number {
  font-size: 2.2rem;
  font-weight: 850;
  line-height: 1;
  color: var(--text-primary);
  font-family: inherit;
  letter-spacing: -0.5px;
}

.metric-caption {
  font-size: 0.75rem;
  color: var(--text-muted);
  font-weight: 500;
}

.metric-details {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--bevel-dark);
  font-size: 0.78rem;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.detail-label {
  color: var(--text-muted);
  font-size: 0.75rem;
}

.detail-val {
  color: var(--text-primary);
  font-weight: 700;
  font-size: 0.78rem;
}

.text-truncate {
  max-width: 140px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ─── Vencimientos Mini List ─────────────────────────────── */
.vencimientos-mini-list {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.vencimiento-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.35rem 0.75rem;
  border-bottom: 1px solid var(--bevel-dark);
  font-size: 0.75rem;
  gap: 0.4rem;
}

.vencimiento-item:last-child {
  border-bottom: none;
}

.venc-info {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  max-width: 140px;
}

.venc-code {
  font-family: monospace;
  font-size: 0.68rem;
  font-weight: 700;
  color: var(--text-muted);
  line-height: 1;
}

.venc-name {
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.73rem;
}

.venc-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.1rem;
}

.venc-peso {
  font-weight: 700;
  font-size: 0.72rem;
  color: var(--text-primary);
}

.venc-date {
  font-size: 0.68rem;
  color: var(--text-muted);
}

/* ─── Card Footer ────────────────────────────────────────── */
.dashboard-card-footer {
  padding: 0.45rem 0.85rem;
  background: var(--card-header-bg);
  border-top: 1px solid var(--bevel-dark);
  display: flex;
  justify-content: flex-end;
}

.action-link {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 0.25rem;
  text-decoration: none;
  transition: color 0.15s ease;
}

.dashboard-card:hover .action-link {
  color: var(--text-primary);
}

/* ─── Separador (<HR>) ───────────────────────────────────── */
.dashboard-divider {
  border: 0;
  height: 0;
  border-top: 1.5px solid var(--bevel-dark);
  margin: 1.5rem 0;
}

/* ─── Empty state ────────────────────────────────────────── */
.empty-state-notice {
  display: flex;
  align-items: center;
  color: var(--text-muted);
  font-size: 0.75rem;
  font-style: italic;
  padding: 0.35rem 0;
}

/* Spinner */
.spinner {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>
