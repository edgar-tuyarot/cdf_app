<template>
  <div class="page-container animate-fade p-compact">
    
    <!-- Encabezado Compacto y Toggle de Modo -->
    <div class="page-header flex-between-center flex-wrap gap-2 mb-2">
      <div>
        <h2 class="page-title m-0 text-lg font-extrabold d-flex items-center gap-1 text-primary">
          <i class="ph ph-buildings text-orange text-xl"></i>
          Stock Sucursales y Plan de Reposición
        </h2>
        <p class="text-xs text-muted mt-1">
          Consulte las existencias de sucursales, calcule el stock objetivo y genere pedidos de despacho desde el CD.
        </p>
      </div>

      <div class="d-flex gap-1 items-center flex-wrap">
        <!-- Selector de Modo: Matriz vs Reposición -->
        <div class="header-mode-toggle">
          <button 
            type="button" 
            class="win-dialog-btn btn-mode-toggle" 
            :class="{ 'win-dialog-btn-ok': !modoReposicion }"
            @click="modoReposicion = false"
          >
            <i class="ph ph-table"></i> Matriz de Stock
          </button>
          <button 
            type="button" 
            class="win-dialog-btn btn-mode-toggle" 
            :class="{ 'win-dialog-btn-ok': modoReposicion }"
            @click="modoReposicion = true"
          >
            <i class="ph ph-truck"></i> Plan de Reposición
          </button>
        </div>

        <button 
          v-if="reportData && reportData.items && reportData.items.length > 0" 
          class="win-dialog-btn font-extrabold text-sm d-flex items-center gap-1 px-3" 
          @click="exportarExcel"
        >
          <i class="ph ph-file-xls text-success"></i> Exportar Excel
        </button>
      </div>
    </div>

    <!-- Formulario Compacto: Buscador + Selección Múltiple de Sucursales -->
    <div class="card panel-window p-3 mb-2">
      <form @submit.prevent="consultarStockSucursales" class="d-flex flex-col gap-2">
        
        <!-- Buscador de Texto + Botón Consultar -->
        <div class="flex-between-center gap-3 flex-wrap">
          <div class="flex-1 min-w-260">
            <div class="search-control-wrapper">
              <i class="ph ph-magnifying-glass"></i>
              <input 
                type="text" 
                v-model="codigoProducto" 
                placeholder="Filtrar por Código SKU o Nombre (deje vacío para cargar catálogo)..." 
                class="form-control font-bold h-32 w-full" 
                :disabled="loading"
                ref="inputCodigo"
                autofocus
              />
              <button 
                v-if="codigoProducto" 
                type="button" 
                @click="limpiarBusquedaProducto" 
                class="btn-clear-search"
              >
                ✕
              </button>
            </div>
          </div>

          <div class="d-flex gap-1 items-center">
            <button 
              type="button" 
              class="win-dialog-btn btn-mini font-extrabold" 
              @click="seleccionarTodosSites"
            >
              ✓ Todas
            </button>
            <button 
              type="button" 
              class="win-dialog-btn btn-mini font-extrabold" 
              @click="deseleccionarTodosSites"
            >
              ✕ Ninguna
            </button>
            <button 
              type="submit" 
              class="win-dialog-btn win-dialog-btn-ok btn-query font-extrabold text-sm d-flex items-center gap-1" 
              :disabled="loading || selectedSiteIds.length === 0"
            >
              <i class="ph ph-magnifying-glass" v-if="!loading"></i>
              <i class="ph ph-spinner spinner" v-else></i>
              Consultar Stock
            </button>
          </div>
        </div>

        <!-- Checkboxes de Sucursales Compactos -->
        <div>
          <div v-if="loadingSites" class="text-xs text-muted py-1">
            <i class="ph ph-spinner spinner me-1"></i> Cargando sucursales...
          </div>
          <div 
            v-else 
            class="sites-grid-container"
          >
            <label 
              v-for="site in availableSites" 
              :key="site.siteId"
              class="site-checkbox-label"
            >
              <input 
                type="checkbox" 
                :value="site.siteId" 
                v-model="selectedSiteIds"
                class="cursor-pointer check-14"
              />
              <span :class="selectedSiteIds.includes(site.siteId) ? 'text-orange' : 'text-muted'">
                🏢 {{ site.nombre }}
              </span>
            </label>
          </div>
        </div>

      </form>
    </div>

    <!-- Panel de Herramientas de Reposición (Guardar Objetivos) -->
    <div v-if="modoReposicion && reportData" class="card tool-panel-reposicion p-2 mb-2">
      <div class="flex-between-center flex-wrap gap-2">
        
        <div class="text-sm font-extrabold text-info d-flex items-center gap-1">
          <i class="ph ph-target text-md"></i> Configuración de Stock Objetivos por Sucursal
        </div>

        <!-- Botón Guardar Objetivos -->
        <div class="d-flex items-center gap-2">
          <button 
            type="button" 
            class="win-dialog-btn win-dialog-btn-ok font-extrabold text-sm px-3 d-flex items-center gap-1"
            @click="guardarObjetivos"
            :disabled="guardandoObjetivos"
          >
            <i class="ph ph-spinner spinner" v-if="guardandoObjetivos"></i>
            <i class="ph ph-floppy-disk" v-else></i> Guardar Objetivos
          </button>
        </div>

      </div>
    </div>

    <!-- Indicadores / Mensajes de Feedback -->
    <div v-if="notificacion" class="card alert-box flex-between-center mb-2" :class="notificacion.tipo === 'success' ? 'alert-success' : 'alert-info'">
      <span>{{ notificacion.texto }}</span>
      <button @click="notificacion = null" class="win-dialog-close">✕</button>
    </div>

    <!-- Indicador de Carga -->
    <div v-if="loading" class="loading-panel p-4 text-center mb-2">
      <i class="ph ph-spinner spinner text-2xl text-orange mb-2"></i>
      <h3 class="m-0 text-md font-bold text-primary">Consultando stock en {{ selectedSiteIds.length }} sucursales...</h3>
    </div>

    <!-- Mensaje de Error -->
    <div v-else-if="errorMessage" class="card alert-box alert-danger mb-2 font-extrabold">
      <div class="d-flex items-center gap-1">
        <i class="ph ph-warning-circle text-lg"></i> {{ errorMessage }}
      </div>
    </div>

    <!-- Resultados en Tabla Matriz o Plan de Reposición -->
    <template v-else-if="reportData">
      
      <!-- KPIs Resumen Compactos -->
      <div class="d-flex gap-3 items-center mb-1 flex-wrap">
        <div class="text-sm font-extrabold text-muted">
          <strong class="text-primary">{{ filteredItems.length }}</strong> productos | 
          <strong class="text-info">{{ activeSelectedSites.length }}</strong> sucursales consultadas
        </div>

        <div class="w-220 ms-auto">
          <input 
            type="text" 
            v-model="searchTerm" 
            placeholder="Filtrar en la tabla..." 
            class="form-control font-semibold h-28 text-sm"
          />
        </div>
      </div>

      <!-- VISTA 1: MODO MATRIZ DE STOCK -->
      <div v-if="!modoReposicion" class="table-container matrix-table-container">
        <table class="win-table table-full">
          <thead class="sticky-head-10">
            <tr class="border-bottom-bevel th-top-row">
              <th rowspan="2" class="th-cell-matrix w-85 text-center align-middle">Código</th>
              <th rowspan="2" class="th-cell-matrix min-w-200 text-left align-middle">Nombre del Producto</th>
              
              <!-- PRIMERA COLUMNA FIJA: Stock CD (Ubicación Actual) -->
              <th colspan="2" class="th-cd-header">
                Stock CD
              </th>

              <!-- Columnas Dinámicas para cada Sucursal -->
              <th 
                v-for="site in activeSelectedSites" 
                :key="site.siteId"
                colspan="2"
                class="th-site-header text-center border-right-bevel text-nowrap"
              >
                🏢 {{ site.nombre }}
              </th>
            </tr>
            <tr class="border-bottom-bevel-strong th-sub-row">
              <th class="th-cd-sub text-right">Peso (kg)</th>
              <th class="th-cd-sub text-right border-right-strong">Piezas</th>

              <template v-for="site in activeSelectedSites" :key="'sub-m-' + site.siteId">
                <th class="th-site-sub text-right text-muted">Peso (kg)</th>
                <th class="th-site-sub text-right text-muted border-right-bevel">Piezas</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="item in filteredItems" 
              :key="item.codigo"
              class="matrix-row border-bottom-bevel text-sm"
            >
              <!-- 1. Código SKU -->
              <td class="td-code font-mono font-extrabold text-orange text-center">
                {{ item.codigo }}
              </td>

              <!-- 2. Nombre del Producto -->
              <td class="td-name font-bold text-primary">
                {{ item.nombre }}
              </td>

              <!-- 3. Stock Ubicación CD: Peso y Piezas -->
              <td 
                class="td-cd-val text-right font-black text-sm text-nowrap" 
                :class="{ 'has-stock': item.stockLocal > 0 }"
              >
                {{ formatPeso(item.stockLocal) }}
              </td>
              <td 
                class="td-cd-val text-right font-extrabold text-sm border-right-strong text-nowrap" 
                :class="{ 'has-stock': item.stockLocal > 0 }"
              >
                {{ formatPiezas(item.stockLocal, item) }}
              </td>

              <!-- 4. Stock Sucursales: Peso y Piezas -->
              <template v-for="site in activeSelectedSites" :key="site.siteId">
                <td 
                  class="td-site-val text-right font-extrabold text-sm text-nowrap" 
                  :class="{ 'has-stock': item.stocks[site.siteId] > 0 }"
                >
                  {{ formatPeso(item.stocks[site.siteId]) }}
                </td>
                <td 
                  class="td-site-val text-right font-bold text-sm border-right-bevel text-nowrap" 
                  :class="{ 'has-stock': item.stocks[site.siteId] > 0 }"
                >
                  {{ formatPiezas(item.stocks[site.siteId], item) }}
                </td>
              </template>
            </tr>

            <tr v-if="filteredItems.length === 0">
              <td :colspan="activeSelectedSites.length * 2 + 4" class="text-center p-4 text-muted">
                No se encontraron productos en el catálogo.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- VISTA 2: MODO PLAN DE REPOSICIÓN -->
      <div v-else class="table-container reposicion-table-container">
        <table class="win-table table-full">
          <thead class="sticky-head-10">
            <tr class="border-bottom-bevel th-top-row">
              <th rowspan="2" class="th-cell-matrix w-85 text-center align-middle">Código</th>
              <th rowspan="2" class="th-cell-matrix min-w-180 text-left align-middle">Producto</th>
              
              <!-- Stock CD (2 sub-columnas) -->
              <th colspan="2" class="th-cd-header">
                Stock CD
              </th>

              <!-- Grupo de columnas por Sucursal (7 sub-columnas) -->
              <th 
                v-for="site in activeSelectedSites" 
                :key="site.siteId"
                colspan="7"
                class="th-site-header-group text-center border-x-strong text-primary"
              >
                <div class="flex-between-center gap-1">
                  <span>🏢 {{ site.nombre }}</span>
                  <button 
                    type="button"
                    class="win-dialog-btn win-dialog-btn-ok btn-pedir font-extrabold"
                    @click="generarPedidoSucursal(site)"
                    title="Crear pedido de reposición para esta sucursal"
                  >
                    <i class="ph ph-truck"></i> Pedir
                  </button>
                </div>
              </th>
            </tr>
            <tr class="border-bottom-bevel-strong th-sub-row">
              <th class="th-cd-sub text-right">Peso (kg)</th>
              <th class="th-cd-sub text-right border-right-strong">Piezas</th>
              
              <template v-for="site in activeSelectedSites" :key="'sub-' + site.siteId">
                <th class="th-col-obj text-right min-w-85 text-info border-left-strong">Objetivo (kg)</th>
                <th class="th-col-act text-right min-w-80 text-muted">Actual (kg)</th>
                <th class="th-col-act text-right min-w-75 text-muted">Actual (pzs)</th>
                <th class="th-col-fal text-right min-w-85 text-warning">Faltante (+10%) (kg)</th>
                <th class="th-col-fal text-right min-w-80 text-warning">Faltante (pzs)</th>
                <th class="th-col-sug text-right min-w-85 text-success">Sugerido (kg)</th>
                <th class="th-col-sug text-right min-w-80 text-success border-right-strong">Sugerido (pzs)</th>
              </template>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="item in filteredItems" 
              :key="'rep-' + item.codigo"
              class="matrix-row border-bottom-bevel text-sm"
            >
              <!-- 1. Código SKU -->
              <td class="td-code font-mono font-extrabold text-orange text-center">
                {{ item.codigo }}
              </td>

              <!-- 2. Nombre del Producto -->
              <td class="td-name font-bold text-primary">
                {{ item.nombre }}
              </td>

              <!-- 3. Stock Ubicación CD: Peso y Piezas -->
              <td 
                class="td-cd-val text-right font-black text-sm text-nowrap" 
                :class="{ 'has-stock': item.stockLocal > 0 }"
              >
                {{ formatPeso(item.stockLocal) }}
              </td>
              <td 
                class="td-cd-val text-right font-extrabold text-sm border-right-strong text-nowrap" 
                :class="{ 'has-stock': item.stockLocal > 0 }"
              >
                {{ formatPiezas(item.stockLocal, item) }}
              </td>

              <!-- Columnas de Reposición por Sucursal (7 sub-columnas) -->
              <template v-for="site in activeSelectedSites" :key="'rep-cols-' + site.siteId">
                
                <!-- 1. Stock Objetivo Editable (Meta) -->
                <td class="td-input-obj text-right border-left-strong">
                  <input 
                    type="number" 
                    v-model.number="item.stockObjetivos[site.siteId]" 
                    @input="recalcularFaltantesItem(item, site.siteId)"
                    step="0.001"
                    min="0"
                    :disabled="item.permisos && item.permisos[site.siteId] === false"
                    :placeholder="item.permisos && item.permisos[site.siteId] === false ? 'N/A' : '0'"
                    class="input-stock-objetivo font-extrabold text-sm text-right"
                    :class="{ 'is-disabled': item.permisos && item.permisos[site.siteId] === false }"
                    :title="item.permisos && item.permisos[site.siteId] === false ? 'Producto NO habilitado para esta sucursal' : 'Kilos objetivo deseados tras la reposición'"
                  />
                </td>

                <!-- 2. Actual (kg) -->
                <td class="td-actual-kg text-right font-extrabold text-nowrap" :class="{ 'has-stock': item.stocks[site.siteId] > 0 }">
                  {{ formatPeso(item.stocks[site.siteId]) }}
                </td>

                <!-- 3. Actual (pzs) -->
                <td class="td-actual-pzs text-right font-bold text-nowrap" :class="{ 'has-stock': item.stocks[site.siteId] > 0 }">
                  {{ formatPiezas(item.stocks[site.siteId], item) }}
                </td>

                <!-- 4. Faltante (+10%) (kg) -->
                <td class="td-faltante-kg text-right font-black text-nowrap" :class="{ 'has-faltante': item.faltantes[site.siteId] > 0 }">
                  {{ formatPeso(item.faltantes[site.siteId]) }}
                </td>

                <!-- 5. Faltante (+10%) (pzs) -->
                <td class="td-faltante-pzs text-right font-extrabold text-nowrap" :class="{ 'has-faltante': item.faltantes[site.siteId] > 0 }">
                  {{ formatPiezas(item.faltantes[site.siteId], item) }}
                </td>

                <!-- 6. Sugerencia Envío (kg) -->
                <td 
                  class="td-sugerido-kg text-right font-black text-nowrap" 
                  :class="{ 'has-sugerido': item.sugerencias[site.siteId] > 0 }"
                >
                  {{ formatPeso(item.sugerencias[site.siteId]) }}
                </td>

                <!-- 7. Sugerencia Envío (pzs) -->
                <td 
                  class="td-sugerido-pzs text-right font-extrabold border-right-strong text-nowrap" 
                  :class="{ 'has-sugerido': item.sugerencias[site.siteId] > 0 }"
                >
                  {{ formatPiezas(item.sugerencias[site.siteId], item) }}
                </td>

              </template>
            </tr>

            <tr v-if="filteredItems.length === 0">
              <td :colspan="activeSelectedSites.length * 7 + 4" class="text-center p-4 text-muted">
                No se encontraron productos en el catálogo.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- Estado Inicial sin búsqueda -->
    <div v-else-if="!reportData && !loading" class="card placeholder-card p-4 text-center">
      <i class="ph ph-storefront text-muted icon-placeholder"></i>
      <h4 class="mt-2 mb-1 font-extrabold text-primary">Seleccione las Sucursales a Consultar</h4>
      <p class="m-0 text-sm text-muted">
        Marque los checkboxes de las sucursales deseadas y presione <strong>"Consultar Stock"</strong>.
      </p>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import * as XLSX from 'xlsx'
