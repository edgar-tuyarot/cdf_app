<template>
  <div class="page-container animate-fade">
    <!-- Encabezado Dinámico de la Vista (Reemplaza 'Preparar' por la sucursal cuando un pedido está seleccionado) -->
    <div class="page-header mb-3">
      <div class="header-content">
        <h2 class="page-title m-0">
          {{ selectedPedido && showMobileDetail ? selectedPedido.sucursal : 'Pedidos' }}
        </h2>
        <p class="page-description m-0 mt-1">
          <template v-if="selectedPedido && showMobileDetail">
            Fecha del pedido: {{ formatDate(selectedPedido.fecha) }}
          </template>
        </p>
      </div>

      <div class="header-actions flex-center-gap-2 mt-1">
        <template v-if="selectedPedido && showMobileDetail">
          <button 
            class="btn btn-secondary btn-header-action" 
            @click="showMobileDetail = false; selectedPedido = null"
          >
            Volver
          </button>
          <button 
            class="btn btn-success btn-header-action" 
            @click="confirmarPedido"
            :disabled="confirming"
          >
            {{ confirming ? 'Confirmando...' : 'Confirmar Pedido' }}
          </button>
        </template>
        <template v-else>
          <button 
            class="btn btn-outline-info flex-center-gap-1 text-xs py-1"
            @click="router.push('/preparar-por-producto')"
            title="Cambiar a preparación consolidada por producto"
          >
            <i class="ph ph-package"></i> Ver por Productos
          </button>
          <button class="btn btn-secondary flex-center-gap-1" @click="fetchPedidos" :disabled="loading">
            {{ loading ? 'Cargando...' : 'Actualizar' }}
          </button>
        </template>
      </div>
    </div>

    <!-- Mensajes de Alerta -->
    <div v-if="alert.show" :class="['alert-box mb-4', alert.type]">
      {{ alert.message }}
    </div>

    <!-- Master-Detail Layout -->
    <div class="master-detail-container">
      
      <!-- COLUMNA MASTER: Lista de Pedidos Pendientes -->
      <div 
        class="card master-column" 
        :class="{ 'hidden-mobile': selectedPedido && showMobileDetail }"
      >
        <div class="card-header p-3 flex-col gap-2">
          <div class="flex-between-center w-100">
            <span class="card-title m-0 fw-bold">Pedidos por Preparar ({{ pendingPedidos.length }})</span>
          </div>
          <!-- Buscador de pedidos -->
          <div class="preparar-search-box">
            <i class="ph ph-magnifying-glass text-secondary text-sm"></i>
            <input 
              type="text" 
              v-model="searchQuery" 
              placeholder="Buscar por código, sucursal..." 
              class="preparar-search-input"
            />
            <button v-if="searchQuery" @click="searchQuery = ''" class="btn-icon-clear">✕</button>
          </div>
        </div>

        <!-- Lista con scroll -->
        <div class="list-container">
          <div v-if="loading" class="flex-center-col p-4 gap-2 text-secondary">
            <i class="ph ph-spinner spinner spinner-lg"></i>
            <span>Cargando pedidos...</span>
          </div>
          <div v-else-if="filteredPendingPedidos.length === 0" class="p-4 text-center text-muted text-sm">
            <i class="ph ph-shopping-cart text-2xl mb-2 d-block opacity-50"></i>
            <span>No hay pedidos pendientes o en preparación.</span>
          </div>
          <div v-else class="flex-col gap-2">
            <div 
              v-for="p in filteredPendingPedidos" 
              :key="p.id"
              class="pedido-item"
              :class="{ 'selected': selectedPedido?.id === p.id }"
              @click="selectPedido(p)"
            >
              <div class="flex-between-center">
                <strong class="text-sm fw-bold text-primary-color">{{ p.codigo }}</strong>
                <span class="badge badge-sm-rect" :class="p.estado === 'Preparando' ? 'badge-primary' : 'badge-warning'">{{ p.estado }}</span>
              </div>
              <div class="flex-between-center text-xs text-secondary">
                <span>Sucursal: <strong class="text-primary-color fw-bold">{{ p.sucursal || '-' }}</strong></span>
                <span>{{ formatDate(p.fecha) }}</span>
              </div>
              <div class="flex-between-center text-xs border-t-dotted pt-1 mt-1">
                <span class="text-secondary">Ítems: <strong class="text-primary-color fw-bold">{{ p.items ? p.items.length : 0 }}</strong></span>
                
                <!-- Barra de Progreso -->
                <div class="progress-wrapper-pedido">
                  <div class="flex-between-center w-100 text-xxs fw-bold text-secondary">
                    <span>Listo:</span>
                    <span :class="getPedidoProgreso(p) === 100 ? 'text-success' : 'text-primary-color'">
                      {{ getPedidoProgreso(p) }}%
                    </span>
                  </div>
                  <div class="progress-track-sm">
                    <div 
                      :style="{ width: getPedidoProgreso(p) + '%' }" 
                      :class="['progress-fill-sm', getPedidoProgreso(p) === 100 ? 'bg-success' : 'bg-primary']"
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- COLUMNA DETAIL: Tabla de Productos Ubicada Directamente sobre el Contenedor Principal -->
      <div 
        class="detail-column"
        :class="{ 'hidden-mobile': !selectedPedido || !showMobileDetail }"
      >
        <div v-if="selectedPedido" class="flex-col w-100">
          
          <div class="detail-header-bar">
            <span class="fw-extrabold text-sm text-primary-color">
              Pedido Nº {{ selectedPedido.codigo }} - {{ selectedPedido.sucursal }}
            </span>
            <button 
              class="btn btn-secondary btn-barcodes" 
              @click="openBarcodesModalForPedido(selectedPedido)"
              title="Ver Códigos de Barra de los productos de este pedido"
            >
              <i class="ph ph-barcode text-info text-base"></i> Códigos de Barra
            </button>
          </div>

          <!-- Tabla Directa sin Contenedores de Tarjetas Anidadas -->
          <div class="table-container w-100">
            <div v-if="loadingDetail" class="flex-center-col p-5 gap-2 text-secondary">
              <i class="ph ph-spinner spinner spinner-xl"></i>
              <span>Cargando productos del pedido...</span>
            </div>
            
            <table v-else class="w-100">
              <thead>
                <tr>
                  <th class="th-col-cod text-center">Cod</th>
                  <th class="text-left">Producto</th>
                  <th class="th-col-num text-right">Pedido</th>
                  <th class="th-col-num text-right">Enviado</th>
                </tr>
              </thead>
              <tbody>
                <tr 
                  v-for="item in selectedPedido.items" 
                  :key="item.codigo_producto"
                  @click="openItemModal(item)"
                  :class="['order-row', getItemRowClass(item)]"
                  title="Presione para cargar la cantidad enviada"
                >
                  <td class="p-2 font-mono fw-bold text-primary-color text-center">
                    {{ item.codigo_producto }}
                  </td>
                  <td class="p-2 text-primary-color fw-semibold ellipsis-cell" :title="item.Producto?.nombre">
                    {{ formatNombreProducto(item.Producto?.nombre || item.codigo_producto) }}
                  </td>
                  <!-- Solicitado (Texto con azul para pz y amarillo/ámbar para fracc, sin badges) -->
                  <td class="p-2 text-right fw-extrabold">
                    <span v-if="item.pieza > 0" class="text-primary">
                      {{ item.pieza }} P
                    </span>
                    <span v-if="item.pieza > 0 && parseFloat(item.fraccion || 0) > 0" class="text-muted mx-05"> y </span>
                    <span v-if="parseFloat(item.fraccion || 0) > 0" class="text-warning">
                      {{ Math.round(parseFloat(item.fraccion)) }} F
                    </span>
                    <span v-if="!(item.pieza > 0) && !(parseFloat(item.fraccion || 0) > 0) && parseFloat(item.peso || 0) > 0" class="text-secondary">
                      {{ parseFloat(item.peso).toFixed(3) }} kg
                    </span>
                    <span v-if="!(item.pieza > 0) && !(parseFloat(item.fraccion || 0) > 0) && !(parseFloat(item.peso || 0) > 0)" class="text-muted">
                      -
                    </span>
                  </td>
                  <!-- Enviado (Kilos cargados) -->
                  <td class="p-2 text-right fw-extrabold" :class="getEnviadoClass(item.codigo_producto)">
                    {{ getEnviadoDisplay(item.codigo_producto) }}
                  </td>
                </tr>

                <tr v-if="!selectedPedido.items || selectedPedido.items.length === 0">
                  <td colspan="4" class="text-center p-4 text-muted">
                    Este pedido no contiene productos.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

        </div>

        <!-- Placeholder cuando no hay ningún pedido seleccionado -->
        <div v-else class="empty-selection-placeholder">
          <i class="ph ph-package text-4xl mb-3 opacity-35 text-primary-color"></i>
          <h3 class="m-0 mb-2 text-primary-color fw-bold">Ningún Pedido Seleccionado</h3>
          <p class="m-0 text-sm max-w-xs lh-base">
            Selecciona un pedido pendiente de la lista para ver sus productos y comenzar la preparación.
          </p>
        </div>
      </div>

    </div>
  </div>

  <!-- MODAL POPUP VISTA ADICIONAL PARA CARGAR CANTIDAD DE KILOS A ENVIAR -->
  <Teleport to="body">
    <div v-if="activeModalItem" class="win-dialog-overlay" @mousedown.self="activeModalItem = null">
      <div class="win-dialog modal-preparar-dialog">
        
        <!-- Header del Modal -->
        <div class="win-dialog-titlebar titlebar-green">
          <span class="win-dialog-titlebar-text fw-bold text-sm">
            Cargar Cantidad a Enviar
          </span>
          <button class="win-dialog-close" @click="activeModalItem = null">✕</button>
        </div>

        <!-- Cuerpo del Modal -->
        <div class="win-dialog-body modal-body-preparar">
          
          <!-- Detalle del Producto -->
          <div class="card-product-banner">
            <span class="text-xxs text-muted d-block text-uppercase fw-bold mb-1">Producto</span>
            <h4 class="m-0 text-base fw-extrabold text-primary-color lh-base">
              [{{ activeModalItem.codigo_producto }}] {{ activeModalItem.Producto?.nombre || activeModalItem.codigo_producto }}
            </h4>
          </div>

          <!-- Label Informativo de la Cantidad Solicitada por el Cliente -->
          <div class="card-solicitado-info">
            <span class="text-sm fw-bold text-dark">Pedido:</span>
            <div class="text-base fw-extrabold flex-center-gap-1">
              <span v-if="activeModalItem.pieza > 0" class="text-dark">
                {{ activeModalItem.pieza }} pz
              </span>
              <span v-if="activeModalItem.pieza > 0 && parseFloat(activeModalItem.fraccion || 0) > 0" class="text-muted">/</span>
              <span v-if="parseFloat(activeModalItem.fraccion || 0) > 0" class="text-warning">
                {{ Math.round(parseFloat(activeModalItem.fraccion)) }} fracc
              </span>
              <span v-if="!(activeModalItem.pieza > 0) && !(parseFloat(activeModalItem.fraccion || 0) > 0) && parseFloat(activeModalItem.peso || 0) > 0" class="text-info">
                {{ parseFloat(activeModalItem.peso).toFixed(3) }} kg
              </span>
            </div>
          </div>

          <!-- Único Input Editable: Kilos a enviar -->
          <div v-if="!itemForm.sin_stock && !itemForm.no_envia" class="form-group mb-0">
            <label class="form-label-uppercase">
              Se envia
            </label>
            <div class="pos-relative flex-center-y">
              <input 
                type="number" 
                step="0.001" 
                min="0" 
                v-model.number="itemForm.kilos" 
                class="form-control input-kilos-lg" 
                placeholder="Ej: 12.500" 
              />
              <span class="unit-label-kg">kg</span>
            </div>
          </div>

          <!-- Checkboxes de Excepción S/S y N/E -->
          <div class="flex-center-y gap-3 mt-1">
            <label class="mobile-checkbox-label flex-1 flex-center-x p-2">
              <input type="checkbox" v-model="itemForm.sin_stock" @change="handleSinStockChange" />
              <strong>S/S (Sin Stock)</strong>
            </label>
            <label class="mobile-checkbox-label flex-1 flex-center-x p-2">
              <input type="checkbox" v-model="itemForm.no_envia" @change="handleNoEnviaChange" />
              <strong>N/E (No Envía)</strong>
            </label>
          </div>

          <!-- Opción de Sustituir / Reemplazar Producto -->
          <div class="section-reemplazo">
            <label class="label-reemplazo">
              <input type="checkbox" v-model="isReemplazo" class="checkbox-amber" />
              <span><i class="ph ph-arrows-left-right"></i> Reemplazar por otro producto del catálogo</span>
            </label>

            <!-- Campo de búsqueda del producto sustituto -->
            <div v-if="isReemplazo" class="flex-col gap-1 mt-2 animate-fade">
              <label class="text-xs fw-bold text-secondary">
                Seleccionar Producto Sustituto *
              </label>
              <CustomCombobox 
                v-model="replacementSearchQuery" 
                :items="catalogProducts.filter(p => !activeModalItem || p.codigo !== activeModalItem.codigo_producto)" 
                value-key="codigo"
                label-key="nombre"
                input-class="form-control" 
                placeholder="Escribe código o nombre para buscar..." 
                @input="handleReplacementProductInput" 
                @select="handleReplacementProductInput" 
              />

              <div v-if="selectedReplacementCode" class="alert-replacement-selected">
                ✔ Sustituto seleccionado: <strong>{{ selectedReplacementCode }}</strong> - {{ catalogProducts.find(p => p.codigo === selectedReplacementCode)?.nombre }}
              </div>
            </div>
          </div>

        </div>

        <!-- Footer del Modal -->
        <div class="win-dialog-footer modal-footer-preparar">
          <button class="btn btn-secondary btn-modal-action" @click="activeModalItem = null">
            Cancelar
          </button>
          <button 
            class="btn btn-success btn-modal-action fw-extrabold" 
            @click="grabarItem(activeModalItem)" 
            :disabled="savingItem"
          >
            <i class="ph ph-spinner spinner" v-if="savingItem"></i>
            <i class="ph ph-floppy-disk" v-else></i> Grabar
          </button>
        </div>

      </div>
    </div>
  </Teleport>

  <!-- MODAL XL DE CÓDIGOS DE BARRA PARA PEDIDOS -->
  <Teleport to="body">
    <div v-if="showBarcodeModal" class="win-dialog-overlay flex-center-all z-modal-top">
      <div class="win-dialog modal-barcode-dialog">
        
        <!-- Header del Modal -->
        <div class="win-dialog-header titlebar-navy-blue">
          <span class="fw-extrabold text-base flex-center-gap-2">
            <i class="ph ph-barcode text-xl"></i>
            Código de Barras - Pedido Nº {{ selectedPedidoForBarcodes?.codigo || selectedPedidoForBarcodes?.id }}
          </span>
          <button @click="showBarcodeModal = false" class="win-dialog-close">✕</button>
        </div>

        <!-- Subheader Info + Paginador -->
        <div class="barcode-subheader">
          <div class="text-sm flex-center-y gap-3 flex-wrap">
            <div>
              <strong>Sucursal:</strong> {{ selectedPedidoForBarcodes?.sucursal || '-' }}
              <span v-if="selectedPedidoForBarcodes?.fecha" class="ml-3">
                <strong>Fecha:</strong> {{ formatDate(selectedPedidoForBarcodes.fecha) }}
              </span>
            </div>
            <span class="badge-keyboard-hint">
              <i class="ph ph-keyboard mr-1"></i> Teclas ← / → para navegar
            </span>
          </div>
          
          <!-- Contador y Controles de Navegación -->
          <div class="flex-center-gap-2">
            <button 
              class="win-dialog-btn btn-nav-barcode" 
              @click="prevBarcode" 
              :disabled="barcodeItems.length <= 1"
              title="Ver producto anterior (Tecla Flecha Izquierda)"
            >
              <i class="ph ph-caret-left"></i> Anterior
            </button>

            <span class="badge-barcode-counter">
              {{ currentBarcodeIndex + 1 }} de {{ barcodeItems.length }}
            </span>

            <button 
              class="win-dialog-btn btn-nav-barcode" 
              @click="nextBarcode" 
              :disabled="barcodeItems.length <= 1"
              title="Ver producto siguiente (Tecla Flecha Derecha)"
            >
              Siguiente <i class="ph ph-caret-right"></i>
            </button>
          </div>
        </div>

        <!-- Cuerpo del Modal (Tarjeta XL Clickeable) -->
        <div class="p-4 text-center overflow-y-auto flex-1 min-h-0">
          <div 

            v-if="currentBarcodeItem" 
            @click="nextBarcode"
            class="barcode-card-xl"
            title="¡Haz clic aquí para avanzar al siguiente producto!"
          >
            <!-- Indicator Badge -->
            <div class="barcode-indicator-pill">
              <i class="ph ph-hand-pointing mr-1"></i> HAZ CLIC PARA VER EL SIGUIENTE
            </div>

            <!-- Código del Producto y EAN (Code 128 / EAN) -->
            <div class="flex-center-all gap-4 flex-wrap mt-1">
              <div class="barcode-label-text">
                CÓDIGO: <span class="barcode-code-number">{{ currentBarcodeItem.codigo }}</span>
              </div>
              <div v-if="currentBarcodeItem.codigoBarra" class="barcode-label-text">
                EAN: <span class="barcode-code-number text-success">{{ currentBarcodeItem.codigoBarra }}</span>
              </div>
            </div>

            <!-- Nombre del Producto -->
            <div class="barcode-product-title">
              {{ currentBarcodeItem.nombre }}
            </div>

            <!-- Código de Barras SVG Optimizado para Escáner en Pantalla -->
            <div class="barcode-svg-container">
              <div v-html="generateBarcodeSVG(currentBarcodeItem.codigoBarra || currentBarcodeItem.codigo, { scale: 2.4, height: 85, fontSize: 18, maxWidth: '360px' })"></div>
            </div>

            <!-- Cantidad Pedida (Destacada) -->
            <div class="qty-hero-container">
              <span class="qty-hero-label">Cantidad Pedida</span>
              <div class="qty-hero-value">
                <span class="qty-hero-number">{{ currentBarcodeItem.cantidadDisplay }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Footer del Modal -->
        <div class="win-dialog-footer footer-barcode-modal">
          <button class="win-dialog-btn flex-center-gap-1 fw-extrabold" @click="imprimirCodigosModal">
            <i class="ph ph-printer text-info text-lg"></i> Imprimir Todos los Códigos
          </button>
          
          <button class="win-dialog-btn win-dialog-btn-ok fw-extrabold px-4 py-1" @click="showBarcodeModal = false">
            Cerrar
          </button>
        </div>

      </div>
    </div>
  </Teleport>

  <!-- Contenedor exclusivo para impresión física / PDF -->
  <div v-if="activePrintPedido" class="print-only-container">
    <div class="print-header">
      <div class="print-brand-row">
        <div>
          <h1 class="print-brand-title">CDF GESTIÓN</h1>
          <p class="print-brand-subtitle">Control de Distribución y Fraccionamiento</p>
        </div>
        <div class="print-doc-right">
          <h2 class="print-doc-title">REMITO DE PREPARACIÓN</h2>
          <p class="print-doc-subtitle">Documento de Uso Interno</p>
        </div>
      </div>
      
      <div class="print-info-grid">
        <div>
          <strong>Código Pedido:</strong> {{ activePrintPedido.codigo }}<br>
          <strong>Sucursal Destino:</strong> {{ activePrintPedido.sucursal || 'Sin sucursal asignada' }}
        </div>
        <div class="text-right">
          <strong>Fecha Emisión:</strong> {{ formatDate(activePrintPedido.fecha) }}<br>
          <strong>Estado Pedido:</strong> {{ activePrintPedido.estado }}
        </div>
      </div>
    </div>
    
    <table class="print-table">
      <thead>
        <tr class="print-thead-row">
          <th class="print-th-col-code">Código</th>
          <th class="print-th-col-name">Nombre</th>
          <th class="print-th-col-num">Peso</th>
          <th class="print-th-col-num">Piezas</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in activePrintPedido.items" :key="item.id" class="print-tr-border">
          <td class="print-td">
            <strong>{{ item.codigo_producto }}</strong>
          </td>
          <td class="print-td">
            {{ item.Producto?.nombre || 'Producto sin nombre cargado' }}
          </td>
          <!-- Peso (desde pedido_armado_items) -->
          <td class="print-td text-right fw-bold">
            {{ getPrintArmadoPeso(item.codigo_producto) }}
          </td>
          <!-- Piezas (desde pedido_armado_items) -->
          <td class="print-td text-right fw-bold">
            {{ getPrintArmadoPiezas(item.codigo_producto) }}
          </td>
        </tr>
        <tr v-if="!activePrintPedido.items || activePrintPedido.items.length === 0">
          <td colspan="4" class="print-empty-cell">
            No hay productos registrados en este pedido.
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useWinDialog } from '../composables/useWinDialog'
import { generateBarcodeSVG } from '../utils/barcode'
import { formatDate } from '../utils/dateFormat'

