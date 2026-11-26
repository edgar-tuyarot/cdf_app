<template>
  <div class="page-container animate-fade">
    <!-- Header Principal -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">
          <i class="ph ph-calendar-check" style="color: var(--accent-primary); margin-right: 0.35rem;"></i>
          Próximas Entregas
        </h2>
        <p class="page-description">
          Planificación y calendario de ingresos de mercadería por proveedor. Selecciona un proveedor en el calendario para consultar los productos a ingresar.
        </p>
      </div>
      <div style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap;">
        <button class="btn btn-primary" @click="goToCargar(null)">
          <i class="ph ph-plus-circle" style="font-size: 1.1rem; margin-right: 0.3rem;"></i>
          Cargar Próximas Entregas
        </button>
      </div>
    </div>

    <!-- Barra de Alertas -->
    <div v-if="alert.show" :class="['alert-box mb-3', alert.type]">
      <i :class="alert.type === 'danger' ? 'ph ph-warning-circle' : 'ph ph-check-circle'" style="margin-right: 0.4rem;"></i>
      {{ alert.message }}
    </div>

    <!-- Controles de Navegación del Calendario -->
    <div class="card mb-3">
      <div class="card-body calendar-controls-bar">
        <div class="month-nav-group">
          <button class="btn btn-secondary btn-sm" @click="prevMonth">
            Anterior
          </button>
          <div class="current-month-display">
            <span>{{ monthNameDisplay }} {{ currentYear }}</span>
          </div>
          <button class="btn btn-secondary btn-sm" @click="nextMonth">
            Siguiente
          </button>
          <button class="btn btn-secondary btn-sm" @click="goToToday" style="margin-left: 0.5rem;">
            Hoy
          </button>
        </div>

        <div class="filter-provider-group">
          <label class="filter-label">Filtrar Proveedor:</label>
          <select v-model="filterProveedorId" class="form-input form-select-filter">
            <option value="">-- Todos los Proveedores --</option>
            <option v-for="prov in proveedores" :key="prov.id" :value="prov.id">
              {{ prov.nombre }}
            </option>
          </select>
          <button v-if="filterProveedorId" @click="filterProveedorId = ''" class="btn btn-secondary btn-sm" title="Limpiar filtro">
            Limpiar
          </button>
        </div>
      </div>
    </div>

    <!-- Grilla del Calendario -->
    <div class="card mb-4 calendar-card">
      <div class="calendar-grid-header">
        <div v-for="dayName in ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']" :key="dayName" class="calendar-header-day">
          {{ dayName }}
        </div>
      </div>

      <div v-if="loading" class="calendar-loading-overlay">
        <span>Cargando entregas programadas...</span>
      </div>

      <div v-else class="calendar-grid">
        <div 
          v-for="cell in calendarCells" 
          :key="cell.dateStr"
          :class="[
            'calendar-day-cell',
            { 'is-other-month': !cell.isCurrentMonth },
            { 'is-today': cell.isToday },
            { 'has-selected-date': selectedDate === cell.dateStr }
          ]"
          @click="onDayClick(cell)"
        >
          <!-- Encabezado de la celda de día -->
          <div class="day-cell-top">
            <span class="day-number" :class="{ 'today-number': cell.isToday }">
              {{ cell.dayNumber }}
            </span>
            <button 
              class="add-day-btn" 
              title="Programar entrega para este día" 
              @click.stop="goToCargar(cell.dateStr)"
            >
              +
            </button>
          </div>

          <!-- Badges / Botones de Proveedores con Entregas -->
          <div class="day-cell-content">
            <div 
              v-for="group in cell.providerGroups" 
              :key="group.id_proveedor"
              :class="[
                'provider-badge-btn',
                { 'is-active': isProviderSelected(cell.dateStr, group.id_proveedor) }
              ]"
              :title="`${group.proveedorNombre} - ${group.totalCajas} cajas (${group.items.length} productos). Clic para ver productos.`"
              @click.stop="selectProviderDeliveries(cell.dateStr, group)"
            >
              <span class="provider-badge-name">
                {{ group.proveedorNombre }}
              </span>
              <span class="provider-badge-count">
                {{ group.totalCajas }} cjs
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Sección Inferior: Tabla de Productos a Ingresar -->
    <div class="card table-detail-card" ref="tableDetailSection">
      <div class="card-header table-detail-header">
        <div class="table-title-wrap">
          <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
            <h3 class="table-section-title">
              <span v-if="selectedProviderInfo">
                Productos a Ingresar: 
                <strong style="color: var(--accent-primary);">{{ selectedProviderInfo.nombre }}</strong>
                <span> - {{ formatDateDisplay(selectedDate) }}</span>
              </span>
              <span v-else-if="selectedDate">
                Productos a Ingresar: 
                <span> - {{ formatDateDisplay(selectedDate) }}</span>
                <span style="font-size: 0.85rem; font-weight: normal; color: var(--text-muted); margin-left: 0.4rem;">
                  (Todos los proveedores de la fecha)
                </span>
              </span>
              <span v-else>
                Productos a Ingresar
                <span style="font-size: 0.85rem; font-weight: normal; color: var(--text-muted); margin-left: 0.4rem;">
                  (Selecciona un proveedor en el calendario)
                </span>
              </span>
            </h3>
          </div>
          <div class="table-metrics-pills">
            <span>Total Cajas: <strong>{{ totalCajasSeleccionadas }}</strong></span>
            <span>Productos: <strong>{{ productosSeleccionados.length }}</strong></span>
            <button 
              v-if="selectedDate || selectedProveedorId" 
              class="btn btn-secondary btn-sm" 
              @click="clearSelection"
              title="Mostrar todas las próximas entregas del mes"
            >
              Ver Todo el Mes
            </button>
            <button 
              v-if="selectedDate" 
              class="btn btn-primary btn-sm" 
              @click="goToCargar(selectedDate, selectedProveedorId)"
              title="Agregar producto a esta fecha"
            >
              + Cargar Entregas
            </button>
          </div>
        </div>

        <!-- Buscador rápido en la tabla -->
        <div class="table-search-row">
          <div class="table-search-box">
            <input 
              type="text" 
              v-model="tableSearchText" 
              placeholder="Filtrar por código, producto o proveedor..." 
            />
            <button v-if="tableSearchText" @click="tableSearchText = ''" class="btn btn-xs">
              Limpiar
            </button>
          </div>
        </div>
      </div>

      <!-- Tabla de Productos -->
      <div class="table-container">
        <table v-if="filteredTableProducts.length > 0" class="access-table">
          <thead>
            <tr>
              <th v-if="!selectedProveedorId">Proveedor</th>
              <th v-if="!selectedDate" class="text-center">Fecha</th>
              <th>Código</th>
              <th>Producto</th>
              <th class="text-right">Cajas</th>
              <th class="text-right d-none-mobile">Peso Est.</th>
              <th class="text-center">Estado</th>
              <th>Observaciones</th>
              <th class="text-center" style="width: 140px;">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="item in filteredTableProducts" 
              :key="item.id"
              :class="{ 'row-received': item.estado === 'Recibido' }"
            >
              <td v-if="!selectedProveedorId">
                {{ item.proveedor?.nombre || 'Proveedor Desconocido' }}
              </td>
              <td v-if="!selectedDate" class="text-center" style="font-family: monospace; font-weight: bold;">
                {{ formatDateDisplay(item.fecha) }}
              </td>
              <td style="font-family: monospace; font-weight: bold; color: var(--accent-info);">
                {{ item.codigo_producto }}
              </td>
              <td>
                <strong>{{ item.producto?.nombre || 'Producto no encontrado' }}</strong>
              </td>
              <td class="text-right font-bold">
                {{ item.cajas }}
              </td>
              <td class="text-right d-none-mobile" style="color: var(--text-secondary); font-family: monospace;">
                {{ getPesoEstimado(item) }}
              </td>
              <td class="text-center">
                <span 
                  :class="item.estado === 'Recibido' ? 'text-success' : 'text-warning'"
                  class="font-bold cursor-pointer"
                  @click="toggleEstado(item)"
                  title="Clic para cambiar estado"
                >
                  {{ item.estado || 'Pendiente' }}
                </span>
              </td>
              <td style="font-size: 0.82rem; color: var(--text-muted); max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                {{ item.observaciones || '-' }}
              </td>
              <td class="text-center">
                <div class="row-actions" style="display: flex; gap: 0.35rem; justify-content: center;">
                  <button 
                    class="btn-action-text" 
                    title="Editar entrega"
                    @click="openEditModal(item)"
                  >
                    Editar
                  </button>
                  <button 
                    class="btn-action-text text-danger" 
                    title="Eliminar entrega"
                    @click="confirmDelete(item)"
                  >
                    Eliminar
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Estado vacío cuando no hay ítems -->
        <div v-else class="empty-state-wrap">
          <i class="ph ph-calendar-x empty-state-icon"></i>
          <h4 class="empty-state-title">No hay productos para mostrar</h4>
          <p class="empty-state-desc">
            <span v-if="selectedProviderInfo">
              No se encontraron registros de entrega para <strong>{{ selectedProviderInfo.nombre }}</strong> en esta fecha.
            </span>
            <span v-else-if="selectedDate">
              No hay entregas programadas para el <strong>{{ formatDateDisplay(selectedDate) }}</strong>.
            </span>
            <span v-else>
              Selecciona un botón de proveedor en el calendario para consultar los productos a ingresar, o presiona <strong>"Nuevo Próximo Ingreso"</strong> para programar una entrega.
            </span>
          </p>
          <div style="margin-top: 1rem;">
            <button class="btn btn-primary" @click="goToCargar(selectedDate, selectedProveedorId)">
              <i class="ph ph-plus-circle"></i> Cargar Próximas Entregas
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================
         MODAL: EDITAR PRÓXIMO INGRESO
         ============================================================ -->
    <div v-if="showEditModal" class="modal-overlay" @click.self="showEditModal = false">
      <div class="modal-card modal-sm">
        <div class="modal-header">
          <div class="modal-title">
            <i class="ph ph-pencil-simple" style="color: var(--accent-primary);"></i>
            Editar Próximo Ingreso
          </div>
          <button class="win-dialog-close" @click="showEditModal = false">✕</button>
        </div>

        <form @submit.prevent="saveEditIngreso" class="modal-body">
          <div class="edit-product-summary mb-3">
            <div style="font-size: 0.8rem; color: var(--text-muted);">Producto</div>
            <div style="font-size: 0.95rem; font-weight: 700; color: var(--text-primary);">
              {{ editForm.producto_nombre }}
            </div>
            <div style="font-family: monospace; font-size: 0.82rem; color: var(--accent-info);">
              {{ editForm.codigo_producto }}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label required-label">Proveedor</label>
            <select v-model="editForm.id_proveedor" class="form-input" required>
              <option v-for="prov in proveedores" :key="prov.id" :value="prov.id">
                {{ prov.nombre }}
              </option>
            </select>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label required-label">Fecha Programada</label>
              <input type="date" v-model="editForm.fecha" class="form-input" required />
            </div>

            <div class="form-group">
              <label class="form-label required-label">Cantidad de Cajas</label>
              <input type="number" min="1" step="1" v-model.number="editForm.cajas" class="form-input text-right font-bold" required />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Estado</label>
            <select v-model="editForm.estado" class="form-input">
              <option value="Pendiente">Pendiente</option>
              <option value="Recibido">Recibido</option>
              <option value="Cancelado">Cancelado</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Observaciones</label>
            <textarea v-model="editForm.observaciones" class="form-input" rows="2"></textarea>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="showEditModal = false" :disabled="saving">
              Cancelar
            </button>
            <button type="submit" class="btn btn-primary" :disabled="saving">
              <span v-if="saving"><i class="ph ph-spinner animate-spin"></i> Guardando...</span>
              <span v-else><i class="ph ph-floppy-disk"></i> Actualizar</span>
            </button>
          </div>
        </form>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { formatDateDisplay } from '../utils/dateFormat'