import { calcularPiezasProducto } from '../utils/calculoPiezas'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

const codigoProducto = ref('')
const loading = ref(false)
const loadingSites = ref(false)
const errorMessage = ref('')
const reportData = ref(null)
const searchTerm = ref('')
const inputCodigo = ref(null)

const availableSites = ref([])
const selectedSiteIds = ref([])

const modoReposicion = ref(false)
const guardandoObjetivos = ref(false)
const calculandoHistorico = ref(false)
const diasHistorico = ref(14)
const factorCobertura = ref(14)

const notificacion = ref(null)

const estiloNotificacion = computed(() => {
  if (!notificacion.value) return {}
  if (notificacion.value.tipo === 'success') {
    return { border: '1.5px solid #16a34a', background: 'rgba(34, 197, 94, 0.15)', color: '#4ade80' }
  }
  return { border: '1.5px solid #0284c7', background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' }
})

// Formatear celda mostrando "peso kg | X pzs"
const formatCellStock = (stockVal, item) => {
  const peso = parseFloat(stockVal) || 0
  if (peso <= 0) return '-'
  const pzs = calcularPiezasProducto(peso, item)
  const pesoStr = `${peso.toFixed(3)} kg`
  if (pzs > 0) {
    return `${pesoStr} | ${pzs} pzs`
  }
  return pesoStr
}

const formatPeso = (stockVal) => {
  const peso = parseFloat(stockVal) || 0
  if (peso <= 0) return '-'
  return `${peso.toFixed(3)} kg`
}

const formatPiezas = (stockVal, item) => {
  const peso = parseFloat(stockVal) || 0
  if (peso <= 0) return '-'
  const pzs = calcularPiezasProducto(peso, item)
  if (pzs > 0) {
    return `${pzs} pzs`
  }
  return '-'
}

const recalcularFaltantesItem = (item, siteId) => {
  if (!item.stockObjetivos) item.stockObjetivos = {}
  if (!item.faltantes) item.faltantes = {}
  if (!item.sugerencias) item.sugerencias = {}

  // Si no está permitido para esta sucursal, no se calcula ni sugiere
  if (item.permisos && item.permisos[siteId] === false) {
    item.stockObjetivos[siteId] = 0
    item.faltantes[siteId] = 0
    item.sugerencias[siteId] = 0
    return
  }

  const objVal = Math.max(0, parseFloat(item.stockObjetivos[siteId]) || 0)
  const actualVal = parseFloat(item.stocks[siteId]) || 0

  // Fórmula: (Stock objetivo - Stock actual) * 1.10. Si es < 0, entregar 0.
  const diff = objVal - actualVal
  let faltanteVal = 0
  if (diff > 0) {
    faltanteVal = parseFloat((diff * 1.10).toFixed(3))
  }

  let sugerenciaVal = Math.min(faltanteVal, item.stockLocal || 0)

  // Si la cantidad de piezas/fracciones resultantes es menor a 5, descargar (omitir sugerencia)
  const pzasFrac = calcularPiezasProducto(sugerenciaVal, item)
  const cantFinal = pzasFrac > 0 ? pzasFrac : Math.round(sugerenciaVal)
  if (cantFinal < 5) {
    sugerenciaVal = 0
  }

  item.stockObjetivos[siteId] = objVal
  item.faltantes[siteId] = faltanteVal
  item.sugerencias[siteId] = sugerenciaVal
}

// Cargar la lista de sucursales/sites disponibles desde la API WMS
const userUbicacionId = computed(() => authStore.user?.id_ubicacion || '')

// Cargar la lista de sucursales/sites disponibles desde la API WMS
const cargarSites = async () => {
  loadingSites.value = true
  try {
    const headers = {}
    if (userUbicacionId.value) {
      headers['X-Ubicacion-Id'] = String(userUbicacionId.value)
    }
    const res = await fetch(`/api/wms/sites?id_ubicacion=${userUbicacionId.value}`, { 
      headers,
      suppressGlobalError: true, 
      silentError: true 
    })
    if (res.ok) {
      const data = await res.json().catch(() => ({}))
      if (data.ok && data.sites && data.sites.length > 0) {
        availableSites.value = data.sites
        selectedSiteIds.value = data.sites.map(s => String(s.siteId))
        return
      }
    }
  } catch (err) {
    console.warn('Error al cargar sites desde API WMS:', err)
  } finally {
    loadingSites.value = false
  }

  // Fallback seguro si la API responde error (filtrando por la ubicación del usuario)
  const allFallbackSites = [
    { siteId: '184934', nombre: '03 - Italia', id_ubicacion: 1 },
    { siteId: '184939', nombre: '09 - Laprida', id_ubicacion: 1 },
    { siteId: '185346', nombre: '12 - Córdoba', id_ubicacion: 1 },
    { siteId: '185350', nombre: '16 - Ameghino', id_ubicacion: 1 },
    { siteId: '185354', nombre: '20 - Sarmiento', id_ubicacion: 1 },
    { siteId: '190463', nombre: '22 - Roca', id_ubicacion: 1 },
    { siteId: '184935', nombre: '05 - Bolívar', id_ubicacion: 2 }
  ]
  const targetUb = userUbicacionId.value ? parseInt(userUbicacionId.value, 10) : 1
  const filteredFallback = allFallbackSites.filter(s => s.id_ubicacion === targetUb)

  availableSites.value = filteredFallback.length > 0 ? filteredFallback : allFallbackSites
  selectedSiteIds.value = availableSites.value.map(s => String(s.siteId))
}

const seleccionarTodosSites = () => {
  selectedSiteIds.value = availableSites.value.map(s => String(s.siteId))
}

const deseleccionarTodosSites = () => {
  selectedSiteIds.value = []
}

const limpiarBusquedaProducto = () => {
  codigoProducto.value = ''
}

const activeSelectedSites = computed(() => {
  if (!availableSites.value || availableSites.value.length === 0) return []
  return availableSites.value.filter(s => selectedSiteIds.value.includes(String(s.siteId)))
})

const consultarStockSucursales = async () => {
  if (selectedSiteIds.value.length === 0) {
    errorMessage.value = 'Debe seleccionar al menos una sucursal en los checkboxes.'
    return
  }

  loading.value = true
  errorMessage.value = ''
  reportData.value = null

  try {
    const headers = {
      'Content-Type': 'application/json'
    }
    if (userUbicacionId.value) {
      headers['X-Ubicacion-Id'] = String(userUbicacionId.value)
    }

    const res = await fetch('/api/wms/stock-matriz-sucursales', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        siteIds: selectedSiteIds.value,
        codigoProducto: codigoProducto.value.trim(),
        id_ubicacion: userUbicacionId.value
      }),
      suppressGlobalError: true
    })

    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || `Error HTTP ${res.status} al consultar Block WMS`)
    }

    const data = await res.json()
    reportData.value = data
  } catch (err) {
    console.error('Error al consultar stock matricial por sucursales:', err)
    errorMessage.value = err.message || 'Error al conectar con el servidor backend / Block WMS.'
  } finally {
    loading.value = false
  }
}