const router = useRouter()
const authStore = useAuthStore()
const { winConfirm } = useWinDialog()

const pedidos = ref([])
const loading = ref(false)
const loadingDetail = ref(false)
const savingItem = ref(false)
const searchQuery = ref('')
const selectedPedido = ref(null)
const showMobileDetail = ref(false)
const activePrintPedido = ref(null)
const confirming = ref(false)

// Estado para Modal de Códigos de Barra
const showBarcodeModal = ref(false)
const selectedPedidoForBarcodes = ref(null)
const barcodeItems = ref([])
const currentBarcodeIndex = ref(0)

const currentBarcodeItem = computed(() => {
  if (!barcodeItems.value || barcodeItems.value.length === 0) return null
  return barcodeItems.value[currentBarcodeIndex.value] || barcodeItems.value[0]
})

const nextBarcode = () => {
  if (!barcodeItems.value || barcodeItems.value.length === 0) return
  currentBarcodeIndex.value = (currentBarcodeIndex.value + 1) % barcodeItems.value.length
}

const prevBarcode = () => {
  if (!barcodeItems.value || barcodeItems.value.length === 0) return
  currentBarcodeIndex.value = (currentBarcodeIndex.value - 1 + barcodeItems.value.length) % barcodeItems.value.length
}

const handleKeyDown = (e) => {
  if (!showBarcodeModal.value) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault()
    nextBarcode()
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault()
    prevBarcode()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    showBarcodeModal.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})

