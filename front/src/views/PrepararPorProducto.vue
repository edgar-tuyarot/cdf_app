<template>
  <div class="page-container animate-fade preparar-prod-page">
    
    <!-- ENCABEZADO VISTA MASTER (Lista de Productos) -->
    <div v-if="!showMobileDetail || !selectedProducto" class="page-header mb-3">
      <div class="header-content">
        <div class="flex-center-y gap-2">
          <h2 class="page-title m-0">Preparar por Producto</h2>
          <span class="badge badge-primary font-mono text-xs">
            {{ totalProductosCount }} productos
          </span>
        </div>
        <p class="page-description m-0 mt-1">
          Preparación consolidada: selecciona un producto para cargar los envíos a todas sus sucursales solicitantes.
        </p>
      </div>

      <div class="header-actions flex-center-gap-2 mt-1">
        <button 
          class="btn btn-outline-info flex-center-gap-1 text-xs py-1"
          @click="irAPrepararPorPedido"
          title="Cambiar al modo de preparación tradicional por pedido"
        >
          <i class="ph ph-shopping-cart"></i> Ver por Pedidos
        </button>
        <button 
          class="btn btn-secondary flex-center-gap-1" 
          @click="fetchPedidos" 
          :disabled="loading"
        >
          <i class="ph ph-spinner spinner" v-if="loading"></i>
          <i class="ph ph-arrows-clockwise" v-else></i>
          {{ loading ? 'Cargando...' : 'Actualizar' }}
        </button>
      </div>
    </div>

    <!-- ENCABEZADO EXCLUSIVO VISTA DETALLE (Unificado y sin duplicaciones) -->
    <div v-else class="detail-header-card card p-2 p-md-3 mb-2">
      <!-- Fila Superior: Volver + Código + Acciones -->
      <div class="flex-between-center gap-2 mb-2">
        <div class="flex-center-y gap-2">
          <button 
            type="button" 
            class="btn btn-secondary btn-sm btn-back-mobile" 
            @click="volverALista"
          >
            ◀ Volver
          </button>
          <span class="badge-prod-code font-mono">{{ selectedProducto.codigo }}</span>
        </div>

        <div class="flex-center-gap-2">
          <button 
            type="button" 
            class="btn btn-secondary btn-sm" 
            @click="abrirBarcodeModal"
            title="Ver código de barras grande para balanza"
          >
            <i class="ph ph-barcode text-info"></i> Códigos
          </button>
          <button 
            type="button" 
            class="btn btn-success btn-sm fw-bold px-3" 
            @click="guardarTodoElProducto"
            :disabled="saving || excedeStockTotal"
            :title="excedeStockTotal ? 'El total asignado excede el stock disponible' : 'Guardar preparación'"
          >
            {{ saving ? 'Guardando...' : '💾 Guardar' }}
          </button>
        </div>
      </div>

      <!-- Título del Producto -->
      <h3 class="prod-detail-title m-0">
        {{ selectedProducto.nombre }}
      </h3>

      <!-- Fila de Chips Informativos -->
      <div class="detail-chips-row mt-2">
        <div class="detail-chip">
          <span class="chip-label">Total Pedido:</span>
          <span class="chip-val text-amber">{{ formatResumenPedido(selectedProducto) }}</span>
        </div>
        <div class="detail-chip" v-if="selectedProducto.stock !== undefined">
          <span class="chip-label">Stock CDF:</span>
          <span class="chip-val text-info">{{ parseFloat(selectedProducto.stock).toFixed(3) }} kg</span>
        </div>
        <div class="detail-chip">
          <span class="chip-label">Asignado:</span>
          <span class="chip-val" :class="excedeStockTotal ? 'text-danger fw-bold' : (totalAsignadoEnTiempoReal > 0 ? 'text-success fw-bold' : 'text-muted')">
            {{ totalAsignadoEnTiempoReal.toFixed(3) }} kg
            <span v-if="excedeStockTotal" class="ms-1">(Excede Stock)</span>
          </span>
        </div>
      </div>
    </div>

    <!-- Alertas / Toast Flotante -->
    <Teleport to="body">
      <div v-if="alert.show" :class="['alert-box toast-floating-alert animate-fade', alert.type]">
        <i :class="alert.type === 'error' ? 'ph ph-warning-circle' : 'ph ph-check-circle'"></i>
        <span>{{ alert.message }}</span>
      </div>
    </Teleport>

    <!-- Contenedor Maestro-Detalle -->
    <div class="master-detail-container">

      <!-- COLUMNA MAESTRA: LISTA DE PRODUCTOS -->
      <div 
        class="card master-column" 
        :class="{ 'hidden-mobile': selectedProducto && showMobileDetail }"
      >
        <div class="card-header p-2 flex-col gap-2">
          <!-- Filtros Rápidos -->
          <div class="flex-between-center w-100 flex-wrap gap-1">
            <span class="card-title m-0 fw-bold text-xs">
              Productos ({{ filteredProductos.length }})
            </span>
            <div class="quick-filter-pills">
              <button 
                class="pill-btn" 
                :class="{ active: filterTab === 'todos' }" 
                @click="filterTab = 'todos'"
              >
                Todos ({{ productosList.length }})
              </button>
              <button 
                class="pill-btn" 
                :class="{ active: filterTab === 'pendientes' }" 
                @click="filterTab = 'pendientes'"
              >
                Pendientes ({{ countPendientes }})
              </button>
              <button 
                class="pill-btn" 
                :class="{ active: filterTab === 'completados' }" 
                @click="filterTab = 'completados'"
              >
                Listos ({{ countCompletados }})
              </button>
            </div>
          </div>

          <!-- Buscador -->
          <div class="preparar-search-box">
            <i class="ph ph-magnifying-glass text-secondary text-sm"></i>
            <input 
              ref="searchInputRef"
              type="text" 
              v-model="searchQuery" 
              placeholder="Buscar o escanear código / nombre..." 
              class="preparar-search-input"
              @keydown.enter="handleSearchEnter"
            />
            <button v-if="searchQuery" @click="searchQuery = ''" class="btn-icon-clear">✕</button>
          </div>
        </div>

        <!-- Lista scrollable -->
        <div class="list-container">
          <div v-if="loading" class="flex-center-col p-5 gap-2 text-secondary">
            <i class="ph ph-spinner spinner spinner-lg"></i>
            <span>Cargando productos...</span>
          </div>

          <div v-else-if="filteredProductos.length === 0" class="p-4 text-center text-muted text-sm">
            <i class="ph ph-package text-2xl mb-1 d-block opacity-40"></i>
            <span>No hay productos con el filtro aplicado.</span>
          </div>

          <div v-else class="flex-col gap-1 p-2">
            <div 
              v-for="prod in filteredProductos" 
              :key="prod.codigo"
              class="prod-item-card"
              :class="{ 
                'selected': selectedProducto?.codigo === prod.codigo,
                'status-completed': prod.estado === 'Completado',
                'status-partial': prod.estado === 'Parcial'
              }"
              @click="seleccionarProducto(prod)"
            >
              <div class="flex-between-center">
                <div class="flex-center-y gap-1">
                  <span class="badge-code font-mono">{{ prod.codigo }}</span>
                  <span class="badge-suc-count">
                    {{ prod.sucursales.length }} suc
                  </span>
                </div>
                <span class="badge badge-sm-rect" :class="getEstadoBadgeClass(prod.estado)">
                  {{ prod.estado }}
                </span>
              </div>

              <div class="prod-card-title mt-1" :title="prod.nombre">
                {{ prod.nombre }}
              </div>

              <div class="flex-between-center text-xs mt-1 pt-1 border-t-dotted">
                <span class="text-secondary">
                  Ped: <strong class="text-primary-color">{{ formatResumenPedido(prod) }}</strong>
                </span>
                <span :class="prod.progreso === 100 ? 'text-success fw-bold' : 'text-primary-color'">
                  {{ prod.completadas }}/{{ prod.sucursales.length }} listas
                </span>
              </div>

              <div class="progress-track-sm mt-1">
                <div 
                  class="progress-fill-sm"
                  :style="{ width: prod.progreso + '%' }" 
                  :class="prod.progreso === 100 ? 'bg-success' : 'bg-primary'"
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- COLUMNA DETALLE: SUCURSALES -->
      <div 
        class="detail-column"
        :class="{ 'hidden-mobile': !selectedProducto || !showMobileDetail }"
      >
        <div v-if="selectedProducto" class="flex-col w-100 detail-content-wrapper">
          
          <!-- Lista Compacta de Sucursales -->
          <div class="sucursales-list-container">
            <div 
              v-for="(suc, index) in selectedProducto.sucursales" 
              :key="suc.id_pedido"
              class="sucursal-card"
              :class="{
                'card-ready': suc.input_kilos > 0 && !isSucursalExcedida(suc, index),
                'card-ss': suc.input_sin_stock,
                'card-ne': suc.input_no_envia,
                'card-stock-exceeded': isSucursalExcedida(suc, index)
              }"
            >
              <!-- Fila 1: Datos de la sucursal y pedido -->
              <div class="sucursal-card-header">
                <div class="sucursal-name-box">
                  <span class="sucursal-num">{{ index + 1 }}</span>
                  <span class="sucursal-name">{{ suc.sucursal }}</span>
                  <span class="sucursal-order-tag">{{ suc.codigo_pedido }}</span>
                  <span v-if="isSucursalExcedida(suc, index)" class="badge-stock-exceeded">Excede stock</span>
                </div>
                <div class="sucursal-demand-badge">
                  <span class="demand-label">Pedido:</span>
                  <span class="demand-val">{{ formatPedidoSucursal(suc) }}</span>
                </div>
              </div>

              <!-- Fila 2: Inputs y acciones compactas en UNA fila horizontal -->
              <div class="sucursal-card-controls">
                
                <!-- Input de Kilos con sufijo kg -->
                <div class="kg-input-box" :class="{ 'disabled-box': suc.input_sin_stock || suc.input_no_envia, 'input-exceeded-box': isSucursalExcedida(suc, index) }">
                  <input 
                    type="number" 
                    step="0.001" 
                    min="0"
                    v-model.number="suc.input_kilos"
                    :disabled="suc.input_sin_stock || suc.input_no_envia"
                    class="kg-input"
                    :placeholder="suc.input_sin_stock ? 'S/S' : (suc.input_no_envia ? 'N/E' : '0.000')"
                    @focus="$event.target.select()"
                    @input="onKilosInput(suc)"
                  />
                  <span class="kg-suffix">kg</span>
                </div>

                <!-- Botón Copiar Rápido -->
                <button 
                  type="button" 
                  class="chip-btn chip-copy"
                  @click="autocompletarKilosSucursal(suc)"
                  :disabled="suc.input_sin_stock || suc.input_no_envia"
                  title="Copiar cantidad pedida al campo de envío"
                >
                  <span>Copiar</span>
                </button>

                <!-- Toggle S/S -->
                <button 
                  type="button" 
                  class="chip-btn chip-ss"
                  :class="{ active: suc.input_sin_stock }"
                  @click="toggleSinStock(suc)"
                  title="Marcar como Sin Stock"
                >
                  <span>S/S</span>
                </button>

                <!-- Toggle N/E -->
                <button 
                  type="button" 
                  class="chip-btn chip-ne"
                  :class="{ active: suc.input_no_envia }"
                  @click="toggleNoEnvia(suc)"
                  title="Marcar como No Envía"
                >
                  <span>N/E</span>
                </button>

                <!-- Botón Limpiar Fila -->
                <button 
                  type="button" 
                  class="chip-btn chip-clear"
                  @click="limpiarFilaSucursal(suc)"
                  title="Limpiar carga"
                >
                  ✕
                </button>

              </div>
            </div>
          </div>

          <!-- BARRA DE ACCIÓN INFERIOR STICKY -->
          <div class="bottom-action-bar">
            <div class="bottom-action-content">
              <button 
                type="button" 
                class="nav-arrow-btn"
                @click="navegarProducto(-1)"
                :disabled="isPrimerProducto"
                title="Producto anterior"
              >
                ◀ Ant
              </button>

              <button 
                type="button" 
                class="btn-save-main"
                @click="guardarTodoElProducto"
                :disabled="saving || excedeStockTotal"
                :title="excedeStockTotal ? 'El total asignado excede el stock disponible' : 'Guardar todo el producto'"
              >
                <i class="ph ph-spinner spinner" v-if="saving"></i>
                <span v-else>💾 Guardar Todo ({{ selectedProducto.sucursales.length }} suc)</span>
              </button>

              <button 
                type="button" 
                class="nav-arrow-btn"
                @click="navegarProducto(1)"
                :disabled="isUltimoProducto"
                title="Producto siguiente"
              >
                Sig ▶
              </button>
            </div>
          </div>

        </div>

        <!-- Placeholder cuando no hay selección -->
        <div v-else class="empty-selection-placeholder">
          <i class="ph ph-package text-4xl mb-2 opacity-30 text-primary-color"></i>
          <h3 class="m-0 mb-1 text-primary-color fw-bold">Selecciona un Producto</h3>
          <p class="m-0 text-sm max-w-xs text-muted lh-base">
            Elige un producto de la lista izquierda para cargar las cantidades a enviar a cada sucursal.
          </p>
        </div>
      </div>

    </div>

    <!-- MODAL DE CÓDIGOS DE BARRA -->
    <Teleport to="body">
      <div v-if="showBarcodeModal && selectedProducto" class="win-dialog-overlay flex-center-all z-modal-top" @mousedown.self="showBarcodeModal = false">
        <div class="win-dialog modal-barcode-dialog">
          
          <div class="win-dialog-header titlebar-navy-blue">
            <span class="fw-extrabold text-base flex-center-gap-2">
              <i class="ph ph-barcode text-xl"></i>
              Código de Barras — {{ selectedProducto.codigo }}
            </span>
            <button @click="showBarcodeModal = false" class="win-dialog-close">✕</button>
          </div>

          <div class="p-4 text-center">
            <div class="barcode-label-text">
              PRODUCTO: <strong class="text-primary-color">{{ selectedProducto.nombre }}</strong>
            </div>

            <div class="barcode-svg-container my-3">
              <div v-html="generateBarcodeSVG(selectedProducto.codigo, { scale: 2.4, height: 85, fontSize: 18, maxWidth: '380px' })"></div>
            </div>

            <div class="text-xs text-secondary mt-2">
              Total pedido: <strong>{{ formatResumenPedido(selectedProducto) }}</strong> en {{ selectedProducto.sucursales.length }} sucursales.
            </div>
          </div>

          <div class="win-dialog-footer flex-center-x">
            <button class="win-dialog-btn win-dialog-btn-ok fw-bold px-4 py-1" @click="showBarcodeModal = false">
              Cerrar
            </button>
          </div>

        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { generateBarcodeSVG } from '../utils/barcode'