const guardarObjetivos = async () => {
  if (!reportData.value || !reportData.value.items) return
  guardandoObjetivos.value = true
  notificacion.value = null

  try {
    const itemsToSave = []
    reportData.value.items.forEach(item => {
      activeSelectedSites.value.forEach(site => {
        if (item.permisos && item.permisos[site.siteId] === false) return
        const objVal = parseFloat(item.stockObjetivos?.[site.siteId]) || 0
        itemsToSave.push({
          site_id: String(site.siteId),
          codigo_producto: item.codigo,
          stock_objetivo: objVal
        })
      })
    })

    const res = await fetch('/api/wms/guardar-stock-objetivos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: itemsToSave })
    })

    const data = await res.json()
    if (data.ok) {
      notificacion.value = { tipo: 'success', texto: `¡Stock Objetivos guardados exitosamente (${data.count} registros)!` }
    } else {
      throw new Error(data.error || 'Error al guardar objetivos')
    }
  } catch (err) {
    notificacion.value = { tipo: 'error', texto: `Error: ${err.message}` }
  } finally {
    guardandoObjetivos.value = false
  }
}

const calcularHistorico = async () => {
  calculandoHistorico.value = true
  notificacion.value = null

  try {
    const res = await fetch('/api/wms/calcular-stock-objetivo-historico', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        siteIds: selectedSiteIds.value,
        dias: diasHistorico.value,
        factorDiasCobertura: factorCobertura.value,
        autoGuardar: true
      })
    })

    const data = await res.json()
    if (data.ok && data.resultados) {
      reportData.value.items.forEach(item => {
        activeSelectedSites.value.forEach(site => {
          const sugVal = data.resultados[site.siteId]?.[item.codigo] || 0
          if (sugVal > 0) {
            item.stockObjetivos[site.siteId] = sugVal
            recalcularFaltantesItem(item, site.siteId)
          }
        })
      })
      notificacion.value = { tipo: 'success', texto: `¡Objetivos recalculados y guardados en base al consumo de los últimos ${diasHistorico.value} días!` }
    } else {
      throw new Error(data.error || 'Error al calcular histórico')
    }
  } catch (err) {
    notificacion.value = { tipo: 'error', texto: `Error: ${err.message}` }
  } finally {
    calculandoHistorico.value = false
  }
}