const formatCantidadItemDisplay = (item) => {
  const pzas = parseInt(item.pieza || item.cantidad_enviada || 0, 10)
  const frac = parseFloat(item.fraccion || item.fraccion_enviada || 0)
  const peso = parseFloat(item.peso || item.peso_enviado || 0)
  const pesoPieza = parseFloat(item.Producto?.peso_pieza || 0)

  let partes = []

  // Si hay peso grabado explícito o enviado
  if (peso > 0) {
    partes.push(`${peso.toFixed(3)} kg`)
  } else if (frac > 0) {
    partes.push(`${frac.toFixed(3)} kg`)
  } else if (pzas > 0 && pesoPieza > 0) {
    partes.push(`${(pzas * pesoPieza).toFixed(3)} kg`)
  }

  // Agregar detalle de piezas/fracciones si existen
  if (pzas > 0 && frac > 0) {
    partes.push(`(${pzas} P y ${Math.round(frac)} F)`)
  } else if (pzas > 0) {
    partes.push(`(${pzas} Pzs)`)
  } else if (frac > 0 && peso === 0) {
    partes.push(`(${frac.toFixed(3)} Frac)`)
  }

  if (partes.length > 0) {
    return partes.join(' ')
  }
  return '-'
}

const openBarcodesModalForPedido = (pedido) => {
  if (!pedido || !pedido.items || pedido.items.length === 0) {
    showAlert('El pedido seleccionado no posee ítems.', 'error')
    return
  }
  selectedPedidoForBarcodes.value = pedido
  currentBarcodeIndex.value = 0

  const mapProds = new Map()
  pedido.items.forEach(it => {
    const cod = String(it.codigo_producto || it.Producto?.codigo || '-').trim()
    if (!cod || cod === '-') return
    const nom = it.Producto?.nombre || it.nombre || cod
    const ean = String(it.Producto?.codigo_barra || it.codigo_barra || '').trim()
    const cantDisp = formatCantidadItemDisplay(it)

    if (!mapProds.has(cod)) {
      mapProds.set(cod, {
        codigo: cod,
        codigoBarra: ean,
        nombre: nom,
        cantidadDisplay: cantDisp
      })
    } else {
      const existing = mapProds.get(cod)
      if (!existing.codigoBarra && ean) {
        existing.codigoBarra = ean
      }
    }
  })

  barcodeItems.value = Array.from(mapProds.values())
  showBarcodeModal.value = true
}