const router = useRouter()
const authStore = useAuthStore()

const pedidos = ref([])
const loading = ref(false)
const saving = ref(false)
const searchQuery = ref('')
const filterTab = ref('pendientes')
const selectedProducto = ref(null)
const showMobileDetail = ref(false)
const showBarcodeModal = ref(false)
const searchInputRef = ref(null)

const alert = ref({
  show: false,
  message: '',
  type: 'success'
})

const showAlert = (message, type = 'success') => {
  alert.value = { show: true, message, type }
  setTimeout(() => {
    alert.value.show = false
  }, 3500)
}

const getCurrentUserName = () => {
  if (authStore.user) {
    if (authStore.user.nombre) return authStore.user.nombre
    if (authStore.user.usuario) return authStore.user.usuario
    if (authStore.user.nombre_completo) return authStore.user.nombre_completo
  }
  const userString = localStorage.getItem('user') || sessionStorage.getItem('user')
  if (userString) {
    try {
      const u = JSON.parse(userString)
      if (u && (u.nombre || u.usuario)) return u.nombre || u.usuario
    } catch (e) {
      if (typeof userString === 'string' && userString.trim()) return userString
    }
  }
  return 'Operario'
}

const fetchPedidos = async () => {
  loading.value = true
  try {
    const res = await fetch('/api/pedidos?estado=pendientes')
    if (res.ok) {
      const data = await res.json()
      pedidos.value = Array.isArray(data) ? data : []

      if (selectedProducto.value) {
        const cod = selectedProducto.value.codigo
        const updated = productosList.value.find(p => p.codigo === cod)
        if (updated) {
          const prevInputs = new Map(selectedProducto.value.sucursales.map(s => [s.id_pedido, {
            kilos: s.input_kilos,
            sin_stock: s.input_sin_stock,
            no_envia: s.input_no_envia
          }]))

          updated.sucursales.forEach(s => {
            if (prevInputs.has(s.id_pedido)) {
              const prev = prevInputs.get(s.id_pedido)
              s.input_kilos = prev.kilos
              s.input_sin_stock = prev.sin_stock
              s.input_no_envia = prev.no_envia
            }
          })
          selectedProducto.value = updated
        } else {
          selectedProducto.value = null
          showMobileDetail.value = false
        }
      }
    } else {
      showAlert('No se pudieron cargar los pedidos pendientes.', 'error')
    }
  } catch (error) {
    console.error('Error al obtener pedidos:', error)
    showAlert('Error de conexión al cargar pedidos.', 'error')
  } finally {
    loading.value = false
  }
}

