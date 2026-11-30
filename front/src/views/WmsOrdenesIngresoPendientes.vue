<template>
  <div class="page-container container-max-1400">
    
    <!-- Encabezado de la Pantalla -->
    <div class="page-header flex-between-center flex-wrap gap-3 mb-4">
      <div>
        <h2 class="page-title m-0 text-xl font-extrabold d-flex items-center gap-2 text-primary">
          <i class="ph ph-clock-afternoon text-info text-2xl"></i>
          {{ pageTitle }}
        </h2>
        <p class="text-sm text-muted mt-1 m-0">
          {{ pageDescription }}
        </p>
      </div>

      <div class="d-flex gap-2 items-center">
        <button 
          class="win-dialog-btn font-extrabold d-flex items-center gap-1" 
          @click="cargarOrdenesPendientes" 
          :disabled="loading"
        >
          <i class="ph ph-arrows-clockwise" :class="{ spinner: loading }"></i>
          {{ loading ? 'Consultando Block...' : 'Actualizar Consulta' }}
        </button>
        <button 
          v-if="items.length > 0" 
          class="btn btn-secondary font-bold" 
          @click="exportarExcel"
        >
          Exportar Excel
        </button>
      </div>
    </div>

    <!-- Pestañas Selectoras de Origen (Todos vs Proveedores vs Sucursales / CD) -->
    <div class="tabs-origen-bar d-flex gap-2 mb-4 flex-wrap">
      <button 
        @click="activeOrigenTab = 'todos'"
        class="tab-origen-btn"
        :class="{ active: activeOrigenTab === 'todos' }"
      >
        <i class="ph ph-list-dashes me-1"></i> Todos ({{ items.length }})
      </button>

      <button 
        @click="activeOrigenTab = 'proveedores'"
        class="tab-origen-btn"
        :class="{ active: activeOrigenTab === 'proveedores' }"
      >
        <i class="ph ph-storefront me-1"></i> Proveedores ({{ countProveedores }})
      </button>

      <button 
        @click="activeOrigenTab = 'sucursales'"
        class="tab-origen-btn"
        :class="{ active: activeOrigenTab === 'sucursales' }"
      >
        <i class="ph ph-truck-trailer me-1"></i> Sucursales / CD ({{ countSucursales }})
      </button>
    </div>

    <!-- KPIs Resumen -->
    <div class="kpi-grid mb-4">
      <div class="kpi-card">
        <div class="kpi-label">Órdenes Pendientes</div>
        <div class="kpi-value text-primary">{{ totalOrdenes }}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-label">Lotes / Ítems en Espera</div>
        <div class="kpi-value text-primary">{{ totalItemsFiltered }}</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-label">Peso/Cantidad Pendiente</div>
        <div class="kpi-value text-success">{{ totalKilosPendientesFormateado }} kg</div>
      </div>
    </div>

    <!-- Panel de Filtros -->
    <div class="card panel-window p-4 mb-4">
      <div class="flex-between-center flex-wrap gap-3">
        
        <div class="d-flex gap-3 flex-1 min-w-280">
          <!-- Búsqueda General -->
          <div class="search-control-wrapper flex-1">
            <i class="ph ph-magnifying-glass"></i>
            <input 
              type="text" 
              v-model="filterSearch" 
              placeholder="Buscar por Nº Orden WMS, N° Compra ERP, Proveedor o Producto..." 
              class="form-control font-bold h-38 w-full" 
            />
          </div>

          <!-- Filtro Proveedor -->
          <div class="min-w-200">
            <select 
              v-model="filterProveedor" 
              class="form-control font-bold h-38 w-full"
            >
              <option value="">-- Todos los Proveedores --</option>
              <option v-for="prov in proveedoresUnicos" :key="prov" :value="prov">
                {{ prov }}
              </option>
            </select>
          </div>
        </div>

        <!-- Selector Vista (Agrupada vs Tabla Detallada) -->
        <div class="view-toggle d-flex">
          <button 
            @click="vistaModo = 'tabla'" 
            class="btn-toggle-view"
            :class="{ active: vistaModo === 'tabla' }"
          >
            <i class="ph ph-table"></i> Vista Tabla
          </button>
          <button 
            @click="vistaModo = 'agrupado'" 
            class="btn-toggle-view"
            :class="{ active: vistaModo === 'agrupado' }"
          >
            <i class="ph ph-folders"></i> Por Orden WMS
          </button>
        </div>

      </div>
    </div>

    <!-- Indicador de Carga -->
    <div v-if="loading" class="panel-empty-state p-6 text-center">
      <i class="ph ph-arrows-clockwise spinner icon-empty text-orange d-block mx-auto mb-3"></i>
      <div class="text-md font-extrabold text-primary">Consultando órdenes de ingreso pendientes en Block WMS...</div>
      <div class="text-sm text-muted mt-1">Esto puede tomar unos segundos mientras conectamos con la base de datos del WMS.</div>
    </div>

    <!-- Sin Resultados -->
    <div v-else-if="filteredItems.length === 0" class="panel-empty-state p-6 text-center">
      <i class="ph ph-check-circle text-success icon-empty-lg mb-2"></i>
      <h3 class="m-0 text-md font-extrabold text-primary">No se encontraron órdenes de ingreso pendientes</h3>
      <p class="m-0 text-sm text-muted mt-1">
        {{ filterSearch || filterProveedor ? 'Intenta modificar los filtros de búsqueda aplicados.' : 'Todas las órdenes de ingreso se encuentran recepcionadas o cerradas.' }}
      </p>
    </div>

    <!-- VISTA TABLA DETALLADA -->
    <div v-else-if="vistaModo === 'tabla'" class="card panel-window p-0 table-container">
      <table class="table-styled table-full text-sm">
        <thead>
          <tr class="table-head-row">
            <th class="th-cell w-col-wms text-left">Orden WMS</th>
            <th class="th-cell w-col-erp text-left">N° O.C. / ERP</th>
            <th class="th-cell w-col-date text-left">Fecha Alta</th>
            <th class="th-cell w-col-prov text-left">Proveedor</th>
            <th class="th-cell w-col-code text-center">Código</th>
            <th class="th-cell w-col-code text-center">EAN</th>
            <th class="th-cell w-col-prod text-left">Producto</th>
            <th class="th-cell w-col-qty text-right">Esperada</th>
            <th class="th-cell w-col-qty text-right">Recibida</th>
            <th class="th-cell w-col-qty text-right">Pendiente</th>
            <th class="th-cell w-col-actions text-center">Código Barras</th>
          </tr>
        </thead>
        <tbody>
          <tr 
            v-for="(item, idx) in filteredItems" 
            :key="item.id"
            class="table-data-row"
            :class="{ 'alt-row': idx % 2 !== 0 }"
          >
            <td class="td-cell td-wms-num font-extrabold text-info">
              <i class="ph ph-file-text me-1"></i> {{ item.ordenWms }}
            </td>
            <td class="td-cell td-erp-num font-bold text-muted">
              {{ item.ordenCompraErp !== '-' ? item.ordenCompraErp : 'S/N' }}
            </td>
            <td class="td-cell td-date font-bold text-xs">
              {{ item.fechaAlta }}
            </td>
            <td class="td-cell td-prov font-bold text-primary">
              {{ item.proveedor }}
            </td>
            <td class="td-cell text-center td-code-cell">
              <span class="badge font-mono font-extrabold badge-code">
                {{ item.codigoProducto }}
              </span>
            </td>
            <td class="td-cell text-center td-code-cell">
              <span v-if="item.codigoBarra" class="font-mono font-bold text-xs text-success">
                {{ item.codigoBarra }}
              </span>
              <span v-else class="text-xs text-muted">-</span>
            </td>
            <td class="td-cell td-prod-name font-bold">
              {{ item.nombreProducto }}
            </td>
            <td class="td-cell td-qty text-right font-bold">
              {{ item.cantidadEsperada.toFixed(3) }}
            </td>
            <td class="td-cell td-qty text-right font-bold text-muted">
              {{ item.cantidadRecibida.toFixed(3) }}
            </td>
            <td class="td-cell td-qty text-right font-black text-warning">
              +{{ item.cantidadPendiente.toFixed(3) }}
            </td>
            <td class="td-cell text-center td-action-cell">
              <button 
                class="win-dialog-btn btn-view-barcode font-extrabold text-xs d-inline-flex items-center gap-1" 
                @click="openBarcodesModalForSingleItem(item)"
                title="Ver Código de Barras de la Orden"
              >
                <i class="ph ph-barcode text-md text-info"></i> Ver Código
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- VISTA AGRUPADA POR ORDEN WMS -->
    <div v-else-if="vistaModo === 'agrupado'" class="d-flex flex-col gap-4">
      <div 
        v-for="grp in ordenesAgrupadas" 
        :key="grp.ordenWms"
        class="card panel-window p-4"
      >
        <div class="flex-between-center flex-wrap gap-2 mb-3">
          <div>
            <span class="text-lg font-black text-info">
              Orden WMS Nº {{ grp.ordenWms }}
            </span>
            <span v-if="grp.ordenCompraErp !== '-'" class="ms-2 text-sm font-extrabold text-muted">
              (O.C. ERP: {{ grp.ordenCompraErp }})
            </span>
            <div class="text-sm font-bold text-primary mt-1">
              <i class="ph ph-truck me-1"></i> {{ grp.proveedor }}
            </div>
          </div>

          <div class="d-flex items-center gap-3 flex-wrap">
            <div class="text-right">
              <div class="text-xs font-extrabold text-muted">
                Fecha Alta: {{ grp.fechaAlta }}
              </div>
              <div class="text-base font-black text-warning mt-1">
                {{ grp.items.length }} ítems (Total: {{ grp.totalPendiente.toFixed(3) }} kg/uds)
              </div>
            </div>

            <!-- Botón Ver Códigos de Barra de la Orden -->
            <button 
              class="win-dialog-btn font-extrabold text-sm d-inline-flex items-center gap-1 panel-window" 
              @click="openBarcodesModal(grp)" 
              title="Ver Códigos de Barras de los productos de esta orden"
            >
              <i class="ph ph-barcode text-md text-info"></i> Códigos de Barra
            </button>
          </div>
        </div>

        <!-- Tabla Interna de Ítems -->
        <table class="table-styled table-full text-xs">
          <thead>
            <tr class="subtable-head-row">
              <th class="subtable-th text-center">Código</th>
              <th class="subtable-th text-center">EAN</th>
              <th class="subtable-th text-left">Producto</th>
              <th class="subtable-th text-right">Esperada</th>
              <th class="subtable-th text-right">Recibida</th>
              <th class="subtable-th text-right">Pendiente</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="it in grp.items" :key="it.id" class="subtable-row">
              <td class="subtable-td text-center font-mono font-extrabold">
                {{ it.codigoProducto }}
              </td>
              <td class="subtable-td text-center font-mono font-bold text-success">
                {{ it.codigoBarra || '-' }}
              </td>
              <td class="subtable-td font-bold">
                {{ it.nombreProducto }}
              </td>
              <td class="subtable-td text-right">
                {{ it.cantidadEsperada.toFixed(3) }}
              </td>
              <td class="subtable-td text-right text-muted">
                {{ it.cantidadRecibida.toFixed(3) }}
              </td>
              <td class="subtable-td text-right font-black text-warning">
                +{{ it.cantidadPendiente.toFixed(3) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL XL DE CÓDIGOS DE BARRA (UNO POR UNO) -->
    <Teleport to="body">
      <div v-if="showBarcodeModal" class="win-dialog-overlay modal-overlay-flex">
        <div class="win-dialog modal-barcode-dialog">
          
          <!-- Header del Modal -->
          <div class="win-dialog-header modal-header-barcode flex-between-center">
            <span class="font-extrabold text-lg text-white d-flex items-center gap-2">
              <i class="ph ph-barcode text-xl"></i>
              Código de Barras - Orden WMS Nº {{ selectedOrderForBarcodes?.ordenWms }}
            </span>
            <button @click="showBarcodeModal = false" class="win-dialog-close">✕</button>
          </div>

          <!-- Subheader Info + Paginador -->
          <div class="modal-subheader flex-between-center flex-wrap gap-2">
            <div class="text-sm d-flex items-center gap-4 flex-wrap">
              <div>
                <strong>Proveedor:</strong> {{ selectedOrderForBarcodes?.proveedor || '-' }}
                <span v-if="selectedOrderForBarcodes?.ordenCompraErp && selectedOrderForBarcodes?.ordenCompraErp !== '-'" class="ms-3">
                  <strong>O.C. ERP:</strong> {{ selectedOrderForBarcodes.ordenCompraErp }}
                </span>
              </div>
              <span class="badge-nav-hint text-xs text-muted font-bold">
                <i class="ph ph-keyboard me-1"></i> Teclas ← / → para navegar
              </span>
            </div>
            
            <!-- Contador y Controles de Navegación -->
            <div class="d-flex items-center gap-2">
              <button 
                class="win-dialog-btn btn-nav-barcode font-extrabold text-sm" 
                @click="prevBarcode" 
                :disabled="barcodeItems.length <= 1"
                title="Ver producto anterior (Tecla Flecha Izquierda)"
              >
                <i class="ph ph-caret-left"></i> Anterior
              </button>

              <span class="badge-counter-active font-black text-sm text-info">
                {{ currentBarcodeIndex + 1 }} de {{ barcodeItems.length }}
              </span>

              <button 
                class="win-dialog-btn btn-nav-barcode font-extrabold text-sm" 
                @click="nextBarcode" 
                :disabled="barcodeItems.length <= 1"
                title="Ver producto siguiente (Tecla Flecha Derecha)"
              >
                Siguiente <i class="ph ph-caret-right"></i>
              </button>
            </div>
          </div>

          <!-- Cuerpo del Modal (Tarjeta XL Clickeable) -->
          <div class="p-6 text-center">
            <div 
              v-if="currentBarcodeItem" 
              @click="nextBarcode"
              class="barcode-hero-card"
              title="¡Haz clic aquí para avanzar al siguiente producto!"
            >
              <!-- Indicator Badge -->
              <div class="badge-click-advance text-white font-extrabold text-xs">
                <i class="ph ph-hand-pointing me-1"></i> HAZ CLIC PARA VER EL SIGUIENTE
              </div>

              <!-- Código del Producto y EAN (Code 128) -->
              <div class="flex-center gap-6 flex-wrap mt-1">
                <div class="text-lg font-black text-muted text-uppercase">
                  CÓDIGO: <span class="text-info font-mono text-xl">{{ currentBarcodeItem.codigo }}</span>
                </div>
                <div v-if="currentBarcodeItem.codigoBarra" class="text-lg font-black text-muted text-uppercase">
                  EAN: <span class="text-success font-mono text-xl">{{ currentBarcodeItem.codigoBarra }}</span>
                </div>
              </div>

              <!-- Nombre del Producto -->
              <div class="hero-product-name text-xl font-black text-primary my-2">
                {{ currentBarcodeItem.nombre }}
              </div>

              <!-- Código de Barras SVG Optimizado para Escáner en Pantalla -->
              <div class="barcode-svg-container mx-auto mb-3">
                <div v-html="generateBarcodeSVG(currentBarcodeItem.codigoBarra || currentBarcodeItem.codigo, { scale: 2.4, height: 85, fontSize: 18, maxWidth: '360px' })"></div>
              </div>

              <!-- Cantidad Pendiente a Recepcionar (Destacada y Clara) -->
              <div class="qty-hero-container">
                <span class="qty-hero-label">Cantidad Pendiente a Recepcionar</span>
                <div class="qty-hero-value">
                  <span class="qty-hero-number">{{ currentBarcodeItem.cantidadPendiente.toFixed(3) }}</span>
                  <span class="qty-hero-unit">kg / uds</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer del Modal -->
          <div class="win-dialog-footer modal-footer-barcode flex-between-center">
            <button class="win-dialog-btn font-extrabold d-flex items-center gap-1" @click="imprimirCodigosModal">
              <i class="ph ph-printer text-lg text-info"></i> Imprimir Todos los Códigos
            </button>
            
            <button class="win-dialog-btn win-dialog-btn-ok font-extrabold px-6" @click="showBarcodeModal = false">
              Cerrar
            </button>
          </div>

        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { generateBarcodeSVG } from '../utils/barcode'
import * as XLSX from 'xlsx'

const route = useRoute()
const loading = ref(false)
const items = ref([])
const totalOrdenes = ref(0)
const vistaModo = ref('agrupado') // 'agrupado' (Por Orden WMS por defecto) | 'tabla'

const filterSearch = ref('')
const filterProveedor = ref('')
const activeOrigenTab = ref('todos') // 'todos' | 'proveedores' | 'sucursales'

const syncTabFromRoute = () => {
  if (route.query?.tab) {
    activeOrigenTab.value = route.query.tab
  } else if (route.meta?.tipoOrigen) {
    activeOrigenTab.value = route.meta.tipoOrigen
  } else if (route.path.includes('sucursales')) {
    activeOrigenTab.value = 'sucursales'
  } else if (route.path.includes('proveedores')) {
    activeOrigenTab.value = 'proveedores'
  } else {
    activeOrigenTab.value = 'todos'
  }
}

watch(() => route.path, () => {
  syncTabFromRoute()
})

const pageTitle = computed(() => {
  if (activeOrigenTab.value === 'proveedores') return 'Ingresos Pendientes (Proveedores)'
  if (activeOrigenTab.value === 'sucursales') return 'Ingresos Pendientes (Sucursales / CD)'
  return 'Ingresos Pendientes (Block WMS)'
})

const pageDescription = computed(() => {
  if (activeOrigenTab.value === 'proveedores') return 'Recepción y entradas de mercadería pendientes de proveedores'
  if (activeOrigenTab.value === 'sucursales') return 'Transferencias e ingresos pendientes entre sucursales o centro de distribución'
  return 'Listado general y recepción de ingresos de mercadería en espera de ingreso físico en depósito'
})

// Estado para Modal de Códigos de Barra
const showBarcodeModal = ref(false)
const selectedOrderForBarcodes = ref(null)
const barcodeItems = ref([])
const catalogProducts = ref([])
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

// Navegación por teclado (Flechas Izquierda / Derecha / Escape)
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

// Cargar catálogo de productos locales (para obtener codigo_barra si existe)
const fetchCatalogProducts = async () => {
  try {
    const res = await fetch('/api/productos')
    if (res.ok) {
      catalogProducts.value = await res.json()
    }
  } catch (e) {
    console.error('Error al cargar catálogo de productos:', e)
  }
}

// Cargar ordenes pendientes desde el backend API
const cargarOrdenesPendientes = async () => {
  loading.value = true
  try {
    const res = await fetch('/api/wms/ordenes-ingreso-pendientes')
    const data = await res.json()
    if (data.ok) {
      items.value = data.items || []
      totalOrdenes.value = data.totalOrdenes || 0
    } else {
      console.error('Error en respuesta WMS:', data.error)
    }
  } catch (err) {
    console.error('Error al conectar con la API de WMS:', err)
  } finally {
    loading.value = false
  }
}

// Obtener código de barra de un ítem (toma el valor EAN/codigoBarra que viene en la tabla)
const getProductBarcodeProperty = (item) => {
  if (!item) return ''
  if (typeof item === 'string') return item.trim()
  return String(item.codigoBarra || item.codigo_barra || '').trim()
}

// Abrir Modal de Códigos de Barra para una orden agrupada
const openBarcodesModal = (grp) => {
  selectedOrderForBarcodes.value = grp
  currentBarcodeIndex.value = 0
  const mapProds = new Map()
  
  grp.items.forEach(it => {
    const eanProp = getProductBarcodeProperty(it)

    if (!mapProds.has(it.codigoProducto)) {
      mapProds.set(it.codigoProducto, {
        codigo: it.codigoProducto,
        nombre: it.nombreProducto,
        cantidadPendiente: it.cantidadPendiente,
        codigoBarra: eanProp
      })
    } else {
      const existing = mapProds.get(it.codigoProducto)
      existing.cantidadPendiente += it.cantidadPendiente
      if (!existing.codigoBarra && eanProp) {
        existing.codigoBarra = eanProp
      }
    }
  })
  
  barcodeItems.value = Array.from(mapProds.values())
  showBarcodeModal.value = true
}

// Abrir Modal para un ítem individual en la vista de tabla
const openBarcodesModalForSingleItem = (item) => {
  currentBarcodeIndex.value = 0
  const grpMatch = ordenesAgrupadas.value.find(g => g.ordenWms === item.ordenWms)
  if (grpMatch) {
    openBarcodesModal(grpMatch)
  } else {
    const eanProp = getProductBarcodeProperty(item)
    
    selectedOrderForBarcodes.value = {
      ordenWms: item.ordenWms,
      ordenCompraErp: item.ordenCompraErp,
      proveedor: item.proveedor
    }
    
    barcodeItems.value = [{
      codigo: item.codigoProducto,
      nombre: item.nombreProducto,
      cantidadPendiente: item.cantidadPendiente,
      codigoBarra: eanProp
    }]
    
    showBarcodeModal.value = true
  }
}

// Función para imprimir códigos de barra desde el Modal
const imprimirCodigosModal = () => {
  if (!barcodeItems.value || barcodeItems.value.length === 0) return

  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) return

  const ordenWms = selectedOrderForBarcodes.value?.ordenWms || 'S/N'
  const prov = selectedOrderForBarcodes.value?.proveedor || '-'

  const itemsHtml = barcodeItems.value.map(it => {
    const barCodeToPrint = it.codigoBarra || it.codigo
    const svgCode = generateBarcodeSVG(barCodeToPrint, { scale: 2, height: 45 })
    return `
      <div style="border: 2px solid #000; padding: 10px; text-align: center; page-break-inside: avoid; border-radius: 4px; background: #fff;">
        <div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: bold; font-family: monospace;">
          <span>CÓD: ${it.codigo}</span>
          ${it.codigoBarra ? `<span>EAN: ${it.codigoBarra}</span>` : ''}
        </div>
        <div style="font-size: 13px; font-weight: bold; font-family: sans-serif; margin: 4px 0 8px 0; color: #000;">${it.nombre}</div>
        <div>${svgCode}</div>
        <div style="font-size: 11px; font-weight: bold; margin-top: 6px; font-family: monospace; color: #d97706;">PENDIENTE: ${it.cantidadPendiente.toFixed(3)} kg/uds</div>
      </div>
    `
  }).join('')

  win.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Códigos de Barra - Orden WMS ${ordenWms}</title>
        <style>
          @page { size: A4; margin: 8mm; }
          * { box-sizing: border-box; }
          body { font-family: sans-serif; padding: 10px; color: #000; background: #fff; margin: 0; }
          .header { text-align: center; margin-bottom: 12px; border-bottom: 2px solid #000; padding-bottom: 6px; }
          .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
          @media print {
            @page { margin: 10mm; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h2 style="margin: 0;">ORDEN DE INGRESO WMS Nº ${ordenWms}</h2>
          <p style="margin: 4px 0 0 0; font-size: 14px;">Proveedor: ${prov}</p>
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

// Helpers para clasificar Origen (Proveedores vs Sucursales / CD)
const esIngresoSucursalCD = (item) => {
  const doc = String(item.tipoComprobante || '').toUpperCase()
  const prov = String(item.proveedor || '').toUpperCase()
  if (doc.includes('SU_TR') || doc.includes('TR') || doc.includes('TRANSFERENCIA') || doc.includes('SUCURSAL')) {
    return true
  }
  if (prov.includes('SUCURSAL') || prov.includes('CENTRO DE DISTRIBUCION') || prov.includes('CD ') || prov.startsWith('CD') || prov.includes('TRANSF')) {
    return true
  }
  return false
}

const esIngresoProveedor = (item) => {
  return !esIngresoSucursalCD(item)
}

const countProveedores = computed(() => {
  return items.value.filter(i => esIngresoProveedor(i)).length
})

const countSucursales = computed(() => {
  return items.value.filter(i => esIngresoSucursalCD(i)).length
})

// Lista única de proveedores para el selector
const proveedoresUnicos = computed(() => {
  const setProv = new Set()
  items.value.forEach(i => {
    if (i.proveedor && i.proveedor !== '-') setProv.add(i.proveedor)
  })
  return Array.from(setProv).sort()
})

// Filtrado reactivo de ítems
const filteredItems = computed(() => {
  return items.value.filter(i => {
    // Filtro por pestaña de origen
    if (activeOrigenTab.value === 'proveedores' && !esIngresoProveedor(i)) {
      return false
    }
    if (activeOrigenTab.value === 'sucursales' && !esIngresoSucursalCD(i)) {
      return false
    }
    // Filtro por proveedor
    if (filterProveedor.value && i.proveedor !== filterProveedor.value) {
      return false
    }
    // Búsqueda general
    if (filterSearch.value.trim()) {
      const q = filterSearch.value.trim().toLowerCase()
      const matchWms = i.ordenWms.toLowerCase().includes(q)
      const matchErp = i.ordenCompraErp.toLowerCase().includes(q)
      const matchProv = i.proveedor.toLowerCase().includes(q)
      const matchCod = i.codigoProducto.toLowerCase().includes(q)
      const matchNom = i.nombreProducto.toLowerCase().includes(q)
      if (!matchWms && !matchErp && !matchProv && !matchCod && !matchNom) {
        return false
      }
    }
    return true
  })
})

const totalItemsFiltered = computed(() => filteredItems.value.length)

const totalKilosPendientesFormateado = computed(() => {
  const sum = filteredItems.value.reduce((acc, i) => acc + i.cantidadPendiente, 0)
  return sum.toLocaleString('es-AR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
})

// Agrupamiento por Orden WMS
const ordenesAgrupadas = computed(() => {
  const map = new Map()
  filteredItems.value.forEach(item => {
    if (!map.has(item.ordenWms)) {
      map.set(item.ordenWms, {
        ordenWms: item.ordenWms,
        ordenCompraErp: item.ordenCompraErp,
        proveedor: item.proveedor,
        fechaAlta: item.fechaAlta,
        totalPendiente: 0,
        items: []
      })
    }
    const grp = map.get(item.ordenWms)
    grp.items.push(item)
    grp.totalPendiente += item.cantidadPendiente
  })
  return Array.from(map.values())
})

// Exportar listado a Excel
const exportarExcel = () => {
  if (filteredItems.value.length === 0) return

  const dataExport = filteredItems.value.map(i => ({
    'Orden WMS': i.ordenWms,
    'Orden ERP / OC': i.ordenCompraErp,
    'Fecha Alta': i.fechaAlta,
    'Proveedor / Origen': i.proveedor,
    'Código Producto': i.codigoProducto,
    'Descripción Producto': i.nombreProducto,
    'Cantidad Esperada': i.cantidadEsperada,
    'Cantidad Recibida': i.cantidadRecibida,
    'Cantidad Pendiente': i.cantidadPendiente
  }))

  const worksheet = XLSX.utils.json_to_sheet(dataExport)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Ingresos Pendientes')

  const fileName = `WMS_Ingresos_Pendientes_${activeOrigenTab.value}_${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(workbook, fileName)
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
  syncTabFromRoute()
  fetchCatalogProducts()
  cargarOrdenesPendientes()
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<style scoped>
.spinner {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  100% { transform: rotate(360deg); }
}

.container-max-1400 {
  max-width: 1400px;
  margin: 0 auto;
}

.tabs-origen-bar {
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 10px;
}

.tab-origen-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 6px;
  font-weight: 800;
  font-size: 14px;
  background: var(--bg-card);
  color: var(--text-muted);
  border: 1px solid var(--border-color);
  cursor: pointer;
  transition: all 0.2s ease;
}

.tab-origen-btn:hover {
  color: var(--text-main);
  border-color: var(--color-primary);
}

.tab-origen-btn.active {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}

.tab-badge-counter {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  background: rgba(0, 0, 0, 0.2);
}

.tab-origen-btn.active .tab-badge-counter {
  background: rgba(255, 255, 255, 0.25);
  color: #fff;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1rem;
}

.kpi-card {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  align-items: center;
  gap: 1rem;
}

.kpi-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
}

.kpi-icon-info {
  background: rgba(14, 165, 233, 0.12);
  color: #0ea5e9;
}

.kpi-icon-warning {
  background: rgba(245, 158, 11, 0.12);
  color: #f59e0b;
}

.kpi-icon-success {
  background: rgba(34, 197, 94, 0.12);
  color: #22c55e;
}

.kpi-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted);
}

.kpi-value {
  font-size: 20px;
  font-weight: 900;
  line-height: 1.2;
}

.btn-toggle-view {
  padding: 6px 14px;
  font-size: 13px;
  font-weight: 700;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-toggle-view:first-child {
  border-radius: 6px 0 0 6px;
}

.btn-toggle-view:last-child {
  border-radius: 0 6px 6px 0;
  border-left: none;
}

.btn-toggle-view.active {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}

.panel-empty-state {
  background: var(--bg-card);
  border: 1px dashed var(--border-color);
  border-radius: 8px;
}

.icon-empty-lg {
  font-size: 42px;
  display: block;
  margin: 0 auto 8px auto;
}

.icon-empty {
  font-size: 32px;
}

.table-container {
  overflow-x: auto;
}

.table-styled {
  width: 100%;
  border-collapse: collapse;
}

.table-head-row {
  background: var(--bg-header, rgba(255, 255, 255, 0.03));
  border-bottom: 2px solid var(--border-color);
}

.th-cell {
  padding: 10px 12px;
  font-size: 12px;
  font-weight: 800;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.table-data-row {
  border-bottom: 1px solid var(--border-color);
}

.table-data-row.alt-row {
  background: rgba(255, 255, 255, 0.015);
}

.td-cell {
  padding: 10px 12px;
}

.badge-code {
  background: rgba(255, 255, 255, 0.06);
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
}

.subtable-head-row {
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid var(--border-color);
}

.subtable-th {
  padding: 6px 10px;
  font-weight: 700;
  color: var(--text-muted);
}

.subtable-row {
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.subtable-td {
  padding: 6px 10px;
}

.modal-overlay-flex {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  padding: 1rem;
}

.modal-barcode-dialog {
  width: 900px;
  max-width: 95vw;
  max-height: calc(100vh - 2.5rem);
  max-height: calc(100dvh - 2.5rem);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  margin: auto;
  border-radius: 8px;
}


.modal-header-barcode {
  background: #0284c7;
  padding: 14px 20px;
}

.modal-subheader {
  background: var(--bg-body, #0f172a);
  border-bottom: 1px solid var(--border-color);
  padding: 12px 20px;
}

.badge-counter-active {
  padding: 4px 12px;
  border-radius: 6px;
  background: rgba(14, 165, 233, 0.12);
  border: 1px solid rgba(14, 165, 233, 0.3);
}

.barcode-hero-card {
  background: var(--bg-card);
  border: 2px dashed var(--color-primary);
  border-radius: 12px;
  padding: 24px;
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.barcode-hero-card:hover {
  transform: scale(1.005);
  border-color: #0284c7;
}

.badge-click-advance {
  display: inline-block;
  background: #0284c7;
  padding: 5px 14px;
  border-radius: 999px;
  margin-bottom: 12px;
}

.hero-product-name {
  font-size: 20px;
  max-width: 700px;
  margin: 8px auto 14px auto;
  word-break: break-word;
}

.barcode-svg-container {
  background: #ffffff;
  padding: 16px 24px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 440px;
  margin: 0 auto 16px auto;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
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

.qty-hero-unit {
  font-size: 16px;
  font-weight: 700;
  color: #fde68a;
}

.modal-footer-barcode {
  padding: 12px 20px;
  border-top: 1px solid var(--border-color);
  background: var(--bg-card);
}

.w-col-wms { width: 110px; }
.w-col-erp { width: 110px; }
.w-col-date { width: 100px; }
.w-col-prov { min-width: 180px; }
.w-col-code { width: 120px; }
.w-col-prod { min-width: 200px; }
.w-col-qty { width: 95px; }
.w-col-actions { width: 130px; }
.min-w-280 { min-width: 280px; }
.min-w-200 { min-width: 200px; }
.h-38 { height: 38px; }
</style>