const imprimirCodigosModal = () => {
  if (!barcodeItems.value || barcodeItems.value.length === 0) return

  const win = window.open('', '_blank', 'width=1000,height=750')
  if (!win) return

  const codigoPedido = selectedPedidoForBarcodes.value?.codigo || selectedPedidoForBarcodes.value?.id || 'S/N'
  const sucursal = selectedPedidoForBarcodes.value?.sucursal || '-'

  const itemsHtml = barcodeItems.value.map(it => {
    const barCodeToPrint = it.codigoBarra || it.codigo
    const svgCode = generateBarcodeSVG(barCodeToPrint, { scale: 1.5, height: 40 })
    return `
      <div style="border: 1.5px solid #000; padding: 6px 4px; text-align: center; page-break-inside: avoid; border-radius: 4px; background: #fff; display: flex; flex-direction: column; justify-content: space-between; min-height: 100px;">
        <div style="display: flex; justify-content: space-between; font-size: 10px; font-weight: bold; font-family: monospace; color: #000;">
          <span>CÓD: ${it.codigo}</span>
          ${it.codigoBarra && it.codigoBarra !== it.codigo ? `<span>EAN: ${it.codigoBarra}</span>` : ''}
        </div>
        <div style="font-size: 11px; font-weight: bold; font-family: sans-serif; margin: 2px 0; color: #000; line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${it.nombre}">${it.nombre}</div>
        <div style="margin: 2px 0;">${svgCode}</div>
        <div style="font-size: 10px; font-weight: bold; font-family: monospace; color: #d97706;">CANTIDAD: ${it.cantidadDisplay}</div>
      </div>
    `
  }).join('')

  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Códigos de Barra - Pedido ${codigoPedido}</title>
        <style>
          @page { size: A4; margin: 8mm; }
          * { box-sizing: border-box; }
          body { font-family: sans-serif; padding: 10px; color: #000; background: #fff; margin: 0; }
          .header { text-align: center; margin-bottom: 12px; border-bottom: 2px solid #000; padding-bottom: 6px; }
          .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
          @media print {
            body { padding: 0; }
            .header { margin-bottom: 8px; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h3 style="margin: 0; font-size: 16px;">PEDIDO Nº ${codigoPedido}</h3>
          <p style="margin: 2px 0 0 0; font-size: 12px;">Sucursal Destino: ${sucursal}</p>
        </div>
        <div class="grid">
          ${itemsHtml}
        </div>
        <script>
          window.onload = function() { window.print(); }
        <\/script>
      </body>
    </html>
  `)
  win.document.close()
}

const catalogProducts = ref([])
const armadoItems = ref([])

// Item modal para cargar envío
const activeModalItem = ref(null)
const itemForm = ref({
  kilos: 0,
  sin_stock: false,
  no_envia: false
})

const alert = ref({
  show: false,
  message: '',
  type: 'success'
})

// Mostrar alerta interactiva
const showAlert = (msg, type = 'success') => {
  alert.value = { show: true, message: msg, type }
  setTimeout(() => {
    alert.value.show = false
  }, 4000)
}

// Obtener porcentaje de progreso de preparación del pedido
const getPedidoProgreso = (pedido) => {
  if (!pedido || !pedido.items || pedido.items.length === 0) return 0
  const total = pedido.items.length
  
  const count = pedido.items.filter(item => {
    const arm = pedido.ArmadoItems && pedido.ArmadoItems.find(a => a.codigo_producto === item.codigo_producto)
    if (!arm) return false
    return !!(arm.piezas > 0 || parseFloat(arm.peso) > 0 || parseFloat(arm.fraccion) > 0 || arm.no_envia || arm.sin_stock)
  }).length
  
  return Math.round((count / total) * 100)
}

// Cargar pedidos desde la API
const fetchPedidos = async () => {
  loading.value = true
  try {
    const res = await fetch('/api/pedidos')
    if (res.ok) {
      pedidos.value = await res.json()
      // Si el pedido seleccionado ya no está en preparación (pasó a Listo, Enviado, etc.), deseleccionarlo
      if (selectedPedido.value) {
        const found = pedidos.value.find(p => p.id === selectedPedido.value.id)
        if (!found || !['Pendiente', 'Preparando', 'Procesando', 'Armando'].includes(found.estado)) {
          selectedPedido.value = null
          showMobileDetail.value = false
          armadoItems.value = []
        }
      }
    } else {
      showAlert('Error al descargar listado de pedidos', 'error')
    }
  } catch (error) {
    console.error('Error fetching pedidos:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    loading.value = false
  }
}

// Cargar catálogo de productos (para mostrar el stock)
const fetchCatalogProducts = async () => {
  try {
    const res = await fetch('/api/productos')
    if (res.ok) {
      catalogProducts.value = await res.json()
    }
  } catch (error) {
    console.error('Error fetching catalog products:', error)
  }
}

// Cargar los detalles frescos de un pedido específico y su armado
const fetchPedidoDetalle = async (id) => {
  loadingDetail.value = true
  try {
    const [resPedido, resArmado] = await Promise.all([
      fetch(`/api/pedidos/${id}`),
      fetch(`/api/pedidos/${id}/armado`)
    ])
    if (resPedido.ok && resArmado.ok) {
      selectedPedido.value = await resPedido.json()
      armadoItems.value = await resArmado.json()
    } else {
      showAlert('Error al descargar detalles o armado del pedido', 'error')
    }
  } catch (error) {
    console.error('Error fetching pedido detalle:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    loadingDetail.value = false
  }
}

// Filtrar pedidos en estado "Pendiente" y "Preparando"
const pendingPedidos = computed(() => {
  return pedidos.value.filter(p => ['Pendiente', 'Preparando', 'Procesando', 'Armando'].includes(p.estado))
})

// Filtrar por campo de búsqueda
const filteredPendingPedidos = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  if (!query) return pendingPedidos.value

  return pendingPedidos.value.filter(p => {
    const codigoMatch = p.codigo?.toLowerCase().includes(query)
    const sucursalMatch = p.sucursal?.toLowerCase().includes(query)
    return codigoMatch || sucursalMatch
  })
})

// Seleccionar un pedido para ver detalle
const selectPedido = async (pedido) => {
  activeModalItem.value = null
  showMobileDetail.value = true
  await fetchPedidoDetalle(pedido.id)
}

// Obtener item de armado si ya está cargado
const getArmadoItem = (codigo_producto) => {
  return armadoItems.value.find(a => a.codigo_producto === codigo_producto)
}

// Truncar nombre del producto a un máximo de 24 caracteres agregando ".."
const formatNombreProducto = (nombre) => {
  if (!nombre) return '-'
  const str = String(nombre).trim()
  return str.length > 24 ? str.substring(0, 24) + '..' : str
}

// Formatear texto informativo de lo solicitado por el cliente (solo texto plano)
const getSolicitadoDisplay = (item) => {
  if (!item) return '-'
  const parts = []
  if (item.pieza > 0) {
    parts.push(`${item.pieza} pz`)
  }
  if (parseFloat(item.fraccion || 0) > 0) {
    parts.push(`${Math.round(parseFloat(item.fraccion))} fracc`)
  }
  if (parts.length > 0) {
    return parts.join(' / ')
  }
  if (parseFloat(item.peso || 0) > 0) {
    return `${parseFloat(item.peso).toFixed(3)} kg`
  }
  return '-'
}

// Formatear texto de lo efectivamente cargado para enviar
const getEnviadoDisplay = (codigo_producto) => {
  const arm = getArmadoItem(codigo_producto)
  if (!arm) return 'Pendiente'
  if (arm.sin_stock) return 'S/S'
  if (arm.no_envia) return 'N/E'
  const totalPeso = parseFloat(arm.peso || 0) + parseFloat(arm.fraccion || 0)
  return totalPeso > 0 ? `${totalPeso.toFixed(3)} kg` : '0.000 kg'
}

// Obtener clase CSS para destacar el estado del envío en la columna Enviado
const getEnviadoClass = (codigo_producto) => {
  const arm = getArmadoItem(codigo_producto)
  if (!arm) return 'text-muted'
  if (arm.sin_stock) return 'text-danger'
  if (arm.no_envia) return 'text-secondary'
  const totalPeso = parseFloat(arm.peso || 0) + parseFloat(arm.fraccion || 0)
  return totalPeso > 0 ? 'text-success' : 'text-muted'
}

// Comprobar si un ítem está cargado / completado (para pintar de verde)
const isItemCargado = (codigo_producto) => {
  const arm = getArmadoItem(codigo_producto)
  if (!arm) return false
  return !!(arm.piezas > 0 || parseFloat(arm.peso) > 0 || parseFloat(arm.fraccion) > 0 || arm.no_envia || arm.sin_stock)
}

// Obtener clase de fila según su estado
const getItemRowClass = (item) => {
  const arm = getArmadoItem(item.codigo_producto)
  if (!arm) return ''
  
  if (arm.sin_stock) {
    return 'row-sin-stock'
  }
  if (arm.no_envia) {
    return 'row-no-envia'
  }
  if (arm.piezas > 0 || parseFloat(arm.peso) > 0 || parseFloat(arm.fraccion) > 0) {
    return 'row-cargado'
  }
  
  return ''
}

const isReemplazo = ref(false)
const replacementSearchQuery = ref('')
const selectedReplacementCode = ref('')

const handleReplacementProductInput = () => {
  const code = replacementSearchQuery.value.trim()
  const found = catalogProducts.value.find(p => p.codigo === code || p.nombre.toLowerCase().includes(code.toLowerCase()))
  if (found) {
    selectedReplacementCode.value = found.codigo
  } else {
    selectedReplacementCode.value = ''
  }
}

// Control de cambios en checkboxes de exclusión
const handleSinStockChange = () => {
  if (itemForm.value.sin_stock) {
    itemForm.value.no_envia = false
  }
}

const handleNoEnviaChange = () => {
  if (itemForm.value.no_envia) {
    itemForm.value.sin_stock = false
  }
}

// Abrir el modal de carga para el producto seleccionado
const openItemModal = (item) => {
  activeModalItem.value = item
  isReemplazo.value = false
  replacementSearchQuery.value = ''
  selectedReplacementCode.value = ''

  const arm = getArmadoItem(item.codigo_producto)
  if (arm) {
    const totalCargado = parseFloat(arm.peso || 0) + parseFloat(arm.fraccion || 0)
    itemForm.value = {
      kilos: totalCargado > 0 ? totalCargado : '',
      sin_stock: !!arm.sin_stock,
      no_envia: !!arm.no_envia
    }
  } else {
    itemForm.value = {
      kilos: '',
      sin_stock: false,
      no_envia: false
    }
  }
}

// Obtener nombre del usuario activo desde el store de autenticación o storage
const getCurrentUserName = () => {
  if (authStore.user) {
    if (authStore.user.nombre) return authStore.user.nombre
    if (authStore.user.usuario) return authStore.user.usuario
    if (authStore.user.nombre_completo) return authStore.user.nombre_completo
  }

  const userString = localStorage.getItem('user') || sessionStorage.getItem('user') || localStorage.getItem('usuario') || sessionStorage.getItem('usuario')
  if (userString) {
    try {
      const u = JSON.parse(userString)
      if (u && (u.nombre || u.usuario || u.nombre_completo)) {
        return u.nombre || u.usuario || u.nombre_completo
      }
    } catch (e) {
      if (typeof userString === 'string' && userString.trim()) return userString
    }
  }
  return 'Sistema'
}

// Grabar el envío de un producto específico en el pedido de armado
const grabarItem = async (item) => {
  if (!item) return
  if (isReemplazo.value && !selectedReplacementCode.value) {
    showAlert('Debe seleccionar un producto sustituto válido del catálogo.', 'error')
    return
  }

  savingItem.value = true
  try {
    const isSpecial = itemForm.value.no_envia || itemForm.value.sin_stock
    const kilosVal = isSpecial ? 0 : (parseFloat(itemForm.value.kilos) || 0)
    const esFraccionado = parseFloat(item.fraccion || 0) > 0

    const targetCode = (isReemplazo.value && selectedReplacementCode.value) ? selectedReplacementCode.value : item.codigo_producto
    const codigoOriginal = isReemplazo.value ? item.codigo_producto : null

    const body = {
      codigo_producto: targetCode,
      codigo_original_reemplazado: codigoOriginal,
      piezas: 0,
      peso: esFraccionado ? 0 : kilosVal,
      fraccion: esFraccionado ? kilosVal : 0,
      no_envia: itemForm.value.no_envia,
      sin_stock: itemForm.value.sin_stock,
      usuario: getCurrentUserName()
    }

    const res = await fetch(`/api/pedidos/${selectedPedido.value.id}/armado`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    })

    if (res.ok) {
      showAlert(isReemplazo.value ? 'Producto reemplazado y cargado con éxito.' : 'Cantidad enviada cargada correctamente.')
      activeModalItem.value = null
      isReemplazo.value = false
      replacementSearchQuery.value = ''
      selectedReplacementCode.value = ''
      await fetchPedidoDetalle(selectedPedido.value.id)
      
      const pIndex = pedidos.value.findIndex(p => p.id === selectedPedido.value.id)
      if (pIndex !== -1) {
        pedidos.value[pIndex].ArmadoItems = [...armadoItems.value]
      }
    } else {
      const data = await res.json()
      showAlert(data.error || 'Error al grabar la cantidad enviada.', 'error')
    }
  } catch (error) {
    console.error('Error al grabar armado del pedido:', error)
    showAlert('Error de red al guardar los cambios.', 'error')
  } finally {
    savingItem.value = false
  }
}

// Obtener stock actual de un producto del catálogo
const getStockActual = (codigo) => {
  const prod = catalogProducts.value.find(p => p.codigo === codigo)
  if (prod) {
    return parseFloat(prod.stock || 0).toFixed(3)
  }
  return '0.000'
}

const getPrintArmadoItem = (codigo_producto) => {
  if (!activePrintPedido.value || !activePrintPedido.value.ArmadoItems) return null
  return activePrintPedido.value.ArmadoItems.find(a => a.codigo_producto === codigo_producto)
}

const getPrintArmadoPeso = (codigo_producto) => {
  const arm = getPrintArmadoItem(codigo_producto)
  if (!arm) return '-'
  if (arm.sin_stock) return 'S/S'
  if (arm.no_envia) return 'N/E'
  const totalPeso = parseFloat(arm.peso || 0) + parseFloat(arm.fraccion || 0)
  return totalPeso > 0 ? totalPeso.toFixed(3) + ' kg' : '-'
}

const getPrintArmadoPiezas = (codigo_producto) => {
  const arm = getPrintArmadoItem(codigo_producto)
  if (!arm) return '-'
  if (arm.sin_stock) return 'S/S'
  if (arm.no_envia) return 'N/E'
  return arm.piezas > 0 ? arm.piezas : '-'
}

const printPedido = (pedido) => {
  if (pedido.id === selectedPedido.value?.id) {
    pedido.ArmadoItems = [...armadoItems.value]
  }
  activePrintPedido.value = pedido
  setTimeout(() => {
    window.print()
  }, 100)
}

const confirmarPedido = async () => {
  if (!selectedPedido.value) return

  // Check if some items are completely unprepared
  const itemsSinPreparar = selectedPedido.value.items.filter(item => {
    const arm = armadoItems.value.find(a => a.codigo_producto === item.codigo_producto)
    if (!arm) return true
    const hasValues = (parseInt(arm.piezas) || 0) > 0 || (parseFloat(arm.peso) || 0) > 0 || (parseFloat(arm.fraccion) || 0) > 0
    const isSpecial = arm.sin_stock || arm.no_envia
    return !hasValues && !isSpecial
  })

  if (itemsSinPreparar.length > 0) {
    if (!await winConfirm(`Hay ${itemsSinPreparar.length} productos sin preparar en la lista. Si deseas continuar, estos se marcarán como "No Envía". ¿Confirmar?`, 'Productos Sin Preparar')) {
      return
    }
  } else {
    if (!await winConfirm('¿Estás seguro de confirmar este pedido? Se guardarán los datos y el pedido pasará a estado "Listo".', 'Confirmar Pedido')) {
      return
    }
  }

  confirming.value = true
  try {
    const itemsPayload = selectedPedido.value.items.map(item => {
      const arm = armadoItems.value.find(a => a.codigo_producto === item.codigo_producto)
      const hasValues = arm && ((parseInt(arm.piezas) || 0) > 0 || (parseFloat(arm.peso) || 0) > 0 || (parseFloat(arm.fraccion) || 0) > 0)
      const isSpecial = arm && (arm.sin_stock || arm.no_envia)
      const isNoEnvia = arm ? !!arm.no_envia : (!hasValues && !isSpecial)
      return {
        codigo: item.codigo_producto,
        peso: (arm && !isSpecial) ? parseFloat(arm.peso || 0) : 0,
        piezas: (arm && !isSpecial) ? parseInt(arm.piezas || 0, 10) : 0,
        fraccion: (arm && !isSpecial) ? parseFloat(arm.fraccion || 0) : 0,
        sinStock: arm ? !!arm.sin_stock : false,
        noEnvia: isNoEnvia
      }
    })

    const userName = getCurrentUserName()

    const res = await fetch(`/api/pedidos/${selectedPedido.value.id}/confirmar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: itemsPayload,
        usuario: userName
      })
    })

    const data = await res.json()
    if (res.ok) {
      showAlert('Pedido guardado exitosamente en estado "Listo".')
      selectedPedido.value = null
      showMobileDetail.value = false
      fetchPedidos()
    } else {
      if (data.productos_sin_stock && data.productos_sin_stock.length > 0) {
        const detalles = data.productos_sin_stock.map(p => 
          `${p.codigo} (${p.nombre}): stock ${p.stock_actual} kg, solicitado ${p.peso_solicitado} kg`
        ).join(' | ')
        showAlert(`${data.error} Detalles: ${detalles}`, 'error')
      } else {
        showAlert(data.error || 'Error al confirmar el pedido.', 'error')
      }
    }
  } catch (error) {
    console.error('Error al confirmar pedido:', error)
    showAlert('Error de conexión con el servidor.', 'error')
  } finally {
    confirming.value = false
  }
}