const productosList = computed(() => {
  const map = new Map()

  pedidos.value.forEach(pedido => {
    if (!pedido.items || !Array.isArray(pedido.items)) return

    pedido.items.forEach(item => {
      const cod = String(item.codigo_producto || item.Producto?.codigo || '').trim()
      if (!cod) return

      const arm = pedido.ArmadoItems ? pedido.ArmadoItems.find(a => a.codigo_producto === cod) : null

      const pzas = parseInt(item.pieza || 0, 10)
      const frac = parseFloat(item.fraccion || 0)
      const peso = parseFloat(item.peso || 0)
      const pesoPieza = parseFloat(item.Producto?.peso_pieza || 0)
      const pesoFrac = parseFloat(item.Producto?.peso_fraccion || 0)

      const armPeso = arm ? parseFloat(arm.peso || 0) : parseFloat(item.peso_enviado || 0)
      const armFrac = arm ? parseFloat(arm.fraccion || 0) : parseFloat(item.fraccion_enviada || 0)
      const armPzas = arm ? parseInt(arm.piezas || 0, 10) : parseInt(item.cantidad_enviada || 0, 10)
      const isSinStock = arm ? !!arm.sin_stock : !!item.sin_stock
      const isNoEnvia = arm ? !!arm.no_envia : !!item.no_envia

      const valorTotalCargado = (armPeso + armFrac) > 0 ? (armPeso + armFrac) : (armPzas > 0 && pesoPieza > 0 ? armPzas * pesoPieza : 0)
      const isCompletado = valorTotalCargado > 0 || isSinStock || isNoEnvia

      const sucursalData = {
        id_pedido: pedido.id,
        codigo_pedido: pedido.codigo,
        sucursal: pedido.sucursal || 'Sin Sucursal',
        fecha_pedido: pedido.fecha,
        pieza: pzas,
        fraccion: frac,
        peso: peso,
        peso_pieza: pesoPieza,
        peso_fraccion: pesoFrac,
        armado_peso: armPeso,
        armado_fraccion: armFrac,
        armado_piezas: armPzas,
        sin_stock: isSinStock,
        no_envia: isNoEnvia,
        is_completado: isCompletado,
        input_kilos: valorTotalCargado > 0 ? valorTotalCargado : '',
        input_sin_stock: isSinStock,
        input_no_envia: isNoEnvia
      }

      if (!map.has(cod)) {
        map.set(cod, {
          codigo: cod,
          nombre: item.Producto?.nombre || cod,
          peso_pieza: pesoPieza,
          peso_fraccion: pesoFrac,
          stock: item.Producto?.stock !== undefined ? item.Producto.stock : undefined,
          tipo_calculo_piezas: item.Producto?.tipo_calculo_piezas || 'normal',
          total_piezas_pedidas: 0,
          total_fracciones_pedidas: 0,
          total_peso_pedido: 0,
          sucursales: []
        })
      }

      const prod = map.get(cod)
      prod.total_piezas_pedidas += pzas
      prod.total_fracciones_pedidas += frac
      prod.total_peso_pedido += peso
      prod.sucursales.push(sucursalData)
    })
  })

  const list = Array.from(map.values()).map(prod => {
    const totalSuc = prod.sucursales.length
    const completadas = prod.sucursales.filter(s => s.is_completado).length
    const progreso = totalSuc > 0 ? Math.round((completadas / totalSuc) * 100) : 0

    let estado = 'Pendiente'
    if (completadas === totalSuc && totalSuc > 0) {
      estado = 'Completado'
    } else if (completadas > 0) {
      estado = 'Parcial'
    }

    return {
      ...prod,
      completadas,
      progreso,
      estado
    }
  })

  return list.sort((a, b) => {
    if (a.estado === 'Completado' && b.estado !== 'Completado') return 1
    if (a.estado !== 'Completado' && b.estado === 'Completado') return -1
    return a.codigo.localeCompare(b.codigo, undefined, { numeric: true })
  })
})