import { useWinDialog } from '../composables/useWinDialog'

const router = useRouter()
const { winConfirm, winAlert } = useWinDialog()

// Estado principal de datos
const proximosIngresos = ref([])
const proveedores = ref([])
const productos = ref([])
const loading = ref(false)
const saving = ref(false)

// Alert bar local
const alert = ref({ show: false, message: '', type: 'success' })
const showAlert = (message, type = 'success') => {
  alert.value = { show: true, message, type }
  setTimeout(() => { alert.value.show = false }, 4500)
}

// Filtro de proveedor global
const filterProveedorId = ref('')

// Fecha y selección activa
const today = new Date()
const currentYear = ref(today.getFullYear())
const currentMonth = ref(today.getMonth()) // 0-index (0 = Enero)

const selectedDate = ref('')
const selectedProveedorId = ref(null)
const tableSearchText = ref('')
const tableDetailSection = ref(null)

// Nombres de los meses en español
const monthNames = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
]

const monthNameDisplay = computed(() => monthNames[currentMonth.value])

// Navegación de mes
const prevMonth = () => {
  if (currentMonth.value === 0) {
    currentMonth.value = 11
    currentYear.value--
  } else {
    currentMonth.value--
  }
  loadProximosIngresos()
}

const nextMonth = () => {
  if (currentMonth.value === 11) {
    currentMonth.value = 0
    currentYear.value++
  } else {
    currentMonth.value++
  }
  loadProximosIngresos()
}