onMounted(() => {
  fetchPedidos()
  fetchCatalogProducts()
})
</script>

<style scoped>
/* Color overrides for tds inside customized rows to bypass main.css rules */
.order-row.row-cargado td {
  background-color: rgba(34, 197, 94, 0.15) !important;
}
.order-row.row-sin-stock td {
  background-color: rgba(239, 68, 68, 0.15) !important;
}
.order-row.row-no-envia td {
  background-color: rgba(148, 163, 184, 0.25) !important;
}

/* Transición suave al cambiar de color en hover */
.pedido-item {
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}
.pedido-item:hover {
  border-color: var(--accent-primary) !important;
  background-color: var(--bg-window) !important;
  transform: translateY(-1px);
  box-shadow: var(--shadow-sm);
}

.pedido-item.selected {
  border-color: var(--accent-primary) !important;
  background-color: rgba(26, 127, 55, 0.05) !important;
  border-left: 3px solid var(--accent-primary) !important;
}

/* Hover de filas */
.order-row:hover td {
  background-color: rgba(56, 189, 248, 0.12) !important;
}

/* Soporte responsive master-detail */
.mobile-only-btn {
  display: none;
}

@media (max-width: 768px) {
  .master-detail-container {
    flex-direction: column;
    gap: 0 !important;
  }
  
  .master-column, .detail-column {
    max-width: 100% !important;
    width: 100% !important;
    flex: 1 1 100% !important;
  }
  
  .hidden-mobile {
    display: none !important;
  }
  
  .mobile-only-btn {
    display: flex !important;
  }
}