const totalProductosCount = computed(() => productosList.value.length)
const countPendientes = computed(() => productosList.value.filter(p => p.estado !== 'Completado').length)
const countCompletados = computed(() => productosList.value.filter(p => p.estado === 'Completado').length)

const filteredProductos = computed(() => {
  let list = productosList.value
  if (filterTab.value === 'pendientes') {
    list = list.filter(p => p.estado !== 'Completado')
  } else if (filterTab.value === 'completados') {
    list = list.filter(p => p.estado === 'Completado')
  }

  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(p => 
      p.codigo.toLowerCase().includes(q) || 
      p.nombre.toLowerCase().includes(q) ||
      p.sucursales.some(s => s.sucursal.toLowerCase().includes(q) || s.codigo_pedido.toLowerCase().includes(q))
    )
  }

  return list
})

const totalAsignadoEnTiempoReal = computed(() => {
  if (!selectedProducto.value) return 0
  return selectedProducto.value.sucursales.reduce((acc, s) => {
    if (s.input_sin_stock || s.input_no_envia) return acc
    const val = parseFloat(s.input_kilos) || 0
    return acc + val
  }, 0)
})

const stockDisponibleProducto = computed(() => {
  if (!selectedProducto.value || selectedProducto.value.stock === undefined || selectedProducto.value.stock === null) {
    return null
  }
  return Math.max(0, parseFloat(selectedProducto.value.stock) || 0)
})