const goToToday = () => {
  const now = new Date()
  currentYear.value = now.getFullYear()
  currentMonth.value = now.getMonth()
  const todayStr = getTodayStr()
  selectedDate.value = todayStr
  loadProximosIngresos()
}

const getTodayStr = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// Cargar Proveedores y Productos para los Selects
const loadMaestros = async () => {
  try {
    const [resProv, resProd] = await Promise.all([
      fetch('/api/proveedores'),
      fetch('/api/productos')
    ])
    if (resProv.ok) {
      const dataProv = await resProv.json()
      proveedores.value = dataProv.sort((a, b) => a.nombre.localeCompare(b.nombre))
    }
    if (resProd.ok) {
      const dataProd = await resProd.json()
      productos.value = dataProd
    }
  } catch (err) {
    console.error('Error al cargar datos maestros:', err)
  }
}

// Cargar Próximos Ingresos desde el backend
const loadProximosIngresos = async () => {
  loading.value = true
  try {
    const mesFormatted = `${currentYear.value}-${String(currentMonth.value + 1).padStart(2, '0')}`
    const res = await fetch(`/api/proximos-ingresos?mes=${mesFormatted}`)
    if (!res.ok) throw new Error('Error al cargar próximos ingresos')
    proximosIngresos.value = await res.json()
  } catch (err) {
    console.error('Error al cargar próximos ingresos:', err)
    showAlert('No se pudieron obtener las entregas programadas', 'danger')
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  selectedDate.value = getTodayStr()
  await Promise.all([loadMaestros(), loadProximosIngresos()])
})

