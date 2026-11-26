<template>
  <div class="page-container animate-fade">
    <!-- Header -->
    <div class="page-header flex-between-center flex-wrap gap-4">
      <div class="header-content">
        <div class="d-flex items-center gap-3">
          <h2 class="page-title m-0 d-flex items-center gap-2">
            <i class="ph ph-sliders text-primary"></i>
            Ajuste Directo Block
          </h2>
          <span class="badge-draft-pill" title="Todas las órdenes se crean en BlockWMS en estado Pendiente / Borrador">
            <i class="ph ph-shield-check"></i> Modo Borrador WMS
          </span>
        </div>
        <p class="page-description mt-1 m-0">
          Genera órdenes de ajuste directo en <strong>BlockWMS</strong> en estado borrador (pendiente) para su posterior revisión y confirmación.
        </p>
      </div>

      <div class="header-actions d-flex gap-2">
        <button class="btn btn-secondary" @click="fetchHistorialReciente" :disabled="loadingHistorial" title="Actualizar historial reciente">
          <i class="ph ph-arrows-clockwise" :class="{ 'spinner': loadingHistorial }"></i>
          Actualizar Historial
        </button>
      </div>
    </div>

    <!-- Banner Informativo -->
    <div class="info-alert-panel">
      <i class="ph ph-info text-info text-xl shrink-0"></i>
      <div class="text-sm text-secondary line-normal">
        <strong class="text-primary">Ajuste en BlockWMS:</strong> 
        Al enviar el formulario, el sistema crea una <em>Orden de Ajuste</em> directamente en el servidor de <strong>BlockWMS</strong> con los productos y motivos indicados. La orden se registra con el estado <strong>Pendiente (Borrador)</strong>, permitiendo auditarla y confirmarla desde Block cuando corresponda.
      </div>
    </div>

    <!-- Mensaje de Alerta / Notificación -->
    <div v-if="alert.show" :class="['alert-box mb-4 flex-between-center', alert.type]">
      <div class="d-flex items-center gap-2">
        <i :class="alert.icon" class="text-lg"></i>
        <span>{{ alert.message }}</span>
      </div>
      <button class="btn-clear-search" @click="alert.show = false">✕</button>
    </div>

    <!-- Panel Principal: Formulario y Grilla de Renglones -->
    <div class="main-split-layout">
      
      <!-- COLUMNA IZQUIERDA: Formulario de Carga del Renglón -->
      <div class="win-panel">
        <div class="win-panel-header">
          <span class="font-extrabold text-sm d-flex items-center gap-2">
            <i class="ph ph-plus-circle text-info"></i> Cargar Ítem a Ajustar
          </span>
          <span class="badge badge-info-subtle">
            Resta / Baja
          </span>
        </div>

        <div class="win-panel-body p-4 d-flex flex-col gap-4">
          
          <!-- 1. Buscador / Selector de Producto -->
          <div>
            <label class="form-label">
              Producto (Código o Nombre) <span class="text-red">*</span>
            </label>
            <div class="pos-relative">
              <input 
                type="text" 
                v-model="busquedaProducto" 
                @input="onSearchInput" 
                @focus="mostrarDropdown = true"
                class="form-control font-mono input-search-padded font-bold w-full" 
                placeholder="Escriba código o nombre..." 
              />
              <span v-if="busquedaProducto" @click="limpiarSeleccionProducto" class="btn-input-clear">
                <i class="ph ph-x-circle"></i>
              </span>

              <!-- Dropdown de Sugerencias -->
              <div v-if="mostrarDropdown && productosFiltrados.length > 0" class="product-dropdown-menu">
                <div 
                  v-for="p in productosFiltrados.slice(0, 15)" 
                  :key="p.codigo" 
                  class="product-dropdown-item" 
                  @click="seleccionarProducto(p)"
                >
                  <span class="font-mono font-bold text-info min-w-65">{{ p.codigo }}</span>
                  <span class="truncate flex-1">{{ p.nombre }}</span>
                  <span class="badge badge-unit text-muted">
                    {{ p.unidad_medida || 'KG' }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Producto Seleccionado Badge -->
            <div v-if="productoSeleccionado" class="selected-product-card animate-fade">
              <div class="flex-between-start">
                <div>
                  <span class="badge font-mono badge-code-selected me-2">
                    {{ productoSeleccionado.codigo }}
                  </span>
                  <strong class="text-primary text-sm">{{ productoSeleccionado.nombre }}</strong>
                </div>
                <button class="btn-clear-search" @click="limpiarSeleccionProducto" title="Cambiar producto">✕</button>
              </div>
              <div class="text-xs text-muted mt-1 d-flex gap-3">
                <span>Unidad: <strong>{{ productoSeleccionado.unidad_medida || 'KG' }}</strong></span>
                <span v-if="productoSeleccionado.categoria">Cat: <strong>{{ productoSeleccionado.categoria }}</strong></span>
              </div>
            </div>
          </div>

          <!-- 2. Motivo de Ajuste (4 motivos solicitados) -->
          <div>
            <label class="form-label">
              Motivo de Ajuste <span class="text-red">*</span>
            </label>
            <div class="motivos-grid">
              <div 
                v-for="m in motivosPrincipales" 
                :key="m.id"
                class="motivo-card"
                :class="{ 'selected': form.idMotivo === m.id }"
                @click="form.idMotivo = m.id"
              >
                <div class="motivo-icon">{{ m.icon }}</div>
                <div class="motivo-content">
                  <div class="motivo-name">{{ m.nombre }}</div>
                  <div class="motivo-sub">Block ID: #{{ m.id }}</div>
                </div>
                <i v-if="form.idMotivo === m.id" class="ph ph-check-circle-fill motivo-check"></i>
              </div>
            </div>

            <!-- Selector desplegable por si necesita otro motivo -->
            <div class="mt-2 text-right">
              <button 
                type="button" 
                class="btn-link-toggle" 
                @click="mostrarOtrosMotivos = !mostrarOtrosMotivos"
              >
                {{ mostrarOtrosMotivos ? '▲ Ocultar otros motivos' : '▼ Ver lista completa de motivos' }}
              </button>
            </div>

            <div v-if="mostrarOtrosMotivos" class="mt-2 animate-fade">
              <select v-model="form.idMotivo" class="form-control select-full text-sm">
                <option v-for="opt in todosLosMotivos" :key="opt.id" :value="opt.id">
                  #{{ opt.id }} - {{ opt.nombre }}
                </option>
              </select>
            </div>
          </div>

          <!-- 3. Cantidad / Peso -->
          <div>
            <label class="form-label">
              Cantidad / Peso (a descontar) <span class="text-red">*</span>
            </label>
            <div class="d-flex gap-2 items-center">
              <input 
                type="number" 
                step="0.001" 
                min="0.001" 
                v-model.number="form.cantidad" 
                ref="cantidadInputRef"
                @keydown.enter="agregarRenglon"
                class="form-control font-mono input-qty-highlight text-warning flex-1 text-right" 
                placeholder="0.000" 
              />
              <span class="badge badge-unit-large">
                {{ productoSeleccionado?.unidad_medida || 'KG' }}
              </span>
            </div>
          </div>

          <!-- 4. Observaciones Opcionales -->
          <div>
            <label class="form-label">
              Observaciones / Detalle (Opcional)
            </label>
            <input 
              type="text" 
              v-model="form.observaciones" 
              class="form-control text-sm w-full" 
              placeholder="Ej: Lote vencido, destino picadas sector A, etc." 
            />
          </div>

          <!-- Botón Agregar a la Orden -->
          <div class="d-flex gap-2 mt-1">
            <button 
              type="button" 
              class="btn btn-primary flex-1 d-flex flex-center gap-2 font-extrabold py-2" 
              @click="agregarRenglon"
              :disabled="!productoSeleccionado || !form.cantidad || form.cantidad <= 0"
            >
              <i class="ph ph-plus"></i> Agregar a la Lista
            </button>
            <button 
              type="button" 
              class="btn btn-secondary" 
              @click="limpiarFormulario" 
              title="Limpiar formulario"
            >
              Limpiar
            </button>
          </div>

        </div>
      </div>

      <!-- COLUMNA DERECHA: Lista de Renglones para Generar la Orden -->
      <div class="win-panel">
        <div class="win-panel-header flex-between-center">
          <span class="font-extrabold text-sm d-flex items-center gap-2">
            <i class="ph ph-receipt text-success"></i> 
            Renglones para la Orden de Ajuste ({{ renglonesAjuste.length }})
          </span>

          <button 
            v-if="renglonesAjuste.length > 0" 
            class="btn-text-danger text-xs" 
            @click="renglonesAjuste = []" 
          >
            <i class="ph ph-trash"></i> Vaciar lista
          </button>
        </div>

        <div class="win-panel-body p-0">
          
          <!-- Si no hay renglones cargados -->
          <div v-if="renglonesAjuste.length === 0" class="p-6 text-center text-muted">
            <i class="ph ph-clipboard-text text-4xl mb-3 text-muted opacity-60 d-block"></i>
            <h4 class="m-0 text-base font-bold text-primary">Sin ítems cargados</h4>
            <p class="mt-1 m-0 text-sm">
              Seleccione un producto en el panel izquierdo y haga clic en <strong>"Agregar a la Lista"</strong> para preparar la orden.
            </p>
          </div>

          <!-- Tabla de Renglones -->
          <div v-else>
            <div class="table-scroll-container">
              <table class="access-table table-full">
                <thead>
                  <tr>
                    <th class="w-50 text-center">#</th>
                    <th class="w-90">Código</th>
                    <th>Producto</th>
                    <th class="w-170">Motivo Block</th>
                    <th class="w-110 text-right">Cantidad</th>
                    <th class="w-50 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, idx) in renglonesAjuste" :key="idx">
                    <td class="text-center font-mono text-muted text-xs">{{ idx + 1 }}</td>
                    <td class="font-mono font-bold text-info">{{ r.codigoProducto }}</td>
                    <td>
                      <div class="font-bold text-primary text-sm">{{ r.nombre }}</div>
                      <div v-if="r.observaciones" class="text-xs text-muted fst-italic">
                        Obs: {{ r.observaciones }}
                      </div>
                    </td>
                    <td>
                      <span class="badge badge-warning-subtle">
                        {{ r.nombreMotivo }}
                      </span>
                    </td>
                    <td class="text-right font-mono font-bold text-danger text-sm">
                      -{{ Number(r.cantidad).toFixed(3) }} <span class="text-xs text-muted">{{ r.unidad || 'KG' }}</span>
                    </td>
                    <td class="text-center">
                      <button class="btn-action-text text-danger" @click="eliminarRenglon(idx)" title="Quitar de la orden">Quitar</button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Footer con Totales y Botón de Envío -->
            <div class="panel-footer-summary flex-between-center flex-wrap gap-4">
              <div>
                <div class="text-xs text-uppercase text-muted font-extrabold">Total a descontar</div>
                <div class="text-xl font-black text-warning font-mono">
                  {{ totalKilosRenglones.toFixed(3) }} kg
                  <span class="text-sm text-muted font-bold">({{ renglonesAjuste.length }} renglones)</span>
                </div>
              </div>

              <button 
                class="btn-send-wms" 
                @click="enviarAjusteABlock" 
                :disabled="enviandoAjuste || renglonesAjuste.length === 0"
              >
                <i class="ph ph-spinner spinner" v-if="enviandoAjuste"></i>
                <i class="ph ph-paper-plane-tilt" v-else></i>
                <span>Generar Orden en Block (Borrador)</span>
              </button>
            </div>
          </div>

        </div>
      </div>

    </div>

    <!-- SECCIÓN INFERIOR: Historial de Últimos Ajustes Directos Generados -->
    <div class="card mt-4">
      <div class="card-header flex-between-center flex-wrap gap-2">
        <span class="card-title text-primary font-extrabold d-flex items-center gap-2">
          <i class="ph ph-clock-counter-clockwise text-info"></i> 
          Últimos Ajustes Directos Generados
        </span>
        <span class="text-muted text-xs">Mostrando últimos {{ historialReciente.length }} registros</span>
      </div>

      <div class="card-body p-0">
        <div v-if="loadingHistorial" class="p-5 text-center text-muted">
          <i class="ph ph-spinner spinner text-2xl"></i>
          <p class="mt-2 m-0">Cargando historial de ajustes...</p>
        </div>

        <div v-else-if="historialReciente.length === 0" class="p-5 text-center text-muted">
          No se encontraron ajustes directos generados recientemente.
        </div>

        <div v-else class="table-responsive">
          <table class="access-table table-full">
            <thead>
              <tr>
                <th class="w-140">Fecha / Hora</th>
                <th class="w-110 text-center">Orden Block</th>
                <th class="w-90">Código</th>
                <th>Producto</th>
                <th>Concepto / Motivo</th>
                <th class="w-110 text-right">Kilos / Cant.</th>
                <th class="w-120">Usuario</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in historialReciente" :key="item.id">
                <td class="font-mono text-xs">{{ formatDateTime(item.fecha) }}</td>
                <td class="text-center">
                  <span v-if="item.referencia_id" class="badge badge-info-subtle font-extrabold font-mono">
                    #{{ item.referencia_id }}
                  </span>
                  <span v-else class="text-muted text-xs">—</span>
                </td>
                <td class="font-mono font-bold text-info">{{ item.codigo_producto }}</td>
                <td>
                  <strong class="text-primary text-sm font-bold">{{ item.Producto?.nombre || 'Producto ' + item.codigo_producto }}</strong>
                </td>
                <td class="text-sm text-secondary">
                  {{ item.concepto }}
                </td>
                <td class="text-right font-mono font-bold text-danger">
                  {{ item.kilos_calculado ? parseFloat(item.kilos_calculado).toFixed(3) : '0.000' }} kg
                </td>
                <td>
                  <span class="badge badge-user text-xs">
                    {{ item.usuario || 'Sistema' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- MODAL DE ÉXITO DE CREACIÓN DE ORDEN -->
    <Teleport to="body">
      <div v-if="modalExito.show" class="win-dialog-overlay animate-fade">
        <div class="win-dialog-box dialog-md">
          <div class="win-dialog-header">
            <span class="win-dialog-title">
              <i class="ph ph-check-circle text-success"></i> Orden de Ajuste Creada en BlockWMS
            </span>
            <button class="win-btn-close" @click="modalExito.show = false">×</button>
          </div>

          <div class="win-dialog-body p-5 text-center">
            <div class="modal-icon-success-circle mx-auto mb-4">
              <i class="ph ph-check text-3xl text-success"></i>
            </div>

            <h3 class="m-0 mb-2 text-lg text-primary font-bold">
              Orden generada exitosamente
            </h3>

            <div class="dialog-info-card text-left my-4">
              <div class="flex-between-center mb-2">
                <span class="text-xs text-uppercase text-muted font-extrabold">Nº Orden Block</span>
                <span class="font-mono font-bold text-lg text-info">
                  #{{ modalExito.idOrdenes }}
                </span>
              </div>
              <div class="flex-between-center mb-2">
                <span class="text-xs text-uppercase text-muted font-extrabold">Estado en Block</span>
                <span class="badge badge-warning-subtle font-extrabold">
                  Pendiente (Borrador)
                </span>
              </div>
              <div class="flex-between-center">
                <span class="text-xs text-uppercase text-muted font-extrabold">Total Renglones</span>
                <span class="font-bold text-primary">{{ modalExito.totalRenglones }} ítem(s)</span>
              </div>
            </div>

            <p class="text-sm text-secondary m-0 line-normal">
              La orden quedó guardada en BlockWMS en estado borrador. Los ítems no se descontarán definitivamente hasta que la orden sea confirmada en Block.
            </p>
          </div>

          <div class="win-dialog-footer modal-footer-bordered d-flex justify-end">
            <button class="btn btn-primary px-5 font-extrabold" @click="modalExito.show = false">
              Aceptar
            </button>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
defineOptions({ name: 'AjusteDirectoBlock' })
import { ref, computed, onMounted } from 'vue'
import { formatDateTime } from '../utils/dateFormat'

// Catálogo de Productos Local
const productos = ref([])
const loadingProductos = ref(false)
const busquedaProducto = ref('')
const mostrarDropdown = ref(false)
const productoSeleccionado = ref(null)

// Motivos requeridos por el usuario
const motivosPrincipales = [
  { id: '55', nombre: 'Decomiso', icon: '🗑️' },
  { id: '49', nombre: 'Baja para picadas', icon: '🧀' },
  { id: '28', nombre: 'Elaboración del Sector', icon: '⚙️' },
  { id: '57', nombre: 'Baja para envasado al vacío', icon: '📦' }
]

const todosLosMotivos = ref([
  ...motivosPrincipales,
  { id: '54', nombre: 'Diferencia Stock' },
  { id: '24', nombre: 'Ajuste de Maquila' },
  { id: '25', nombre: 'Merma-Pérdida' },
  { id: '27', nombre: 'Baja por consumo' },
  { id: '53', nombre: 'Baja Merc p/Produccion Interna' },
  { id: '63', nombre: 'Alta p/Produccion Interna' },
  { id: '58', nombre: 'Faltante de Proveedores' }
])

const mostrarOtrosMotivos = ref(false)

// Formulario de carga
const form = ref({
  idMotivo: '55',
  cantidad: null,
  observaciones: ''
})

const cantidadInputRef = ref(null)

// Renglones listos para enviar a la orden de BlockWMS
const renglonesAjuste = ref([])
const enviandoAjuste = ref(false)

// Historial reciente
const historialReciente = ref([])
const loadingHistorial = ref(false)

// Alertas y Modales
const alert = ref({
  show: false,
  type: 'alert-info',
  icon: 'ph-info',
  message: ''
})

const modalExito = ref({
  show: false,
  idOrdenes: '',
  totalRenglones: 0
})

const showAlert = (message, type = 'alert-info', icon = 'ph-info') => {
  alert.value = { show: true, message, type, icon }
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Filtro de productos reactivo
const productosFiltrados = computed(() => {
  const q = busquedaProducto.value.trim().toLowerCase()
  if (!q) return productos.value
  return productos.value.filter(p => 
    (p.codigo && String(p.codigo).toLowerCase().includes(q)) ||
    (p.nombre && p.nombre.toLowerCase().includes(q))
  )
})

const totalKilosRenglones = computed(() => {
  return renglonesAjuste.value.reduce((acc, r) => acc + (parseFloat(r.cantidad) || 0), 0)
})

// Cargar catálogo de productos
const fetchProductos = async () => {
  loadingProductos.value = true
  try {
    const res = await fetch('/api/productos')
    if (res.ok) {
      const data = await res.json()
      productos.value = Array.isArray(data) ? data : (data.productos || [])
    }
  } catch (err) {
    console.error('Error al cargar productos:', err)
  } finally {
    loadingProductos.value = false
  }
}

// Cargar historial reciente de ajustes directos
const fetchHistorialReciente = async () => {
  loadingHistorial.value = true
  try {
    const res = await fetch('/api/wms/ajustes-recientes')
    if (res.ok) {
      const data = await res.json()
      historialReciente.value = data.data || []
    }
  } catch (err) {
    console.error('Error al cargar historial de ajustes:', err)
  } finally {
    loadingHistorial.value = false
  }
}

// Manejo del buscador
const onSearchInput = () => {
  mostrarDropdown.value = true
  if (productoSeleccionado.value && productoSeleccionado.value.codigo !== busquedaProducto.value) {
    productoSeleccionado.value = null
  }
}

const seleccionarProducto = (prod) => {
  productoSeleccionado.value = prod
  busquedaProducto.value = `${prod.codigo} - ${prod.nombre}`
  mostrarDropdown.value = false
  if (cantidadInputRef.value) {
    cantidadInputRef.value.focus()
  }
}

const limpiarSeleccionProducto = () => {
  productoSeleccionado.value = null
  busquedaProducto.value = ''
  mostrarDropdown.value = false
}

const limpiarFormulario = () => {
  limpiarSeleccionProducto()
  form.value.cantidad = null
  form.value.observaciones = ''
}

// Agregar renglón a la orden
const agregarRenglon = () => {
  if (!productoSeleccionado.value) {
    showAlert('Debe seleccionar un producto del catálogo.', 'alert-danger', 'ph-warning-circle')
    return
  }
  const cant = parseFloat(form.value.cantidad)
  if (!cant || cant <= 0) {
    showAlert('Debe ingresar una cantidad mayor a 0.', 'alert-danger', 'ph-warning-circle')
    return
  }

  const motivoObj = todosLosMotivos.value.find(m => m.id === form.value.idMotivo) || { nombre: `Motivo #${form.value.idMotivo}` }

  renglonesAjuste.value.push({
    codigoProducto: productoSeleccionado.value.codigo,
    nombre: productoSeleccionado.value.nombre,
    unidad: productoSeleccionado.value.unidad_medida || 'KG',
    cantidad: cant,
    idMotivo: form.value.idMotivo,
    nombreMotivo: motivoObj.nombre,
    operador: 'resta',
    observaciones: form.value.observaciones.trim()
  })

  // Limpiar para siguiente carga
  limpiarFormulario()
}

const eliminarRenglon = (index) => {
  renglonesAjuste.value.splice(index, 1)
}

// Enviar Ajuste hacia BlockWMS en Borrador
const enviarAjusteABlock = async () => {
  if (renglonesAjuste.value.length === 0) {
    showAlert('No hay ítems en la lista para ajustar.', 'alert-danger', 'ph-warning-circle')
    return
  }

  enviandoAjuste.value = true
  alert.value.show = false

  try {
    const payload = {
      items: renglonesAjuste.value.map(r => ({
        codigoProducto: r.codigoProducto,
        cantidad: r.cantidad,
        operador: 'resta',
        idMotivo: r.idMotivo,
        observaciones: r.observaciones
      })),
      observaciones: `Ajuste Directo App CDF (${renglonesAjuste.value.length} renglones)`,
      soloBorrador: true
    }

    const res = await fetch('/api/wms/ajuste', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

    const data = await res.json()

    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Error al comunicarse con BlockWMS')
    }

    const idOrdenGenerada = data.idOrdenes || data.result?.idOrdenes || '0'

    // Limpiar lista de renglones
    const totalItems = renglonesAjuste.value.length
    renglonesAjuste.value = []

    // Mostrar modal de éxito
    modalExito.value = {
      show: true,
      idOrdenes: idOrdenGenerada,
      totalRenglones: totalItems
    }

    // Refrescar historial
    fetchHistorialReciente()

  } catch (err) {
    console.error('Error al enviar ajuste a Block:', err)
    showAlert(`Error al enviar a BlockWMS: ${err.message}`, 'alert-danger', 'ph-x-circle')
  } finally {
    enviandoAjuste.value = false
  }
}

onMounted(() => {
  fetchProductos()
  fetchHistorialReciente()
})
</script>

<style scoped>
/* Badge de modo borrador */
.badge-draft-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.35);
  padding: 0.25rem 0.65rem;
  border-radius: 4px;
  font-size: 0.78rem;
  font-weight: 800;
  text-transform: uppercase;
}

/* Banner de información */
.info-alert-panel {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  background: rgba(56, 189, 248, 0.08);
  border: 1.5px solid rgba(56, 189, 248, 0.25);
  border-radius: 4px;
  padding: 0.75rem 1rem;
  margin-bottom: 1.25rem;
}

/* Panel estilo Windows 98 / Modern Dark */
.win-panel {
  background: var(--bg-window);
  border: 1.5px solid var(--bevel-dark);
  box-shadow: 1px 1px 0px rgba(255,255,255,0.05);
}

.win-panel-header {
  background: var(--bg-secondary);
  padding: 0.6rem 0.85rem;
  border-bottom: 1.5px solid var(--bevel-dark);
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--text-primary);
}

.form-label {
  display: block;
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--text-secondary);
  text-transform: uppercase;
  margin-bottom: 0.35rem;
}