const excedeStockTotal = computed(() => {
  if (stockDisponibleProducto.value === null) return false
  return totalAsignadoEnTiempoReal.value > (stockDisponibleProducto.value + 0.0005)
})

const isSucursalExcedida = (suc, index) => {
  if (!excedeStockTotal.value || !selectedProducto.value) return false
  if (suc.input_sin_stock || suc.input_no_envia) return false
  const valActual = parseFloat(suc.input_kilos) || 0
  if (valActual <= 0) return false

  let acumulado = 0
  const list = selectedProducto.value.sucursales
  for (let i = 0; i <= index && i < list.length; i++) {
    const item = list[i]
    if (!item.input_sin_stock && !item.input_no_envia) {
      acumulado += parseFloat(item.input_kilos) || 0
    }
  }
  return acumulado > (stockDisponibleProducto.value + 0.0005)
}

const onKilosInput = (suc) => {
  if (!suc) return
  if (parseFloat(suc.input_kilos) < 0) {
    suc.input_kilos = 0
  }
  if (excedeStockTotal.value) {
    showAlert(
      `Se excede el stock disponible (${stockDisponibleProducto.value.toFixed(3)} kg). Asignado entre sucursales: ${totalAsignadoEnTiempoReal.value.toFixed(3)} kg.`,
      'error'
    )
  }
}

const currentIndex = computed(() => {
  if (!selectedProducto.value) return -1
  return filteredProductos.value.findIndex(p => p.codigo === selectedProducto.value.codigo)
})

const isPrimerProducto = computed(() => currentIndex.value <= 0)
const isUltimoProducto = computed(() => currentIndex.value >= filteredProductos.value.length - 1 || currentIndex.value === -1)