const generarPedidoSucursal = async (site) => {
  if (!reportData.value || !reportData.value.items) return

  const itemsConEnvio = reportData.value.items.filter(i => {
    const sug = i.sugerencias?.[site.siteId] || 0
    if (sug <= 0) return false
    const pzas = calcularPiezasProducto(sug, i)
    const cant = pzas > 0 ? pzas : Math.round(sug)
    return cant >= 5
  }).map(i => ({
    codigo_producto: i.codigo,
    peso_sugerido: i.sugerencias[site.siteId],
    piezas_sugeridas: calcularPiezasProducto(i.sugerencias[site.siteId], i)
  }))

  if (itemsConEnvio.length === 0) {
    alert(`No hay productos con sugerencia de envío mayor a 0 para la sucursal ${site.nombre}.`)
    return
  }

  if (!confirm(`¿Desea generar la orden de pedido de reposición para ${site.nombre} con ${itemsConEnvio.length} productos?`)) {
    return
  }

  try {
    const res = await fetch('/api/wms/generar-pedido-reposicion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        siteId: site.siteId,
        sucursalNombre: site.nombre,
        items: itemsConEnvio
      })
    })

    const data = await res.json()
    if (data.ok) {
      notificacion.value = { tipo: 'success', texto: `🚚 ${data.mensaje}` }
    } else {
      throw new Error(data.error || 'Error al generar pedido de reposición')
    }
  } catch (err) {
    alert(`Error al generar pedido: ${err.message}`)
  }
}