/* Dropdown de productos */
.product-dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  max-height: 240px;
  overflow-y: auto;
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  box-shadow: 0 8px 16px rgba(0,0,0,0.5);
  z-index: 50;
  margin-top: 2px;
}

.product-dropdown-item {
  padding: 0.55rem 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--text-primary);
  cursor: pointer;
  border-bottom: 1px solid rgba(255,255,255,0.05);
  transition: background 0.15s;
}

.product-dropdown-item:hover {
  background: var(--bg-tertiary);
  color: #38bdf8;
}

/* Tarjeta de producto seleccionado */
.selected-product-card {
  margin-top: 0.4rem;
  background: var(--bg-secondary);
  border: 1px solid var(--bevel-dark);
  border-radius: 4px;
  padding: 0.6rem 0.75rem;
}

/* Grid de motivos */
.motivos-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.motivo-card {
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  border-radius: 4px;
  padding: 0.6rem 0.65rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  position: relative;
  transition: all 0.15s ease;
}

.motivo-card:hover {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.08);
}

.motivo-card.selected {
  border-color: #fbbf24;
  background: rgba(245, 158, 11, 0.12);
}

.motivo-icon {
  font-size: 1.35rem;
  line-height: 1;
}

.motivo-content {
  flex: 1;
  min-width: 0;
}