const navegarProducto = (offset) => {
  const nextIdx = currentIndex.value + offset
  if (nextIdx >= 0 && nextIdx < filteredProductos.value.length) {
    seleccionarProducto(filteredProductos.value[nextIdx])
  }
}

const seleccionarProducto = (prod) => {
  selectedProducto.value = prod
  showMobileDetail.value = true
}

const volverALista = () => {
  showMobileDetail.value = false
}

const irAPrepararPorPedido = () => {
  router.push('/preparar')
}

const handleSearchEnter = () => {
  if (filteredProductos.value.length > 0) {
    seleccionarProducto(filteredProductos.value[0])
    searchQuery.value = ''
  }
}

const formatResumenPedido = (prod) => {
  const partes = []
  if (prod.total_piezas_pedidas > 0) partes.push(`${prod.total_piezas_pedidas} Pzas`)
  if (prod.total_fracciones_pedidas > 0) partes.push(`${Math.round(prod.total_fracciones_pedidas)} Fracc`)
  if (partes.length === 0 && prod.total_peso_pedido > 0) partes.push(`${prod.total_peso_pedido.toFixed(3)} kg`)
  return partes.length > 0 ? partes.join(' + ') : '-'
}

const formatPedidoSucursal = (suc) => {
  const partes = []
  if (suc.pieza > 0) partes.push(`${suc.pieza} P`)
  if (suc.fraccion > 0) partes.push(`${Math.round(suc.fraccion)} F`)
  if (partes.length === 0 && suc.peso > 0) partes.push(`${parseFloat(suc.peso).toFixed(3)} kg`)
  return partes.length > 0 ? partes.join(' y ') : '-'
}

const getEstadoBadgeClass = (estado) => {
  if (estado === 'Completado') return 'badge-success'
  if (estado === 'Parcial') return 'badge-primary'
  return 'badge-warning'
}

const toggleSinStock = (suc) => {
  suc.input_sin_stock = !suc.input_sin_stock
  if (suc.input_sin_stock) {
    suc.input_no_envia = false
    suc.input_kilos = ''
  }
}

const toggleNoEnvia = (suc) => {
  suc.input_no_envia = !suc.input_no_envia
  if (suc.input_no_envia) {
    suc.input_sin_stock = false
    suc.input_kilos = ''
  }
}

const autocompletarKilosSucursal = (suc) => {
  if (suc.input_sin_stock || suc.input_no_envia) return

  let estimado = 0
  if (suc.peso > 0) {
    estimado = parseFloat(suc.peso)
  } else if (suc.fraccion > 0 && suc.peso_fraccion > 0) {
    estimado = parseFloat(suc.fraccion) * parseFloat(suc.peso_fraccion)
  } else if (suc.pieza > 0 && suc.peso_pieza > 0) {
    estimado = parseInt(suc.pieza, 10) * parseFloat(suc.peso_pieza)
  } else if (suc.fraccion > 0) {
    estimado = parseFloat(suc.fraccion)
  }

  if (estimado > 0) {
    suc.input_kilos = parseFloat(estimado.toFixed(3))
    onKilosInput(suc)
  } else {
    showAlert('No hay peso de referencia para este producto.', 'info')
  }
}

const limpiarFilaSucursal = (suc) => {
  suc.input_kilos = ''
  suc.input_sin_stock = false
  suc.input_no_envia = false
}