/* Mobile optimized inputs and buttons in details card */
.mobile-input {
  height: 38px !important;
  font-size: 0.95rem !important;
  padding: 6px 10px !important;
  border-radius: 0 !important;
  border: 1.5px solid var(--bevel-dark) !important;
}

.mobile-checkbox-label {
  font-size: 0.85rem !important;
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  cursor: pointer;
  padding: 6px 10px;
  background-color: var(--bg-secondary);
  border: 1px solid var(--bevel-light);
  border-radius: 0;
  user-select: none;
  margin: 0 !important;
}

.mobile-checkbox-label input[type="checkbox"] {
  width: 16px;
  height: 16px;
}

.mobile-btn {
  height: 38px !important;
  font-size: 0.85rem !important;
  padding: 0 1.25rem !important;
  border-radius: 0 !important;
}

/* Master-Detail & Buttons */
.btn-header-action {
  padding: 0.4rem 0.85rem;
  font-weight: 700;
  font-size: 0.84rem;
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.master-detail-container {
  display: flex;
  gap: 1.5rem;
  width: 100%;
  align-items: flex-start;
}

.master-column {
  flex: 1 1 35%;
  max-width: 450px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.detail-column {
  flex: 1 1 65%;
  display: flex;
  flex-direction: column;
  width: 100%;
}

.preparar-search-box {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  background: var(--bg-window);
  padding: 0.25rem 0.5rem;
  box-shadow: var(--inset-shadow);
  border-radius: 0;
  border: 1px solid var(--bevel-light);
  width: 100%;
}

.preparar-search-input {
  border: none;
  outline: none;
  font-size: 0.85rem;
  background: transparent;
  width: 100%;
  color: var(--text-primary);
}

.btn-icon-clear {
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text-muted);
  display: flex;
  align-items: center;
}

.list-container {
  max-height: calc(100vh - 280px);
  overflow-y: auto;
  padding: 0.5rem;
}

.pedido-item {
  padding: 0.75rem;
  border-radius: 0;
  border: 1px solid var(--bevel-dark);
  background: var(--bg-secondary);
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.badge-sm-rect {
  font-size: 0.68rem;
  padding: 2px 6px;
  border-radius: 0;
}

.progress-wrapper-pedido {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  width: 110px;
  align-items: flex-end;
}

.progress-track-sm {
  width: 100%;
  height: 5px;
  background-color: var(--bevel-dark);
  border-radius: 0;
  overflow: hidden;
  border: 1px solid var(--bevel-light);
}

.progress-fill-sm {
  height: 100%;
  transition: width 0.3s ease;
  border-radius: 0;
}

.detail-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.5rem 0.75rem;
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  border-bottom: none;
}

.btn-barcodes {
  padding: 3px 10px;
  font-weight: 800;
  font-size: 0.82rem;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  background: var(--bg-window);
}

.table-container {
  border: 1.5px solid var(--bevel-dark);
  border-radius: 0;
  background: var(--bg-window);
}

.th-col-cod {
  width: 75px;
}

.th-col-num {
  width: 110px;
}

.order-row {
  border-bottom: 1.5px solid var(--bevel-dark);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.empty-selection-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3rem;
  text-align: center;
  color: var(--text-muted);
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
}

/* Modals */
.modal-preparar-dialog {
  max-width: 460px;
  width: 98%;
}

.titlebar-green {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #15803d;
  color: #ffffff;
  padding: 0.75rem 1rem;
}

.btn-close-white {
  background: none;
  border: none;
  color: #ffffff;
  cursor: pointer;
}

.modal-body-preparar {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  background: var(--bg-secondary);
}

.card-product-banner {
  background: var(--bg-window);
  padding: 0.85rem;
  border: 1.5px solid var(--bevel-dark);
}

.card-solicitado-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f2f2f2;
  padding: 0.75rem 0.9rem;
  border: 1.5px solid #000000;
}