.motivo-name {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.25;
}

.motivo-sub {
  font-size: 0.68rem;
  color: var(--text-muted);
  font-family: monospace;
}

.motivo-check {
  color: #fbbf24;
  font-size: 1.1rem;
}

.btn-link-toggle {
  background: none;
  border: none;
  padding: 0;
  font-size: 0.75rem;
  color: #38bdf8;
  cursor: pointer;
  text-decoration: underline;
}

/* Tabla Access / Windows */
.access-table {
  border-collapse: collapse;
}

.access-table th {
  background: var(--bg-secondary);
  color: var(--text-muted);
  font-size: 0.75rem;
  font-weight: 800;
  text-transform: uppercase;
  padding: 0.55rem 0.75rem;
  border-bottom: 1.5px solid var(--bevel-dark);
}

.access-table td {
  padding: 0.55rem 0.75rem;
  border-bottom: 1px solid var(--bevel-dark);
  font-size: 0.84rem;
}

.access-table tr:hover td {
  background: rgba(56, 189, 248, 0.08);
}

/* Botón de Enviar a Block */
.btn-send-wms {
  background: linear-gradient(180deg, #0284c7, #0369a1);
  color: white;
  border: 1.5px solid #38bdf8;
  padding: 0.65rem 1.4rem;
  font-size: 0.95rem;
  font-weight: 900;
  border-radius: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  box-shadow: 0 4px 10px rgba(2, 132, 199, 0.35);
  transition: all 0.15s ease;
}

.btn-send-wms:hover:not(:disabled) {
  background: linear-gradient(180deg, #0369a1, #075985);
  transform: translateY(-1px);
}

.btn-send-wms:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  filter: grayscale(1);
}

.btn-text-danger {
  background: none;
  border: none;
  color: #f87171;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-weight: 700;
}

.btn-text-danger:hover {
  text-decoration: underline;
}

.main-split-layout {
  display: grid;
  grid-template-columns: minmax(320px, 420px) 1fr;
  gap: 1.25rem;
  align-items: start;
}

@media (max-width: 900px) {
  .main-split-layout {
    grid-template-columns: 1fr !important;
  }
}

.badge-info-subtle {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
  font-size: 0.72rem;
  padding: 2px 6px;
}

.badge-warning-subtle {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border: 1px solid rgba(245, 158, 11, 0.3);
  font-size: 0.78rem;
}

.badge-code-selected {
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
  font-weight: 800;
  font-size: 0.82rem;
}

.badge-unit {
  font-size: 0.7rem;
  background: var(--bg-primary);
  border: 1px solid var(--bevel-dark);
}

.badge-unit-large {
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  color: var(--text-primary);
  font-size: 0.9rem;
  padding: 0.5rem 0.75rem;
  font-weight: 700;
}

.badge-user {
  background: var(--bg-tertiary);
  color: var(--text-primary);
  border: 1px solid var(--bevel-dark);
  font-size: 0.76rem;
}

.pos-relative {
  position: relative;
}

.input-search-padded {
  padding-right: 2rem;
}

.btn-input-clear {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  cursor: pointer;
  color: var(--text-muted);
}

.select-full {
  width: 100%;
  font-size: 0.85rem;
  background-color: var(--bg-window);
  color: var(--text-primary);
  border: 1.5px solid var(--bevel-dark);
}

.input-qty-highlight {
  font-size: 1.15rem;
  font-weight: 800;
}

.table-scroll-container {
  max-height: 380px;
  overflow-y: auto;
}

.panel-footer-summary {
  padding: 1rem;
  background: var(--bg-secondary);
  border-top: 1.5px solid var(--bevel-dark);
}

.modal-icon-success-circle {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: rgba(34, 197, 94, 0.15);
  border: 2px solid rgba(34, 197, 94, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-footer-bordered {
  padding: 0.85rem 1rem;
  background: var(--bg-secondary);
  border-top: 1.5px solid var(--bevel-dark);
}

.min-w-65 { min-width: 65px; }
.w-50 { width: 50px; }
.w-90 { width: 90px; }
.w-110 { width: 110px; }
.w-120 { width: 120px; }
.w-140 { width: 140px; }
.w-170 { width: 170px; }
.line-normal { line-height: 1.45; }
</style>