const guardarTodoElProducto = async () => {
  if (!selectedProducto.value) return

  if (excedeStockTotal.value) {
    showAlert(
      `No se puede guardar: el total asignado (${totalAsignadoEnTiempoReal.value.toFixed(3)} kg) excede el stock disponible (${stockDisponibleProducto.value.toFixed(3)} kg).`,
      'error'
    )
    return
  }

  const prod = selectedProducto.value
  const itemsToSave = prod.sucursales.map(s => {
    const isSpecial = s.input_sin_stock || s.input_no_envia
    const kilosVal = isSpecial ? 0 : (parseFloat(s.input_kilos) || 0)
    const esFraccionado = parseFloat(s.fraccion || 0) > 0

    return {
      id_pedido: s.id_pedido,
      piezas: 0,
      peso: esFraccionado ? 0 : kilosVal,
      fraccion: esFraccionado ? kilosVal : 0,
      kilos: kilosVal,
      sin_stock: !!s.input_sin_stock,
      no_envia: !!s.input_no_envia
    }
  })

  saving.value = true
  try {
    const payload = {
      codigo_producto: prod.codigo,
      usuario: getCurrentUserName(),
      items: itemsToSave
    }

    const res = await fetch('/api/pedidos/armado-batch-producto', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

    if (res.ok) {
      showAlert(`Guardado exitoso para ${prod.codigo}.`)
      
      prod.sucursales.forEach(s => {
        const isSpecial = s.input_sin_stock || s.input_no_envia
        const val = isSpecial ? 0 : (parseFloat(s.input_kilos) || 0)
        s.is_completado = val > 0 || isSpecial
      })
      
      const totalSuc = prod.sucursales.length
      const completadas = prod.sucursales.filter(s => s.is_completado).length
      prod.completadas = completadas
      prod.progreso = totalSuc > 0 ? Math.round((completadas / totalSuc) * 100) : 0
      prod.estado = completadas === totalSuc ? 'Completado' : (completadas > 0 ? 'Parcial' : 'Pendiente')

      if (prod.estado === 'Completado' && !isUltimoProducto.value) {
        setTimeout(() => {
          navegarProducto(1)
        }, 500)
      }
    } else {
      const errData = await res.json()
      showAlert(errData.error || 'Error al guardar.', 'error')
    }
  } catch (err) {
    console.error('Error al guardar por lote:', err)
    showAlert('Error de red al guardar.', 'error')
  } finally {
    saving.value = false
  }
}

const abrirBarcodeModal = () => {
  showBarcodeModal.value = true
}

onMounted(() => {
  fetchPedidos()
  nextTick(() => {
    if (searchInputRef.value) {
      searchInputRef.value.focus()
    }
  })
})
</script>

<style scoped>
/* ============================================================
   ESTILOS POLISH MOBILE-FIRST: PREPARAR POR PRODUCTO
   ============================================================ */

.preparar-prod-page {
  padding-bottom: 5.5rem; /* Espacio para barra flotante inferior */
}

/* ENCABEZADO DETALLE UNIFICADO */
.detail-header-card {
  background: var(--bg-secondary);
  border: 1px solid var(--bevel-dark);
  border-radius: 8px;
}

.btn-back-mobile {
  font-weight: 700;
  padding: 0.35rem 0.65rem;
}

.badge-prod-code {
  background: var(--bg-primary);
  border: 1px solid var(--bevel-dark);
  color: var(--text-primary);
  font-weight: 800;
  font-size: 0.95rem;
  padding: 0.2rem 0.5rem;
  border-radius: 5px;
}

.prod-detail-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--text-primary);
  line-height: 1.25;
}

.detail-chips-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.detail-chip {
  background: var(--bg-primary);
  border: 1px solid var(--bevel-dark);
  border-radius: 5px;
  padding: 0.2rem 0.5rem;
  font-size: 0.75rem;
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.chip-label {
  color: var(--text-muted);
  font-weight: 600;
}

.chip-val {
  font-weight: 700;
}

.text-amber {
  color: #f59e0b;
}

/* Píldoras de Filtro Rápido */
.quick-filter-pills {
  display: flex;
  gap: 0.25rem;
  background: var(--bg-tertiary);
  padding: 0.15rem;
  border-radius: 6px;
  border: 1px solid var(--bevel-dark);
}

.pill-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 0.72rem;
  font-weight: 600;
  padding: 0.2rem 0.45rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pill-btn.active {
  background: var(--accent-primary);
  color: #fff;
}

/* Buscador */
.preparar-search-box {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
  border-radius: 6px;
  padding: 0.35rem 0.5rem;
  width: 100%;
}

.preparar-search-input {
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-primary);
  font-size: 0.82rem;
  width: 100%;
}

.btn-icon-clear {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 0.8rem;
  cursor: pointer;
}

/* Layout Maestro-Detalle */
.master-detail-container {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
}

@media (min-width: 900px) {
  .master-detail-container {
    grid-template-columns: 360px 1fr;
    height: calc(100vh - 160px);
  }
}

.master-column {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  height: 100%;
  background: var(--bg-secondary);
}

.list-container {
  overflow-y: auto;
  flex: 1;
}

.detail-column {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  height: 100%;
}

/* Tarjeta de Producto en Lista Maestra */
.prod-item-card {
  background: var(--bg-primary);
  border: 1px solid var(--bevel-dark);
  border-radius: 6px;
  padding: 0.55rem 0.7rem;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}

.prod-item-card:hover {
  border-color: var(--bevel-darker);
  background: var(--bg-tertiary);
}

.prod-item-card.selected {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 1px var(--accent-primary);
  background: var(--accent-primary-light);
}

.prod-item-card.status-completed {
  border-left: 3.5px solid var(--accent-success);
}

.prod-item-card.status-partial {
  border-left: 3.5px solid var(--accent-primary);
}

.badge-code {
  background: var(--bg-tertiary);
  color: var(--text-primary);
  font-weight: 700;
  font-size: 0.75rem;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  border: 1px solid var(--bevel-dark);
}

.badge-suc-count {
  font-size: 0.72rem;
  color: var(--text-muted);
  font-weight: 600;
}

.prod-card-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.border-t-dotted {
  border-top: 1px dotted var(--bevel-dark);
}