const filteredItems = computed(() => {
  if (!reportData.value || !reportData.value.items) return []
  if (!searchTerm.value.trim()) return reportData.value.items

  const q = searchTerm.value.trim().toLowerCase()
  return reportData.value.items.filter(i => 
    String(i.codigo).toLowerCase().includes(q) ||
    String(i.nombre).toLowerCase().includes(q)
  )
})

const exportarExcel = () => {
  if (!reportData.value || !reportData.value.items || reportData.value.items.length === 0) return

  const sitesList = activeSelectedSites.value

  const rows = filteredItems.value.map(i => {
    const rowObj = {
      'Código SKU': i.codigo,
      'Nombre del Producto': i.nombre,
      'Stock CD (kg)': formatPeso(i.stockLocal),
      'Stock CD (pzs)': formatPiezas(i.stockLocal, i)
    }

    sitesList.forEach(s => {
      rowObj[`Stock Actual ${s.nombre} (kg)`] = formatPeso(i.stocks[s.siteId])
      rowObj[`Stock Actual ${s.nombre} (pzs)`] = formatPiezas(i.stocks[s.siteId], i)
      if (modoReposicion.value) {
        rowObj[`Stock Objetivo ${s.nombre} (kg)`] = `${i.stockObjetivos?.[s.siteId] || 0} kg`
        rowObj[`Faltante (+10%) ${s.nombre} (kg)`] = formatPeso(i.faltantes?.[s.siteId] || 0)
        rowObj[`Faltante (+10%) ${s.nombre} (pzs)`] = formatPiezas(i.faltantes?.[s.siteId] || 0, i)
        rowObj[`Sugerencia Envío ${s.nombre} (kg)`] = formatPeso(i.sugerencias?.[s.siteId] || 0)
        rowObj[`Sugerencia Envío ${s.nombre} (pzs)`] = formatPiezas(i.sugerencias?.[s.siteId] || 0, i)
      }
    })

    return rowObj
  })

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, modoReposicion.value ? 'Plan Reposicion' : 'Stock Sucursales')
  XLSX.writeFile(wb, `${modoReposicion.value ? 'Plan_Reposicion' : 'Stock_Sucursales'}_${new Date().toISOString().slice(0, 10)}.xlsx`)
}