.form-label-uppercase {
  font-size: 0.85rem;
  font-weight: 800;
  display: block;
  margin-bottom: 0.35rem;
  color: var(--text-primary);
  text-transform: uppercase;
}

.input-kilos-lg {
  height: 46px;
  font-size: 1.2rem;
  font-weight: 800;
  padding-right: 3.2rem;
  text-align: right;
  border: 2px solid var(--bevel-dark);
}

.unit-label-kg {
  position: absolute;
  right: 0.85rem;
  font-weight: 800;
  color: var(--text-muted);
  font-size: 0.95rem;
  pointer-events: none;
}

.section-reemplazo {
  border-top: 1px dashed var(--bevel-dark);
  padding-top: 0.75rem;
  margin-top: 0.25rem;
}

.label-reemplazo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  font-weight: 800;
  cursor: pointer;
  color: #d97706;
}

.checkbox-amber {
  width: 16px;
  height: 16px;
  accent-color: #d97706;
}

.input-replacement-search {
  padding-left: 2rem;
  height: 38px;
  font-weight: 700;
}

.alert-replacement-selected {
  font-size: 0.8rem;
  background: #eff6ff;
  color: #1d4ed8;
  padding: 0.4rem 0.6rem;
  font-weight: 700;
  border-left: 3px solid #2563eb;
  margin-top: 0.2rem;
}