// ============================================================
// LÓGICA DE GENERACIÓN DE CELDAS DEL CALENDARIO
// ============================================================
const calendarCells = computed(() => {
  const year = currentYear.value
  const month = currentMonth.value
  const todayStr = getTodayStr()

  // Primer día del mes y cantidad de días
  const firstDayOfMonth = new Date(year, month, 1)
  const lastDayOfMonth = new Date(year, month + 1, 0)
  const daysInCurrentMonth = lastDayOfMonth.getDate()

  // Día de la semana del primer día (0 = Domingo, 1 = Lunes, etc.)
  // Lo convertimos a formato Lunes = 0, Domingo = 6
  let firstDayIndex = firstDayOfMonth.getDay() - 1
  if (firstDayIndex === -1) firstDayIndex = 6

  // Días del mes anterior para rellenar
  const prevMonthLastDay = new Date(year, month, 0).getDate()
  const cells = []

  // Relleno mes anterior
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i
    const prevMonthIdx = month === 0 ? 11 : month - 1
    const prevYear = month === 0 ? year - 1 : year
    const dateStr = `${prevYear}-${String(prevMonthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
    cells.push({
      dateStr,
      dayNumber: dayNum,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      providerGroups: []
    })
  }

  // Días del mes actual
  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({
      dateStr,
      dayNumber: d,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      providerGroups: []
    })
  }

  // Relleno mes siguiente hasta completar múltiplos de 7 (hasta 35 o 42 días)
  const totalDays = cells.length
  const nextDaysNeeded = totalDays % 7 === 0 ? 0 : 7 - (totalDays % 7)
  for (let n = 1; n <= nextDaysNeeded; n++) {
    const nextMonthIdx = month === 11 ? 0 : month + 1
    const nextYear = month === 11 ? year + 1 : year
    const dateStr = `${nextYear}-${String(nextMonthIdx + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`
    cells.push({
      dateStr,
      dayNumber: n,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      providerGroups: []
    })
  }

  // Mapear ingresos a las celdas correspondientes agrupados por proveedor
  cells.forEach(cell => {
    let dayDeliveries = proximosIngresos.value.filter(item => {
      if (!item.fecha) return false
      const itemFecha = String(item.fecha).slice(0, 10)
      return itemFecha === cell.dateStr
    })

    // Aplicar filtro de proveedor si está activo
    if (filterProveedorId.value) {
      dayDeliveries = dayDeliveries.filter(item => Number(item.id_proveedor) === Number(filterProveedorId.value))
    }

    // Agrupar por proveedor
    const provMap = new Map()
    dayDeliveries.forEach(item => {
      const pId = item.id_proveedor
      const pNombre = item.proveedor?.nombre || `Proveedor #${pId}`
      if (!provMap.has(pId)) {
        provMap.set(pId, {
          id_proveedor: pId,
          proveedorNombre: pNombre,
          totalCajas: 0,
          items: []
        })
      }
      const group = provMap.get(pId)
      group.totalCajas += (parseFloat(item.cajas) || 0)
      group.items.push(item)
    })

    cell.providerGroups = Array.from(provMap.values()).sort((a, b) => a.proveedorNombre.localeCompare(b.proveedorNombre))
  })

  return cells
})