onMounted(async () => {
  await cargarSites()
})
</script>

<style scoped>
.spinner {
  animation: spin 1s linear infinite;
}
@keyframes spin {
  100% { transform: rotate(360deg); }
}

.p-compact {
  padding: 0.4rem 0.6rem;
  max-width: 100%;
  margin: 0 auto;
}

.header-mode-toggle {
  display: flex;
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  border-radius: 4px;
  padding: 2px;
}

.btn-mode-toggle {
  font-size: 0.78rem;
  font-weight: 800;
  padding: 3px 10px;
  border: none;
}

.min-w-260 {
  min-width: 260px;
}

.h-32 {
  height: 32px;
}

.btn-mini {
  font-size: 0.75rem;
  padding: 3px 8px;
}

.btn-query {
  height: 32px;
  padding: 0 1rem;
}

.check-14 {
  width: 14px;
  height: 14px;
}

.sites-grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 0.35rem;
  background: var(--bg-secondary);
  padding: 0.4rem 0.6rem;
  border: 1.5px solid var(--bevel-dark);
  max-height: 120px;
  overflow-y: auto;
  border-radius: 4px;
}

.site-checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  color: var(--text-primary);
  user-select: none;
}

.tool-panel-reposicion {
  border: 1.5px solid #0284c7;
  background: rgba(56, 189, 248, 0.12);
}