.modal-footer-preparar {
  padding: 0.85rem 1.25rem;
  background: var(--bg-window);
  border-top: 1px solid var(--bevel-dark);
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-modal-action {
  height: 40px;
  padding: 0 1.25rem;
  font-weight: 700;
}

/* Barcode Modal */
.modal-barcode-dialog {
  width: 850px;
  max-width: 95vw;
  max-height: calc(100vh - 2.5rem) !important;
  max-height: calc(100dvh - 2.5rem) !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  margin: auto !important;
  background: var(--bg-window);
  border: 3px solid var(--bevel-dark);
  box-shadow: var(--window-shadow);
}


.titlebar-navy-blue {
  background: #0b5394;
  color: #ffffff;
  padding: 0.75rem 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.barcode-subheader {
  padding: 0.75rem 1.25rem;
  background: var(--bg-secondary);
  border-bottom: 1.5px solid var(--bevel-light);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.badge-keyboard-hint {
  font-size: 0.76rem;
  color: var(--text-secondary);
  background: var(--bg-window);
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid var(--bevel-dark);
  font-weight: bold;
}

.btn-nav-barcode {
  padding: 3px 10px;
  font-weight: 800;
  font-size: 0.85rem;
}

.badge-barcode-counter {
  font-weight: 900;
  font-size: 0.9rem;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.15);
  padding: 3px 12px;
  border-radius: 12px;
  border: 1px solid rgba(56, 189, 248, 0.3);
}

.barcode-card-xl {
  background: var(--bg-secondary);
  border: 2px solid #0284c7;
  border-radius: 10px;
  padding: 1.75rem 1.5rem;
  cursor: pointer;
  user-select: none;
  transition: transform 0.1s, box-shadow 0.1s;
  box-shadow: 0 4px 12px rgba(0,0,0,0.3);
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.barcode-indicator-pill {
  position: absolute;
  top: -12px;
  left: 50%;
  transform: translateX(-50%);
  background: #0284c7;
  color: #ffffff;
  padding: 2px 14px;
  border-radius: 12px;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  box-shadow: 0 2px 4px rgba(0,0,0,0.15);
}

.barcode-label-text {
  font-size: 1.15rem;
  font-weight: 900;
  color: var(--text-secondary);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.barcode-code-number {
  color: #38bdf8;
  font-family: monospace;
  font-size: 1.4rem;
}

.barcode-product-title {
  font-size: 1.4rem;
  font-weight: 900;
  color: var(--text-primary);
  margin: 0.5rem 0 1.25rem 0;
  line-height: 1.2;
}

.barcode-svg-container {
  background: #ffffff;
  padding: 16px 24px;
  border: 2.5px dashed #0284c7;
  border-radius: 10px;
  margin: 0 auto 16px auto;
  max-width: 440px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}

.qty-hero-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: rgba(245, 158, 11, 0.15);
  border: 2px solid #f59e0b;
  border-radius: 10px;
  padding: 10px 32px;
  margin: 6px auto 0 auto;
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.2);
}

.qty-hero-label {
  font-size: 13px;
  font-weight: 800;
  color: #fbbf24;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.qty-hero-value {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.qty-hero-number {
  font-size: 32px;
  font-weight: 900;
  color: #fbbf24;
  font-family: 'Consolas', monospace;
  line-height: 1.1;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
}

.footer-barcode-modal {
  padding: 0.85rem 1.25rem;
  background: var(--bg-secondary);
  border-top: 1.5px solid var(--bevel-dark);
  display: flex;
  justify-content: space-between;
  align-items: center;
}

/* Print Styles */
.print-brand-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.print-brand-title {
  font-family: monospace;
  font-weight: bold;
  margin: 0;
  font-size: 24px;
  color: black;
}

.print-brand-subtitle {
  font-family: monospace;
  font-size: 0.75rem;
  margin: 2px 0 0 0;
  color: black;
}

.print-doc-right {
  text-align: right;
  font-family: monospace;
}

.print-doc-title {
  margin: 0;
  font-size: 18px;
  font-weight: bold;
  color: black;
}

.print-doc-subtitle {
  margin: 2px 0 0 0;
  font-size: 0.75rem;
  color: black;
}

.print-info-grid {
  margin-top: 1rem;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  font-family: monospace;
  font-size: 0.85rem;
  border-top: 1px dashed #000;
  border-bottom: 1px dashed #000;
  padding: 0.5rem 0;
  color: black;
}

.print-table {
  width: 100%;
  border-collapse: collapse;
  font-family: monospace;
  margin-top: 1rem;
  color: black;
}

.print-thead-row {
  background-color: #f2f2f2;
  border-bottom: 2px solid #000;
}

.print-th-col-code {
  border: 1px solid #000;
  text-align: left;
  width: 15%;
  padding: 4px;
}

.print-th-col-name {
  border: 1px solid #000;
  text-align: left;
  width: 45%;
  padding: 4px;
}

.print-th-col-num {
  border: 1px solid #000;
  text-align: right;
  width: 20%;
  padding: 4px;
}

.print-tr-border {
  border-bottom: 1px solid #000;
}

.print-td {
  border: 1px solid #000;
  padding: 4px;
}

.print-empty-cell {
  border: 1px solid #000;
  padding: 12px;
  text-align: center;
  font-size: 0.8rem;
  color: #555;
}
</style>

<style>
/* Estilos globales exclusivos para impresión en remito (evita sobreposición) */
@media print {
  html, body, #app {
    height: auto !important;
    overflow: visible !important;
    position: static !important;
    background: white !important;
    color: black !important;
  }

  /* Ocultar elementos de interfaz en pantalla */
  .no-print,
  .page-container,
  .master-detail-container,
  .master-column,
  .detail-column,
  .page-header,
  .alert-box,
  .win-dialog-overlay,
  aside,
  header,
  div[class^="alert-"],
  button {
    display: none !important;
  }
  
  /* Habilitar contenedor de impresión */
  .print-only-container {
    display: block !important;
    visibility: visible !important;
    position: static !important;
    width: 100% !important;
    height: auto !important;
    background: white !important;
    color: black !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  .print-table {
    width: 100% !important;
    border-collapse: collapse !important;
    margin-top: 1rem !important;
  }

  .print-table th,
  .print-table td {
    border: 1px solid #000000 !important;
    padding: 3px 5px !important;
    font-size: 8.5pt !important;
    line-height: 1.15 !important;
    color: black !important;
  }

  .print-table th {
    background-color: #f2f2f2 !important;
    color: black !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    font-weight: bold !important;
  }
}
</style>