.progress-track-sm {
  width: 100%;
  height: 3.5px;
  background: var(--bevel-dark);
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill-sm {
  height: 100%;
  transition: width 0.3s ease;
}

/* SUCURSALES: TARJETA COMPACTA */
.sucursales-list-container {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sucursal-card {
  background: var(--bg-secondary);
  border: 1px solid var(--bevel-dark);
  border-radius: 7px;
  padding: 0.5rem 0.65rem;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.sucursal-card.card-ready {
  border-color: rgba(22, 163, 74, 0.45);
  background: rgba(22, 163, 74, 0.05);
}

.sucursal-card.card-ss {
  border-color: rgba(220, 38, 38, 0.45);
  background: rgba(220, 38, 38, 0.05);
}

.sucursal-card.card-ne {
  border-color: rgba(100, 116, 139, 0.45);
  background: rgba(100, 116, 139, 0.05);
}

.sucursal-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
}

.sucursal-name-box {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.sucursal-num {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  font-size: 0.7rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.sucursal-name {
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--text-primary);
}

.sucursal-order-tag {
  font-size: 0.68rem;
  color: var(--text-muted);
  font-family: monospace;
}

.sucursal-demand-badge {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  background: var(--bg-primary);
  padding: 0.15rem 0.45rem;
  border-radius: 4px;
  border: 1px solid var(--bevel-dark);
}

.demand-label {
  font-size: 0.68rem;
  color: var(--text-muted);
  text-transform: uppercase;
  font-weight: 700;
}

.demand-val {
  font-size: 0.85rem;
  font-weight: 800;
  color: #f59e0b;
}

/* FILA DE CONTROLES HORIZONTAL Y COMPACTA */
.sucursal-card-controls {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.kg-input-box {
  display: flex;
  align-items: center;
  background: var(--bg-window);
  border: 1.5px solid var(--bevel-dark);
  border-radius: 6px;
  height: 38px;
  padding: 0 0.45rem;
  flex: 1;
  min-width: 90px;
  max-width: 140px;
}

.kg-input-box:focus-within {
  border-color: var(--accent-primary);
}

.kg-input-box.disabled-box {
  opacity: 0.5;
  background: var(--bg-tertiary);
}

.kg-input {
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 1.05rem;
  font-weight: 800;
  text-align: right;
  width: 100%;
  outline: none;
}

.kg-suffix {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-muted);
  margin-left: 0.2rem;
  user-select: none;
}

/* CHIPS / BOTONES DE ACCIÓN COMPACTOS */
.chip-btn {
  height: 38px;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  border: 1px solid var(--bevel-dark);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  user-select: none;
}

.chip-copy {
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  padding: 0 0.6rem;
}

.chip-copy:hover:not(:disabled) {
  background: var(--bevel-darker);
  color: #fff;
}

.chip-ss {
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  width: 40px;
}

.chip-ss.active {
  background: var(--accent-danger) !important;
  color: #fff !important;
  border-color: var(--accent-danger) !important;
}

.chip-ne {
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  width: 40px;
}

.chip-ne.active {
  background: #64748b !important;
  color: #fff !important;
  border-color: #64748b !important;
}

.chip-clear {
  background: transparent;
  color: var(--text-muted);
  width: 32px;
  font-size: 0.85rem;
}

.chip-clear:hover {
  background: var(--bg-tertiary);
  color: var(--accent-danger);
}

/* BARRA INFERIOR STICKY */
.bottom-action-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--bg-secondary);
  border-top: 1px solid var(--bevel-darker);
  box-shadow: 0 -3px 10px rgba(0, 0, 0, 0.45);
  padding: 0.55rem 0.85rem;
  z-index: 100;
}

.bottom-action-content {
  max-width: 1100px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.nav-arrow-btn {
  height: 42px;
  padding: 0 0.8rem;
  background: var(--bg-tertiary);
  color: var(--text-primary);
  border: 1px solid var(--bevel-dark);
  border-radius: 7px;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}

.nav-arrow-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.btn-save-main {
  flex: 1;
  height: 42px;
  background: #16a34a;
  color: #ffffff;
  border: none;
  border-radius: 7px;
  font-weight: 800;
  font-size: 0.92rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  box-shadow: 0 2px 6px rgba(22, 163, 74, 0.35);
  transition: background-color 0.15s ease;
}

.btn-save-main:hover:not(:disabled) {
  background: #15803d;
}

.btn-save-main:disabled {
  opacity: 0.7;
  cursor: wait;
}

/* Responsive */
@media (max-width: 899px) {
  .hidden-mobile {
    display: none !important;
  }
}

.empty-selection-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 3rem 1.5rem;
  background: var(--bg-secondary);
  border: 1px dashed var(--bevel-dark);
  border-radius: 8px;
  height: 100%;
  min-height: 250px;
}

.sucursal-card.card-stock-exceeded {
  border: 2px solid #ef4444 !important;
  background: rgba(239, 68, 68, 0.14) !important;
  box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.2);
}

.kg-input-box.input-exceeded-box {
  border-color: #ef4444 !important;
  background: rgba(239, 68, 68, 0.1) !important;
}

.kg-input-box.input-exceeded-box .kg-input {
  color: #fca5a5 !important;
}

.badge-stock-exceeded {
  background: #dc2626;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.toast-floating-alert {
  position: fixed;
  top: 1rem;
  right: 1rem;
  z-index: 9999;
  max-width: 440px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}
</style>