.btn-icon-plain {
  background: none;
  border: none;
  cursor: pointer;
  color: inherit;
}

.loading-panel {
  background: var(--bg-window);
  border: 1.5px solid var(--bevel-dark);
}

.w-220 {
  width: 220px;
}

.h-28 {
  height: 28px;
}

.matrix-table-container {
  border: 1.5px solid var(--bevel-dark);
  background: var(--bg-window);
  overflow-x: auto;
  max-height: calc(100vh - 230px);
}

.reposicion-table-container {
  border: 1.5px solid var(--bevel-dark);
  background: var(--bg-window);
  overflow-x: auto;
  max-height: calc(100vh - 270px);
}

.table-full {
  width: 100%;
  border-collapse: collapse;
}

.sticky-head-10 {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--bg-secondary);
}

.th-top-row {
  font-size: 0.76rem;
  text-transform: uppercase;
}

.th-sub-row {
  font-size: 0.7rem;
  text-transform: uppercase;
  background: var(--bg-secondary);
}

.th-cell-matrix {
  padding: 0.4rem 0.6rem;
}

.w-85 { width: 85px; }
.min-w-200 { min-width: 200px; }
.min-w-180 { min-width: 180px; }
.min-w-85 { min-width: 85px; }
.min-w-80 { min-width: 80px; }
.min-w-75 { min-width: 75px; }