// ============================================================
// INTERACCIÓN Y SELECCIÓN DE PROVEEDOR / DÍA
// ============================================================
const isProviderSelected = (dateStr, provId) => {
  return selectedDate.value === dateStr && Number(selectedProveedorId.value) === Number(provId)
}

const selectProviderDeliveries = (dateStr, group) => {
  selectedDate.value = dateStr
  selectedProveedorId.value = group.id_proveedor

  // Scroll suave hacia la tabla de detalle
  nextTick(() => {
    if (tableDetailSection.value) {
      tableDetailSection.value.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  })
}

const onDayClick = (cell) => {
  selectedDate.value = cell.dateStr
  // Si el día tiene un solo proveedor, preseleccionarlo; si tiene varios o ninguno, dejar proveedor en null para ver todos
  if (cell.providerGroups.length === 1) {
    selectedProveedorId.value = cell.providerGroups[0].id_proveedor
  } else {
    selectedProveedorId.value = null
  }
}

const clearSelection = () => {
  selectedDate.value = ''
  selectedProveedorId.value = null
  tableSearchText.value = ''
}

const selectedProviderInfo = computed(() => {
  if (!selectedProveedorId.value) return null
  return proveedores.value.find(p => Number(p.id) === Number(selectedProveedorId.value)) || { nombre: 'Proveedor Seleccionado' }
})

// ============================================================
// LISTADO Y FILTRADO DE PRODUCTOS EN LA TABLA
// ============================================================
const productosSeleccionados = computed(() => {
  let list = proximosIngresos.value

  // Si hay fecha seleccionada
  if (selectedDate.value) {
    list = list.filter(item => String(item.fecha).slice(0, 10) === selectedDate.value)
  }

  // Si hay proveedor seleccionado
  if (selectedProveedorId.value) {
    list = list.filter(item => Number(item.id_proveedor) === Number(selectedProveedorId.value))
  } else if (filterProveedorId.value) {
    list = list.filter(item => Number(item.id_proveedor) === Number(filterProveedorId.value))
  }

  return list
})

const filteredTableProducts = computed(() => {
  const query = tableSearchText.value.toLowerCase().trim()
  if (!query) return productosSeleccionados.value

  return productosSeleccionados.value.filter(item => {
    const prodName = (item.producto?.nombre || '').toLowerCase()
    const prodCode = (item.codigo_producto || '').toLowerCase()
    const provName = (item.proveedor?.nombre || '').toLowerCase()
    const obs = (item.observaciones || '').toLowerCase()
    return prodName.includes(query) || prodCode.includes(query) || provName.includes(query) || obs.includes(query)
  })
})

const totalCajasSeleccionadas = computed(() => {
  return productosSeleccionados.value.reduce((acc, item) => acc + (parseFloat(item.cajas) || 0), 0)
})

const getPesoEstimado = (item) => {
  const prod = item.producto
  if (prod && parseFloat(prod.peso_pieza) > 0) {
    const total = parseFloat(item.cajas) * parseFloat(prod.peso_pieza)
    return total > 0 ? `${total.toFixed(2)} kg` : '-'
  }
  return '-'
}

// Cambiar estado rápido (Pendiente <-> Recibido)
const toggleEstado = async (item) => {
  const nuevoEstado = item.estado === 'Recibido' ? 'Pendiente' : 'Recibido'
  try {
    const res = await fetch(`/api/proximos-ingresos/${item.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado: nuevoEstado })
    })
    if (!res.ok) throw new Error('Error al actualizar estado')
    const updated = await res.json()
    item.estado = updated.estado
    showAlert(`Entrega marcada como ${nuevoEstado}`, 'success')
  } catch (err) {
    showAlert('Error al actualizar estado', 'danger')
  }
}

// Eliminar Próximo Ingreso
const confirmDelete = async (item) => {
  const prodDesc = item.producto?.nombre ? `${item.codigo_producto} - ${item.producto.nombre}` : item.codigo_producto
  const confirmed = await winConfirm(`¿Estás seguro de eliminar el próximo ingreso de ${item.cajas} cajas de "${prodDesc}"?`, 'Confirmar Eliminación')
  if (!confirmed) return

  try {
    const res = await fetch(`/api/proximos-ingresos/${item.id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('Error al eliminar')
    showAlert('Próximo ingreso eliminado correctamente', 'success')
    await loadProximosIngresos()
  } catch (err) {
    showAlert('Error al eliminar el próximo ingreso', 'danger')
  }
}

// ============================================================
// NAVEGACIÓN A LA VISTA DE CARGA DE PRÓXIMAS ENTREGAS
// ============================================================
const goToCargar = (dateStr = null, proveedorId = null) => {
  const query = {}
  if (dateStr) query.fecha = dateStr
  if (proveedorId) query.id_proveedor = proveedorId
  router.push({ path: '/proximas-entregas/cargar', query })
}

// ============================================================
// MODAL DE EDICIÓN
// ============================================================
const showEditModal = ref(false)
const editForm = ref({
  id: null,
  id_proveedor: '',
  fecha: '',
  codigo_producto: '',
  producto_nombre: '',
  cajas: 1,
  estado: 'Pendiente',
  observaciones: ''
})

const openEditModal = (item) => {
  editForm.value = {
    id: item.id,
    id_proveedor: item.id_proveedor,
    fecha: String(item.fecha).slice(0, 10),
    codigo_producto: item.codigo_producto,
    producto_nombre: item.producto?.nombre || item.codigo_producto,
    cajas: parseFloat(item.cajas) || 1,
    estado: item.estado || 'Pendiente',
    observaciones: item.observaciones || ''
  }
  showEditModal.value = true
}

const saveEditIngreso = async () => {
  saving.value = true
  try {
    const res = await fetch(`/api/proximos-ingresos/${editForm.value.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id_proveedor: editForm.value.id_proveedor,
        fecha: editForm.value.fecha,
        cajas: editForm.value.cajas,
        estado: editForm.value.estado,
        observaciones: editForm.value.observaciones
      })
    })

    if (!res.ok) throw new Error('Error al actualizar próximo ingreso')

    showAlert('Próximo ingreso actualizado correctamente', 'success')
    showEditModal.value = false
    await loadProximosIngresos()
  } catch (err) {
    showAlert(err.message || 'Error al actualizar', 'danger')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
/* Controles superiores */
.calendar-controls-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
}

.month-nav-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.icon-btn-nav {
  padding: 0.35rem 0.6rem;
  font-size: 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.current-month-display {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.15rem;
  font-weight: 850;
  color: var(--text-primary);
  min-width: 175px;
  justify-content: center;
}

.filter-provider-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.filter-label {
  font-size: 0.82rem;
  color: var(--text-muted);
  font-weight: 700;
  white-space: nowrap;
}

.form-select-filter {
  padding: 0.35rem 0.6rem;
  font-size: 0.85rem;
  min-width: 220px;
}

/* Grilla del Calendario */
.calendar-card {
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--bevel-dark);
}

.calendar-grid-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--table-header-bg);
  border-bottom: 2px solid var(--bg-tertiary);
}

.calendar-header-day {
  padding: 0.5rem 0.25rem;
  text-align: center;
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border-right: 1px solid var(--bg-tertiary);
}

.calendar-header-day:last-child {
  border-right: none;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--bg-primary);
  gap: 1px;
}

.calendar-day-cell {
  background: var(--bg-secondary);
  min-height: 100px;
  padding: 0.4rem;
  display: flex;
  flex-direction: column;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  cursor: pointer;
  border: 1px solid transparent;
}

.calendar-day-cell:hover {
  background: rgba(55, 65, 81, 0.4);
}

.calendar-day-cell.is-other-month {
  background: rgba(17, 24, 39, 0.7);
  opacity: 0.6;
}

.calendar-day-cell.is-today {
  background: rgba(249, 115, 22, 0.07);
}

.calendar-day-cell.has-selected-date {
  border: 1.5px solid var(--accent-primary) !important;
  background: rgba(249, 115, 22, 0.12) !important;
}

.day-cell-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.35rem;
}

.day-number {
  font-size: 0.85rem;
  font-weight: 800;
  color: var(--text-secondary);
}

.today-number {
  color: var(--accent-primary);
  background: rgba(249, 115, 22, 0.2);
  padding: 0.1rem 0.4rem;
  border-radius: 4px !important;
}

.add-day-btn {
  background: #1e293b;
  border: 1px solid #334155;
  color: #cbd5e1;
  cursor: pointer;
  padding: 1px 6px;
  opacity: 0.85;
  transition: all 0.15s ease;
  font-size: 0.82rem;
  font-weight: 800;
  border-radius: 3px !important;
  line-height: 1;
}

.calendar-day-cell:hover .add-day-btn {
  opacity: 1;
  border-color: var(--accent-primary);
  color: #ffffff;
}

.add-day-btn:hover {
  background: var(--accent-primary) !important;
  color: #ffffff !important;
  border-color: var(--accent-primary) !important;
}

/* Badges / Botones de Proveedores */
.day-cell-content {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  overflow-y: auto;
  max-height: 120px;
}

.provider-badge-btn {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.25rem 0.5rem;
  background: #1e293b;
  border: 1px solid #3b4d66;
  font-size: 0.74rem;
  font-weight: 700;
  color: #f1f5f9;
  cursor: pointer;
  transition: all 0.15s ease;
  border-radius: 3px !important;
  text-align: left;
}

.provider-badge-btn:hover {
  border-color: #60a5fa;
  background: #2e3e56;
}

.provider-badge-btn.is-active {
  background: #2563eb !important;
  color: #ffffff !important;
  border-color: #1d4ed8 !important;
  box-shadow: 0 1px 4px rgba(37, 99, 235, 0.4);
}

.provider-badge-name {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100px;
}

.provider-badge-count {
  font-family: monospace;
  font-weight: 800;
  font-size: 0.72rem;
  padding: 1px 4px;
  background: rgba(0, 0, 0, 0.25);
  border-radius: 3px !important;
  white-space: nowrap;
}

.calendar-loading-overlay {
  padding: 3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  color: var(--text-muted);
}

/* Detalle Inferior: Tabla de Productos */
.table-detail-card {
  border: 1px solid var(--bevel-dark);
}

.table-detail-header {
  padding: 0.85rem 1rem;
}

.table-title-wrap {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.table-section-title {
  font-size: 1.05rem;
  font-weight: 850;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.date-badge-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.15rem 0.55rem;
  background: var(--bg-tertiary);
  color: var(--text-primary);
  font-size: 0.8rem;
  border-radius: 4px !important;
  font-family: monospace;
  margin-left: 0.4rem;
}

.table-metrics-pills {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.metric-pill {
  padding: 0.3rem 0.65rem;
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
  font-size: 0.82rem;
  color: var(--text-secondary);
}

.table-search-row {
  margin-top: 0.25rem;
}

.table-search-box {
  display: flex;
  align-items: center;
  background: var(--bg-window);
  padding: 0.3rem 0.6rem;
  border: 1px solid var(--bevel-dark);
  max-width: 450px;
}

.table-search-box i {
  color: var(--text-muted);
  margin-right: 0.4rem;
  font-size: 1rem;
}

.table-search-box input {
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 0.85rem;
  width: 100%;
}

.clear-search-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
}

/* Badges de Estado */
.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 800;
  border-radius: 4px !important;
  user-select: none;
}

.status-pendiente {
  background: rgba(245, 158, 11, 0.15);
  color: var(--accent-warning);
  border: 1px solid rgba(245, 158, 11, 0.3);
}

.status-recibido {
  background: rgba(34, 197, 94, 0.15);
  color: var(--accent-success);
  border: 1px solid rgba(34, 197, 94, 0.3);
}

.row-received td {
  opacity: 0.65;
}

.provider-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-primary);
}

.row-actions {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0.35rem;
}

.action-icon-btn {
  background: transparent;
  border: 1px solid var(--bevel-dark);
  color: var(--text-muted);
  padding: 0.3rem;
  border-radius: 4px !important;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.action-icon-btn.edit-btn:hover {
  color: var(--accent-info);
  border-color: var(--accent-info);
  background: rgba(56, 189, 248, 0.12);
}

.action-icon-btn.delete-btn:hover {
  color: var(--accent-danger);
  border-color: var(--accent-danger);
  background: rgba(239, 68, 68, 0.12);
}

/* Empty State */
.empty-state-wrap {
  padding: 3rem 1rem;
  text-align: center;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
}

.empty-state-icon {
  font-size: 3rem;
  margin-bottom: 0.75rem;
  color: var(--text-muted);
}

.empty-state-title {
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--text-secondary);
  margin-bottom: 0.35rem;
}

.empty-state-desc {
  font-size: 0.85rem;
  max-width: 500px;
}

/* Modales */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  padding: 1rem;
  overflow-y: auto;
}

.modal-card {
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  width: 100%;
  max-width: 650px;
  max-height: calc(100vh - 2.5rem);
  max-height: calc(100dvh - 2.5rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  margin: auto;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
}

.modal-card.modal-sm {
  max-width: 480px;
}


.modal-header {
  padding: 0.85rem 1.25rem;
  background: var(--card-header-bg);
  border-bottom: 1.5px solid var(--bevel-dark);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.modal-title {
  font-size: 1.1rem;
  font-weight: 850;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.modal-close-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 1.25rem;
  display: flex;
  align-items: center;
  transition: color 0.15s ease;
}

.modal-close-btn:hover {
  color: var(--text-primary);
}

.modal-body {
  padding: 1.25rem;
  overflow-y: auto;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.25rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--bg-tertiary);
}

.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.required-label::after {
  content: ' *';
  color: var(--accent-danger);
}

.form-group {
  margin-bottom: 0.85rem;
}

.form-label {
  display: block;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-secondary);
  margin-bottom: 0.35rem;
}

.form-input {
  width: 100%;
  padding: 0.45rem 0.65rem;
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
  color: var(--text-primary);
  font-size: 0.88rem;
  outline: none;
}

.form-input:focus {
  border-color: var(--accent-primary);
}

/* Product Picker en Modal */
.product-picker-box {
  background: var(--bg-primary);
  border: 1px solid var(--bevel-dark);
  padding: 0.85rem;
  margin-top: 0.5rem;
}

.product-picker-title {
  font-size: 0.85rem;
  font-weight: 850;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0.75rem;
}

.form-row-picker {
  display: flex;
  gap: 0.5rem;
  align-items: flex-end;
}

.product-search-col {
  flex: 1;
  margin-bottom: 0 !important;
}

.boxes-col {
  width: 100px;
  margin-bottom: 0 !important;
}

.btn-col {
  margin-bottom: 0 !important;
}

.add-item-btn {
  height: 33px;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-weight: 700;
}

.product-autocomplete-wrap {
  position: relative;
}

.autocomplete-input-wrap {
  display: flex;
  align-items: center;
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
  padding: 0 0.5rem;
}

.autocomplete-input-wrap i {
  color: var(--text-muted);
  font-size: 0.95rem;
  margin-right: 0.35rem;
}

.autocomplete-input-wrap input {
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 0.85rem;
  width: 100%;
  padding: 0.45rem 0;
  outline: none;
}

.clear-selected-item-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  display: flex;
  align-items: center;
}

.autocomplete-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  max-height: 180px;
  overflow-y: auto;
  z-index: 100;
  box-shadow: 0 4px 12px rgba(0,0,0,0.4);
}

.autocomplete-item {
  padding: 0.4rem 0.65rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  border-bottom: 1px solid var(--bg-tertiary);
  font-size: 0.82rem;
}

.autocomplete-item:hover {
  background: rgba(249, 115, 22, 0.15);
  color: var(--accent-primary);
}

.autocomplete-code {
  font-family: monospace;
  font-weight: 700;
  color: var(--accent-info);
  width: 65px;
}

.autocomplete-name {
  font-weight: 600;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.added-items-list {
  margin-top: 0.85rem;
}

.added-items-header {
  display: flex;
  justify-content: space-between;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-muted);
  margin-bottom: 0.35rem;
}

.added-items-table-wrap {
  border: 1px solid var(--bevel-dark);
  max-height: 140px;
  overflow-y: auto;
}

.added-items-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.added-items-table th {
  background: var(--bg-window);
  padding: 0.3rem 0.5rem;
  text-align: left;
  font-size: 0.75rem;
  color: var(--text-muted);
  border-bottom: 1px solid var(--bevel-dark);
}

.added-items-table td {
  padding: 0.35rem 0.5rem;
  border-bottom: 1px solid var(--bg-tertiary);
}

.remove-item-btn {
  background: none;
  border: none;
  color: var(--accent-danger);
  cursor: pointer;
  font-size: 0.9rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.no-items-hint {
  margin-top: 0.65rem;
  font-size: 0.78rem;
  color: var(--text-muted);
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.edit-product-summary {
  background: var(--bg-window);
  padding: 0.6rem 0.8rem;
  border: 1px solid var(--bevel-dark);
}

/* Responsividad */
@media (max-width: 768px) {
  .calendar-grid-header {
    font-size: 0.7rem;
  }
  .calendar-day-cell {
    min-height: 75px;
    padding: 0.25rem;
  }
  .provider-badge-btn {
    font-size: 0.65rem;
    padding: 0.15rem 0.25rem;
  }
  .provider-badge-name {
    max-width: 50px;
  }
  .form-row-2 {
    grid-template-columns: 1fr;
  }
  .form-row-picker {
    flex-direction: column;
    align-items: stretch;
  }
  .boxes-col {
    width: 100%;
  }
}

</style>