.th-cd-header {
  padding: 0.4rem 0.6rem;
  text-align: center;
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border-right: 2px solid var(--bevel-dark);
}

.th-cd-sub {
  padding: 0.25rem 0.4rem;
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
}

.th-site-header {
  padding: 0.4rem 0.6rem;
}

.th-site-header-group {
  padding: 0.4rem 0.6rem;
  background: var(--bg-secondary);
}

.th-site-sub {
  padding: 0.25rem 0.4rem;
}

.border-right-bevel {
  border-right: 1px solid var(--bevel-dark);
}

.border-right-strong {
  border-right: 2px solid var(--bevel-dark);
}

.border-left-strong {
  border-left: 2px solid var(--bevel-dark);
}

.border-x-strong {
  border-left: 2px solid var(--bevel-dark);
  border-right: 2px solid var(--bevel-dark);
}

.border-bottom-bevel-strong {
  border-bottom: 1.5px solid var(--bevel-dark);
}

.matrix-row:hover {
  background-color: var(--bg-secondary) !important;
}

.td-code {
  padding: 0.35rem 0.6rem;
}

.td-name {
  padding: 0.35rem 0.6rem;
}

.td-cd-val {
  padding: 0.35rem 0.5rem;
  background: rgba(224, 242, 254, 0.08);
  color: var(--text-muted);
}
.td-cd-val.has-stock {
  color: #0284c7;
}

.td-site-val {
  padding: 0.35rem 0.5rem;
  color: var(--text-muted);
  opacity: 0.45;
}
.td-site-val.has-stock {
  color: #16a34a;
  opacity: 1;
}

.td-actual-kg,
.td-actual-pzs {
  padding: 0.35rem 0.4rem;
  color: var(--text-muted);
}
.td-actual-kg.has-stock,
.td-actual-pzs.has-stock {
  color: var(--text-primary);
}

.td-input-obj {
  padding: 0.25rem 0.4rem;
}

.input-stock-objetivo {
  width: 75px;
  height: 26px;
  border-radius: 3px;
  border: 1px solid var(--accent-primary);
  background: var(--bg-window);
  color: var(--text-primary);
  transition: all 0.2s ease;
}
.input-stock-objetivo.is-disabled {
  background: var(--bg-tertiary);
  color: var(--text-muted);
  border-color: var(--bevel-dark);
  cursor: not-allowed;
}

.td-faltante-kg,
.td-faltante-pzs {
  padding: 0.35rem 0.4rem;
  color: var(--text-muted);
}
.td-faltante-kg.has-faltante,
.td-faltante-pzs.has-faltante {
  color: #d97706;
}

.td-sugerido-kg,
.td-sugerido-pzs {
  padding: 0.35rem 0.4rem;
  color: var(--text-muted);
  background: transparent;
}
.td-sugerido-kg.has-sugerido,
.td-sugerido-pzs.has-sugerido {
  background: rgba(34, 197, 94, 0.12);
  color: #15803d;
}

.btn-pedir {
  font-size: 0.7rem;
  padding: 2px 6px;
}

.placeholder-card {
  border: 1.5px solid var(--bevel-dark);
  background: var(--bg-window);
}

.icon-placeholder {
  font-size: 2.2rem;
  opacity: 0.5;
}
</style>
