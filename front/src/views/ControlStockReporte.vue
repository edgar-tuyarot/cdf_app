<template>
  <div class="page-container animate-fade">

    <!-- HEADER PRINCIPAL -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">Control de Existencias en Sucursales</h2>
        <p class="page-description">
          Consulta de productos sin stock por sucursal y matriz comparativa general de disponibilidad.
        </p>
      </div>

      <!-- BOTONES DE ACCIÓN -->
      <div class="d-flex items-center gap-2 flex-wrap">
        <button 
          v-if="vistaActiva === 'sucursal'" 
          class="btn btn-secondary btn-sm" 
          @click="fetchSucursalSinStock" 
          :disabled="loadingSucursal || !selectedSucursalId"
        >
          <i class="ph ph-arrows-clockwise" :class="{ 'spinner': loadingSucursal }"></i>
          Actualizar
        </button>

        <button 
          v-if="vistaActiva === 'matriz'" 
          class="btn btn-secondary btn-sm" 
          @click="fetchMatriz" 
          :disabled="loadingMatriz"
        >
          <i class="ph ph-arrows-clockwise" :class="{ 'spinner': loadingMatriz }"></i>
          Actualizar Matriz
        </button>

        <button 
          v-if="vistaActiva === 'matriz'" 
          class="btn btn-secondary btn-sm"
          @click="exportarMatrizExcel"
          :disabled="loadingMatriz || matrizProductosFiltrados.length === 0"
        >
          <i class="ph ph-file-xls"></i> Exportar Excel
        </button>

        <button 
          v-if="vistaActiva === 'historial'" 
          class="btn btn-secondary btn-sm" 
          @click="fetchHistorial" 
          :disabled="loadingHistorial"
        >
          <i class="ph ph-arrows-clockwise" :class="{ 'spinner': loadingHistorial }"></i>
          Actualizar Historial
        </button>

        <button 
          v-if="vistaActiva === 'historial'" 
          class="btn btn-secondary btn-sm"
          @click="exportarHistorialExcel"
          :disabled="loadingHistorial || historialFiltrado.length === 0"
        >
          <i class="ph ph-file-xls"></i> Exportar Excel
        </button>
      </div>
    </div>

    <!-- TABS DE NAVEGACIÓN ENTRE VISTAS -->
    <div class="tabs-nav-bar mb-3">
      <button 
        class="tab-nav-btn" 
        :class="{ active: vistaActiva === 'sucursal' }" 
        @click="cambiarVista('sucursal')"
      >
        Por Sucursal
      </button>

      <button 
        class="tab-nav-btn" 
        :class="{ active: vistaActiva === 'matriz' }" 
        @click="cambiarVista('matriz')"
      >
        Matriz Comparativa de Sucursales
      </button>

      <button 
        class="tab-nav-btn" 
        :class="{ active: vistaActiva === 'historial' }" 
        @click="cambiarVista('historial')"
      >
        Historial de Registros
      </button>
    </div>

    <!-- ============================================================
         VISTA 1: POR SUCURSAL (PRODUCTOS SIN STOCK / QUIEBRES)
         ============================================================ -->
    <div v-if="vistaActiva === 'sucursal'">

      <!-- SELECTOR DE SUCURSAL Y BUSCADOR -->
      <div class="card mb-3 p-3">
        <div class="filter-row-sucursal">
          <div class="select-col">
            <label class="form-label">Sucursal</label>
            <select 
              v-model="selectedSucursalId" 
              @change="fetchSucursalSinStock" 
              class="form-control"
              :disabled="loadingSucursales || loadingSucursal"
            >
              <option value="" disabled>-- Elige una sucursal --</option>
              <option v-for="suc in listaSucursales" :key="suc.id" :value="suc.id">
                {{ suc.sucursal }} {{ suc.numero ? `(#${suc.numero})` : '' }}
              </option>
            </select>
          </div>

          <div class="search-col" v-if="selectedSucursalId && dataSucursal?.relevamiento">
            <label class="form-label">Filtrar productos</label>
            <div class="search-input-wrap">
              <input 
                type="text" 
                v-model="busquedaSucursal" 
                placeholder="Buscar por nombre, código u observación..."
                class="form-control"
              />
              <button v-if="busquedaSucursal" class="clear-btn" @click="busquedaSucursal = ''">✕</button>
            </div>
          </div>

          <!-- FILTRO DE ESTADO DE PRODUCTO -->
          <div class="filter-type-col" v-if="selectedSucursalId && dataSucursal?.relevamiento">
            <label class="form-label">Mostrar</label>
            <div class="btn-group-toggle">
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroVerSucursal === 'sin_stock' }" 
                @click="filtroVerSucursal = 'sin_stock'"
              >
                Sin Stock ({{ dataSucursal?.totalSinStock || 0 }})
              </button>
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroVerSucursal === 'con_stock' }" 
                @click="filtroVerSucursal = 'con_stock'"
              >
                Con Stock ({{ dataSucursal?.totalConStock || 0 }})
              </button>
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroVerSucursal === 'todos' }" 
                @click="filtroVerSucursal = 'todos'"
              >
                Todos ({{ dataSucursal?.totalProductos || 0 }})
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- SPINNER CARGANDO SUCURSAL -->
      <div v-if="loadingSucursal" class="card p-4 text-center text-muted">
        Consultando existencias de la sucursal...
      </div>

      <!-- ESTADO: SUCURSAL SIN RELEVAMIENTO REGISTRADO -->
      <div v-else-if="selectedSucursalId && (!dataSucursal || !dataSucursal.relevamiento)" class="card p-4 text-center">
        <p class="mb-2">
          Sin control de stock registrado para <strong>{{ getNombreSucursal(selectedSucursalId) }}</strong>.
        </p>
        <router-link to="/control-stock-mobile" class="btn btn-primary btn-sm">
          Ir a Control Móvil
        </router-link>
      </div>

      <!-- ESTADO: SUCURSAL CON RELEVAMIENTO -->
      <div v-else-if="selectedSucursalId && dataSucursal?.relevamiento">
        
        <!-- BARRA RESUMEN MINIMALISTA -->
        <div class="summary-strip mb-3">
          <div class="summary-item">
            <span class="summary-label">Sucursal:</span>
            <span class="summary-val">{{ sucursalActualNombre }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Último Control:</span>
            <span class="summary-val">{{ formatFecha(dataSucursal.relevamiento.fecha) }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Auditor:</span>
            <span class="summary-val">{{ dataSucursal.relevamiento.responsable }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Sin Stock:</span>
            <span class="summary-val">{{ dataSucursal.totalSinStock }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Con Stock:</span>
            <span class="summary-val">{{ dataSucursal.totalConStock }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Disponibilidad:</span>
            <span class="summary-val">{{ porcentajeDisponibilidad }}% ({{ dataSucursal.totalConStock }}/{{ dataSucursal.totalProductos }})</span>
          </div>
        </div>

        <!-- TABLA MINIMALISTA DE PRODUCTOS DE LA SUCURSAL -->
        <div class="table-container">
          <table class="minimal-table">
            <thead>
              <tr>
                <th style="width: 110px;" class="th-sortable" @click="toggleSortSucursal('codigo')">
                  Código <span class="sort-indicator">{{ getSortIconSucursal('codigo') }}</span>
                </th>
                <th class="th-sortable" @click="toggleSortSucursal('nombre')">
                  Producto <span class="sort-indicator">{{ getSortIconSucursal('nombre') }}</span>
                </th>
                <th style="width: 100px; text-align: center;" class="th-sortable" @click="toggleSortSucursal('estado')">
                  Si / No <span class="sort-indicator">{{ getSortIconSucursal('estado') }}</span>
                </th>
                <th class="th-sortable" @click="toggleSortSucursal('otros')">
                  Otros <span class="sort-indicator">{{ getSortIconSucursal('otros') }}</span>
                </th>
                <th style="width: 150px;" class="th-sortable" @click="toggleSortSucursal('fecha')">
                  Fecha <span class="sort-indicator">{{ getSortIconSucursal('fecha') }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="productosSucursalFiltrados.length === 0">
                <td colspan="5" class="text-center py-4 text-muted">
                  No se encontraron productos con el filtro aplicado.
                </td>
              </tr>
              <tr 
                v-for="p in productosSucursalFiltrados" 
                :key="p.codigo"
              >
                <td class="text-mono">{{ p.codigo }}</td>
                <td>{{ p.nombre }}</td>
                <td class="text-center">
                  <span v-if="p.tiene_stock === true" class="sym-ok">Si</span>
                  <span v-else-if="p.tiene_stock === false" class="sym-fail">No</span>
                </td>
                <td class="text-muted">{{ p.otros || '' }}</td>
                <td class="text-muted text-xs">
                  {{ dataSucursal.relevamiento.fecha_ddmmyyyy || formatFechaDDMMYYYY(dataSucursal.relevamiento.fecha) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

      </div>

      <!-- ESTADO INICIAL: SELECCIONAR SUCURSAL -->
      <div v-else class="card p-4 text-center text-muted">
        Selecciona una sucursal en el desplegable superior para consultar sus existencias.
      </div>

    </div>

    <!-- ============================================================
         VISTA 2: MATRIZ COMPARATIVA GENERAL (COLUMNAS = SUCURSALES, FILAS = PRODUCTOS)
         ============================================================ -->
    <div v-else-if="vistaActiva === 'matriz'">

      <!-- BARRA DE FILTROS DE MATRIZ -->
      <div class="card mb-3 p-3">
        <div class="filter-row-matriz">
          <div class="search-col-matriz">
            <label class="form-label">Buscar en catálogo</label>
            <div class="search-input-wrap">
              <input 
                type="text" 
                v-model="busquedaMatriz" 
                placeholder="Buscar por nombre o código de producto..."
                class="form-control"
              />
              <button v-if="busquedaMatriz" class="clear-btn" @click="busquedaMatriz = ''">✕</button>
            </div>
          </div>

          <div class="filter-option-col">
            <label class="form-label">Filtrar filas</label>
            <div class="btn-group-toggle">
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroFilasMatriz === 'todos' }" 
                @click="filtroFilasMatriz = 'todos'"
              >
                Todos ({{ matrizProductos.length }})
              </button>
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroFilasMatriz === 'con_quiebres' }" 
                @click="filtroFilasMatriz = 'con_quiebres'"
              >
                Con Quiebres (No)
              </button>
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroFilasMatriz === 'full_stock' }" 
                @click="filtroFilasMatriz = 'full_stock'"
              >
                Stock Completo (Si)
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- SPINNER MATRIZ -->
      <div v-if="loadingMatriz" class="card p-4 text-center text-muted">
        Generando matriz de existencias de todas las sucursales...
      </div>

      <!-- TABLA CRUZADA MATRIZ MINIMALISTA -->
      <div v-else>
        <div class="summary-strip mb-2 justify-between">
          <div class="text-xs text-muted">
            Mostrando <strong>{{ matrizProductosFiltrados.length }}</strong> productos en <strong>{{ matrizSucursales.length }}</strong> sucursales
          </div>
          <div class="legend-inline text-xs text-muted">
            <span><strong class="sym-ok">Si</strong> Con Stock</span>
            <span><strong class="sym-fail">No</strong> Sin Stock</span>
          </div>
        </div>

        <div class="table-container matrix-container">
          <table class="minimal-table matrix-table">
            <thead>
              <tr>
                <th class="col-sticky-code th-sortable" @click="toggleSortMatriz('codigo')">
                  Código <span class="sort-indicator">{{ getSortIconMatriz('codigo') }}</span>
                </th>
                <th class="col-sticky-name th-sortable" @click="toggleSortMatriz('nombre')">
                  Producto <span class="sort-indicator">{{ getSortIconMatriz('nombre') }}</span>
                </th>
                <!-- COLUMNAS: CADA SUCURSAL -->
                <th 
                  v-for="suc in matrizSucursales" 
                  :key="suc.id"
                  class="th-sucursal-col th-sortable"
                  @click="toggleSortMatriz(`suc_${suc.id}`)"
                  :title="suc.ultimoRelevamiento ? `Último control: ${formatFecha(suc.ultimoRelevamiento.fecha)} por ${suc.ultimoRelevamiento.responsable}` : 'Sin control registrado'"
                >
                  <div class="th-suc-name">
                    {{ suc.nombre }}
                    <span class="sort-indicator">{{ getSortIconMatriz(`suc_${suc.id}`) }}</span>
                  </div>
                  <div class="th-suc-sub" v-if="suc.ultimoRelevamiento">
                    {{ formatFechaCorta(suc.ultimoRelevamiento.fecha) }}
                  </div>
                </th>
                <!-- COLUMNA RESUMEN -->
                <th class="th-resumen-col th-sortable" @click="toggleSortMatriz('disp')">
                  Disp. <span class="sort-indicator">{{ getSortIconMatriz('disp') }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="matrizProductosFiltrados.length === 0">
                <td :colspan="matrizSucursales.length + 3" class="text-center py-4 text-muted">
                  No se encontraron productos con el filtro aplicado.
                </td>
              </tr>
              <tr 
                v-for="prod in matrizProductosFiltrados" 
                :key="prod.codigo"
              >
                <!-- CÓDIGO (STICKY) -->
                <td class="col-sticky-code text-mono">{{ prod.codigo }}</td>

                <!-- NOMBRE (STICKY) -->
                <td class="col-sticky-name" :title="prod.nombre">
                  {{ prod.nombre }}
                </td>

                <!-- CELDAS: ESTADO POR SUCURSAL -->
                <td 
                  v-for="suc in matrizSucursales" 
                  :key="suc.id"
                  class="td-matrix-cell"
                  :title="prod.sucursales[suc.id]?.otros ? `Motivo: ${prod.sucursales[suc.id].otros}` : ''"
                >
                  <span 
                    v-if="prod.sucursales[suc.id]?.habilitado && prod.sucursales[suc.id]?.tiene_stock === true"
                    class="sym-ok"
                  >Si</span>

                  <span 
                    v-else-if="prod.sucursales[suc.id]?.habilitado && prod.sucursales[suc.id]?.tiene_stock === false"
                    class="sym-fail"
                  >No</span>
                </td>

                <!-- COLUMNA RESUMEN -->
                <td class="td-resumen-cell text-mono">
                  {{ prod.totalConStock }}/{{ prod.totalConStock + prod.totalSinStock }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>

    <!-- ============================================================
         VISTA 3: HISTORIAL COMPLETO DE REGISTROS
         id | nombre | sucursal | producto | si o no | otros | fecha (dd-mm-yyyy)
         ============================================================ -->
    <div v-else-if="vistaActiva === 'historial'">

      <!-- FILTROS DEL HISTORIAL -->
      <div class="card mb-3 p-3">
        <div class="filter-row-sucursal">
          <div class="select-col">
            <label class="form-label">Filtrar por Sucursal</label>
            <select v-model="filtroSucursalHistorial" class="form-control">
              <option value="">Todas las sucursales</option>
              <option v-for="suc in listaSucursales" :key="suc.id" :value="suc.sucursal">
                {{ suc.sucursal }}
              </option>
            </select>
          </div>

          <div class="search-col">
            <label class="form-label">Buscar en historial</label>
            <div class="search-input-wrap">
              <input 
                type="text" 
                v-model="busquedaHistorial" 
                placeholder="Buscar por nombre, producto, otros o fecha (dd-mm-yyyy)..."
                class="form-control"
              />
              <button v-if="busquedaHistorial" class="clear-btn" @click="busquedaHistorial = ''">✕</button>
            </div>
          </div>

          <div class="filter-type-col">
            <label class="form-label">Estado</label>
            <div class="btn-group-toggle">
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroEstadoHistorial === 'todos' }" 
                @click="filtroEstadoHistorial = 'todos'"
              >
                Todos
              </button>
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroEstadoHistorial === 'Si' }" 
                @click="filtroEstadoHistorial = 'Si'"
              >
                Si
              </button>
              <button 
                class="btn-toggle-option" 
                :class="{ active: filtroEstadoHistorial === 'No' }" 
                @click="filtroEstadoHistorial = 'No'"
              >
                No
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- SPINNER HISTORIAL -->
      <div v-if="loadingHistorial" class="card p-4 text-center text-muted">
        Cargando historial completo de registros...
      </div>

      <!-- TABLA DE HISTORIAL COMPLETO -->
      <div v-else>
        <div class="summary-strip mb-2 justify-between">
          <div class="text-xs text-muted">
            Total de registros mostrados: <strong>{{ historialFiltrado.length }}</strong>
          </div>
        </div>

        <div class="table-container">
          <table class="minimal-table">
            <thead>
              <tr>
                <th style="width: 70px;" class="th-sortable" @click="toggleSortHistorial('id')">
                  ID <span class="sort-indicator">{{ getSortIconHistorial('id') }}</span>
                </th>
                <th style="width: 150px;" class="th-sortable" @click="toggleSortHistorial('nombre')">
                  Nombre <span class="sort-indicator">{{ getSortIconHistorial('nombre') }}</span>
                </th>
                <th style="width: 160px;" class="th-sortable" @click="toggleSortHistorial('sucursal')">
                  Sucursal <span class="sort-indicator">{{ getSortIconHistorial('sucursal') }}</span>
                </th>
                <th class="th-sortable" @click="toggleSortHistorial('producto')">
                  Producto <span class="sort-indicator">{{ getSortIconHistorial('producto') }}</span>
                </th>
                <th style="width: 90px; text-align: center;" class="th-sortable" @click="toggleSortHistorial('si_o_no')">
                  Si o No <span class="sort-indicator">{{ getSortIconHistorial('si_o_no') }}</span>
                </th>
                <th class="th-sortable" @click="toggleSortHistorial('otros')">
                  Otros <span class="sort-indicator">{{ getSortIconHistorial('otros') }}</span>
                </th>
                <th style="width: 120px;" class="th-sortable" @click="toggleSortHistorial('fecha')">
                  Fecha <span class="sort-indicator">{{ getSortIconHistorial('fecha') }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-if="historialFiltrado.length === 0">
                <td colspan="7" class="text-center py-4 text-muted">
                  No se encontraron registros en el historial.
                </td>
              </tr>
              <tr v-for="reg in historialFiltrado" :key="reg.id">
                <td class="text-mono">{{ reg.id }}</td>
                <td>{{ reg.nombre }}</td>
                <td>{{ reg.sucursal }}</td>
                <td>{{ reg.producto }}</td>
                <td class="text-center">
                  <span v-if="reg.si_o_no === 'Si'" class="sym-ok">Si</span>
                  <span v-else-if="reg.si_o_no === 'No'" class="sym-fail">No</span>
                </td>
                <td class="text-muted">{{ reg.otros || '' }}</td>
                <td class="text-mono">{{ reg.fecha }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import * as XLSX from 'xlsx';

// Estado de vista
const vistaActiva = ref('sucursal'); // 'sucursal' | 'matriz' | 'historial'

// Listado de sucursales para el select
const listaSucursales = ref([]);
const loadingSucursales = ref(false);

// Datos de vista 1: Por Sucursal
const selectedSucursalId = ref('');
const loadingSucursal = ref(false);
const dataSucursal = ref(null);
const busquedaSucursal = ref('');
const filtroVerSucursal = ref('sin_stock'); // 'sin_stock' | 'con_stock' | 'todos'
const sortSucursalCol = ref('nombre'); // 'codigo' | 'nombre' | 'estado' | 'otros' | 'fecha'
const sortSucursalDir = ref('asc'); // 'asc' | 'desc'

// Datos de vista 2: Matriz Multi-Sucursal
const loadingMatriz = ref(false);
const matrizSucursales = ref([]);
const matrizProductos = ref([]);
const busquedaMatriz = ref('');
const filtroFilasMatriz = ref('todos'); // 'todos' | 'con_quiebres' | 'full_stock'
const sortMatrizCol = ref('nombre'); // 'codigo' | 'nombre' | 'disp' | 'suc_<id>'
const sortMatrizDir = ref('asc'); // 'asc' | 'desc'

// Datos de vista 3: Historial Completo de Registros
const loadingHistorial = ref(false);
const registrosHistorial = ref([]);
const filtroSucursalHistorial = ref('');
const busquedaHistorial = ref('');
const filtroEstadoHistorial = ref('todos'); // 'todos' | 'Si' | 'No'
const sortHistorialCol = ref('id'); // 'id' | 'nombre' | 'sucursal' | 'producto' | 'si_o_no' | 'otros' | 'fecha'
const sortHistorialDir = ref('desc'); // 'asc' | 'desc'

onMounted(async () => {
  await cargarSucursales();
});

// Cargar sucursales para el desplegable
const cargarSucursales = async () => {
  loadingSucursales.value = true;
  try {
    const res = await fetch('/api/sucursales');
    if (res.ok) {
      listaSucursales.value = await res.json();
      if (listaSucursales.value.length > 0) {
        selectedSucursalId.value = listaSucursales.value[0].id;
        await fetchSucursalSinStock();
      }
    }
  } catch (error) {
    console.error('Error al cargar sucursales:', error);
  } finally {
    loadingSucursales.value = false;
  }
};

// Cambiar pestaña
const cambiarVista = async (vista) => {
  vistaActiva.value = vista;
  if (vista === 'matriz' && matrizProductos.value.length === 0) {
    await fetchMatriz();
  } else if (vista === 'historial' && registrosHistorial.value.length === 0) {
    await fetchHistorial();
  }
};

// Consultar existencias / sin stock de la sucursal seleccionada
const fetchSucursalSinStock = async () => {
  if (!selectedSucursalId.value) return;
  loadingSucursal.value = true;
  try {
    const res = await fetch(`/api/relevamiento-stock/sin-stock/${selectedSucursalId.value}`);
    if (res.ok) {
      dataSucursal.value = await res.json();
    } else {
      dataSucursal.value = null;
    }
  } catch (error) {
    console.error('Error al consultar productos sin stock:', error);
    dataSucursal.value = null;
  } finally {
    loadingSucursal.value = false;
  }
};

// Consultar matriz multi-sucursal
const fetchMatriz = async () => {
  loadingMatriz.value = true;
  try {
    const res = await fetch('/api/relevamiento-stock/matriz');
    if (res.ok) {
      const data = await res.json();
      matrizSucursales.value = data.sucursales || [];
      matrizProductos.value = data.productos || [];
    }
  } catch (error) {
    console.error('Error al cargar matriz de existencias:', error);
  } finally {
    loadingMatriz.value = false;
  }
};

// Consultar historial completo de registros
const fetchHistorial = async () => {
  loadingHistorial.value = true;
  try {
    const res = await fetch('/api/relevamiento-stock/historial?limit=5000');
    if (res.ok) {
      registrosHistorial.value = await res.json();
    }
  } catch (error) {
    console.error('Error al cargar historial de registros:', error);
  } finally {
    loadingHistorial.value = false;
  }
};

// Nombre de la sucursal seleccionada
const sucursalActualNombre = computed(() => {
  const suc = listaSucursales.value.find(s => s.id === Number(selectedSucursalId.value));
  return suc ? suc.sucursal : 'Sucursal';
});

const getNombreSucursal = (id) => {
  const suc = listaSucursales.value.find(s => s.id === Number(id));
  return suc ? suc.sucursal : `Sucursal #${id}`;
};

// Porcentaje de disponibilidad
const porcentajeDisponibilidad = computed(() => {
  if (!dataSucursal.value || !dataSucursal.value.totalProductos) return 0;
  const tot = dataSucursal.value.totalProductos;
  const con = dataSucursal.value.totalConStock;
  return Math.round((con / tot) * 100);
});

// Ordenamiento vista Por Sucursal
const toggleSortSucursal = (col) => {
  if (sortSucursalCol.value === col) {
    sortSucursalDir.value = sortSucursalDir.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortSucursalCol.value = col;
    sortSucursalDir.value = 'asc';
  }
};

const getSortIconSucursal = (col) => {
  if (sortSucursalCol.value !== col) return '↕';
  return sortSucursalDir.value === 'asc' ? '▲' : '▼';
};

// Filtrado y ordenamiento reactivo de productos para la vista por sucursal
const productosSucursalFiltrados = computed(() => {
  if (!dataSucursal.value) return [];
  
  let list = [];
  if (filtroVerSucursal.value === 'sin_stock') {
    list = [...(dataSucursal.value.productosSinStock || [])];
  } else if (filtroVerSucursal.value === 'con_stock') {
    list = [...(dataSucursal.value.productosConStock || [])];
  } else {
    list = [
      ...(dataSucursal.value.productosSinStock || []),
      ...(dataSucursal.value.productosConStock || [])
    ];
  }

  // Excluir preventivamente productos que empiecen por "yogu"
  list = list.filter(p => !String(p.nombre || '').trim().toLowerCase().startsWith('yogu'));

  const q = busquedaSucursal.value.trim().toLowerCase();
  if (q) {
    list = list.filter(p => 
      (p.nombre && p.nombre.toLowerCase().includes(q)) ||
      (p.codigo && p.codigo.toLowerCase().includes(q)) ||
      (p.otros && p.otros.toLowerCase().includes(q))
    );
  }

  const dir = sortSucursalDir.value === 'asc' ? 1 : -1;
  const col = sortSucursalCol.value;

  list.sort((a, b) => {
    if (col === 'codigo') {
      return String(a.codigo || '').localeCompare(String(b.codigo || ''), undefined, { numeric: true }) * dir;
    }
    if (col === 'nombre') {
      return String(a.nombre || '').localeCompare(String(b.nombre || '')) * dir;
    }
    if (col === 'otros') {
      return String(a.otros || '').localeCompare(String(b.otros || '')) * dir;
    }
    if (col === 'estado') {
      const valA = a.tiene_stock === true ? 1 : a.tiene_stock === false ? 0 : -1;
      const valB = b.tiene_stock === true ? 1 : b.tiene_stock === false ? 0 : -1;
      if (valA !== valB) return (valA - valB) * dir;
      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    }
    return 0;
  });

  return list;
});

// Ordenamiento vista Matriz
const toggleSortMatriz = (col) => {
  if (sortMatrizCol.value === col) {
    sortMatrizDir.value = sortMatrizDir.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortMatrizCol.value = col;
    sortMatrizDir.value = 'asc';
  }
};

const getSortIconMatriz = (col) => {
  if (sortMatrizCol.value !== col) return '↕';
  return sortMatrizDir.value === 'asc' ? '▲' : '▼';
};

// Filtrado y ordenamiento reactivo de la matriz
const matrizProductosFiltrados = computed(() => {
  let list = matrizProductos.value.filter(
    p => !String(p.nombre || '').trim().toLowerCase().startsWith('yogu')
  );

  if (filtroFilasMatriz.value === 'con_quiebres') {
    list = list.filter(p => p.totalSinStock > 0);
  } else if (filtroFilasMatriz.value === 'full_stock') {
    list = list.filter(p => p.totalSinStock === 0 && p.totalConStock > 0);
  }

  const q = busquedaMatriz.value.trim().toLowerCase();
  if (q) {
    list = list.filter(p => 
      (p.nombre && p.nombre.toLowerCase().includes(q)) ||
      (p.codigo && p.codigo.toLowerCase().includes(q))
    );
  }

  const dir = sortMatrizDir.value === 'asc' ? 1 : -1;
  const col = sortMatrizCol.value;

  list.sort((a, b) => {
    if (col === 'codigo') {
      return String(a.codigo || '').localeCompare(String(b.codigo || ''), undefined, { numeric: true }) * dir;
    }
    if (col === 'nombre') {
      return String(a.nombre || '').localeCompare(String(b.nombre || '')) * dir;
    }
    if (col === 'disp') {
      const totA = a.totalConStock + a.totalSinStock;
      const totB = b.totalConStock + b.totalSinStock;
      const ratioA = totA > 0 ? a.totalConStock / totA : -1;
      const ratioB = totB > 0 ? b.totalConStock / totB : -1;
      if (ratioA !== ratioB) return (ratioA - ratioB) * dir;
      return (a.totalConStock - b.totalConStock) * dir;
    }
    if (col.startsWith('suc_')) {
      const sucId = col.replace('suc_', '');
      const infoA = a.sucursales?.[sucId];
      const infoB = b.sucursales?.[sucId];

      const hasValA = infoA?.habilitado && (infoA?.tiene_stock === true || infoA?.tiene_stock === false);
      const hasValB = infoB?.habilitado && (infoB?.tiene_stock === true || infoB?.tiene_stock === false);

      // Las celdas vacías siempre quedan al final
      if (hasValA && !hasValB) return -1;
      if (!hasValA && hasValB) return 1;
      if (!hasValA && !hasValB) {
        return String(a.nombre || '').localeCompare(String(b.nombre || ''));
      }

      // Entre Si (1) y No (0)
      const valA = infoA.tiene_stock ? 1 : 0;
      const valB = infoB.tiene_stock ? 1 : 0;
      if (valA !== valB) return (valA - valB) * dir;
      return String(a.nombre || '').localeCompare(String(b.nombre || ''));
    }
    return 0;
  });

  return list;
});

// Ordenamiento vista Historial
const toggleSortHistorial = (col) => {
  if (sortHistorialCol.value === col) {
    sortHistorialDir.value = sortHistorialDir.value === 'asc' ? 'desc' : 'asc';
  } else {
    sortHistorialCol.value = col;
    sortHistorialDir.value = 'asc';
  }
};

const getSortIconHistorial = (col) => {
  if (sortHistorialCol.value !== col) return '↕';
  return sortHistorialDir.value === 'asc' ? '▲' : '▼';
};

// Filtrado y ordenamiento del Historial Completo
const historialFiltrado = computed(() => {
  let list = registrosHistorial.value.filter(
    r => !String(r.producto || '').trim().toLowerCase().startsWith('yogu')
  );

  if (filtroSucursalHistorial.value) {
    list = list.filter(r => r.sucursal === filtroSucursalHistorial.value);
  }

  if (filtroEstadoHistorial.value !== 'todos') {
    list = list.filter(r => r.si_o_no === filtroEstadoHistorial.value);
  }

  const q = busquedaHistorial.value.trim().toLowerCase();
  if (q) {
    list = list.filter(r =>
      (r.nombre && r.nombre.toLowerCase().includes(q)) ||
      (r.sucursal && r.sucursal.toLowerCase().includes(q)) ||
      (r.producto && r.producto.toLowerCase().includes(q)) ||
      (r.otros && r.otros.toLowerCase().includes(q)) ||
      (r.fecha && r.fecha.toLowerCase().includes(q))
    );
  }

  const dir = sortHistorialDir.value === 'asc' ? 1 : -1;
  const col = sortHistorialCol.value;

  list.sort((a, b) => {
    if (col === 'id') {
      return ((Number(a.id) || 0) - (Number(b.id) || 0)) * dir;
    }
    return String(a[col] || '').localeCompare(String(b[col] || ''), undefined, { numeric: true }) * dir;
  });

  return list;
});

// Exportar Matriz a Excel
const exportarMatrizExcel = () => {
  if (!matrizProductosFiltrados.value || matrizProductosFiltrados.value.length === 0) return;

  const filasExcel = matrizProductosFiltrados.value.map(prod => {
    const row = {
      'Código': prod.codigo,
      'Producto': prod.nombre
    };

    matrizSucursales.value.forEach(suc => {
      const sucInfo = prod.sucursales[suc.id];
      if (sucInfo?.habilitado && sucInfo.tiene_stock === true) {
        row[suc.nombre] = 'Si';
      } else if (sucInfo?.habilitado && sucInfo.tiene_stock === false) {
        row[suc.nombre] = 'No';
      } else {
        row[suc.nombre] = '';
      }
    });

    row['Disponibilidad'] = `${prod.totalConStock}/${prod.totalConStock + prod.totalSinStock}`;
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(filasExcel);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Matriz_Existencias');

  const fechaHoy = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `Matriz_Existencias_Sucursales_${fechaHoy}.xlsx`);
};

// Exportar Historial a Excel
const exportarHistorialExcel = () => {
  if (!historialFiltrado.value || historialFiltrado.value.length === 0) return;

  const filasExcel = historialFiltrado.value.map(r => ({
    'ID': r.id,
    'Nombre': r.nombre,
    'Sucursal': r.sucursal,
    'Producto': r.producto,
    'Si o No': r.si_o_no,
    'Otros': r.otros || '',
    'Fecha': r.fecha
  }));

  const ws = XLSX.utils.json_to_sheet(filasExcel);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Historial_Control_Stock');

  const fechaHoy = new Date().toISOString().split('T')[0];
  XLSX.writeFile(wb, `Historial_Control_Stock_${fechaHoy}.xlsx`);
};

// Formato de fechas
const formatFecha = (str) => {
  if (!str) return '-';
  const d = new Date(str);
  return d.toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const formatFechaDDMMYYYY = (str) => {
  if (!str) return '-';
  const d = new Date(str);
  if (isNaN(d.getTime())) return str;
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
};

const formatFechaCorta = (str) => {
  if (!str) return '';
  const d = new Date(str);
  return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
</script>

<style scoped>
.page-container {
  padding: 1rem 1.25rem;
  max-width: 1440px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.page-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
}

.page-description {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin: 2px 0 0 0;
}

/* TABS DE NAVEGACIÓN SUPERIOR */
.tabs-nav-bar {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border-color);
}

.tab-nav-btn {
  background: transparent;
  border: 1px solid transparent;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  padding: 6px 14px;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.tab-nav-btn:hover {
  color: var(--text-primary);
}

.tab-nav-btn.active {
  color: var(--text-primary);
  border-bottom-color: var(--accent-primary);
}

/* FILTROS */
.filter-row-sucursal,
.filter-row-matriz {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
}

.select-col {
  min-width: 240px;
  flex: 1;
}

.search-col,
.search-col-matriz {
  min-width: 240px;
  flex: 1.5;
}

.filter-type-col,
.filter-option-col {
  flex: 1.5;
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.clear-btn {
  position: absolute;
  right: 8px;
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 11px;
  cursor: pointer;
}

.btn-group-toggle {
  display: flex;
  border: 1px solid var(--border-color);
  height: 32px;
}

.btn-toggle-option {
  flex: 1;
  background: var(--bg-primary);
  border: none;
  border-right: 1px solid var(--border-color);
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  padding: 0 10px;
  white-space: nowrap;
}

.btn-toggle-option:last-child {
  border-right: none;
}

.btn-toggle-option:hover {
  color: var(--text-primary);
}

.btn-toggle-option.active {
  background: var(--bg-tertiary);
  color: var(--text-primary);
}

/* BARRA RESUMEN MINIMALISTA */
.summary-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.25rem;
  padding: 0.5rem 0.85rem;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  font-size: 0.8rem;
}

.summary-item {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.summary-label {
  color: var(--text-muted);
}

.summary-val {
  color: var(--text-primary);
  font-weight: 600;
}

/* TABLA MINIMALISTA */
.minimal-table {
  width: 100%;
  border-collapse: collapse;
}

.minimal-table th {
  background: var(--table-header-bg);
  color: var(--table-header-color);
  padding: 0.45rem 0.65rem;
  font-size: 0.74rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  border-bottom: 1px solid var(--border-color);
}

.th-sortable {
  cursor: pointer;
  user-select: none;
}

.th-sortable:hover {
  color: var(--text-primary);
}

.sort-indicator {
  font-size: 0.65rem;
  margin-left: 3px;
  opacity: 0.7;
}

.minimal-table td {
  padding: 0.38rem 0.65rem;
  font-size: 0.82rem;
  color: var(--text-primary);
  border-bottom: 1px solid var(--border-color);
}

.minimal-table tbody tr:hover td {
  background: var(--bg-hover);
}

.text-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
  color: var(--text-secondary);
}

/* MATRIZ CON COLUMNAS STICKY */
.matrix-container {
  max-height: 72vh;
  overflow: auto;
}

.matrix-table {
  min-width: 900px;
}

.matrix-table th {
  position: sticky;
  top: 0;
  z-index: 10;
}

.col-sticky-code {
  position: sticky;
  left: 0;
  background: var(--bg-secondary);
  z-index: 5;
  width: 105px;
  min-width: 105px;
  border-right: 1px solid var(--border-color);
}

.col-sticky-name {
  position: sticky;
  left: 105px;
  background: var(--bg-secondary);
  z-index: 5;
  min-width: 230px;
  max-width: 300px;
  border-right: 1px solid var(--border-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.minimal-table tbody tr:hover .col-sticky-code,
.minimal-table tbody tr:hover .col-sticky-name {
  background: var(--bg-hover);
}

thead .col-sticky-code,
thead .col-sticky-name {
  z-index: 20;
  background: var(--table-header-bg);
}

.th-sucursal-col {
  text-align: center;
  min-width: 90px;
  max-width: 120px;
  padding: 0.4rem 0.35rem !important;
}

.th-suc-name {
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--table-header-color);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.th-suc-sub {
  font-size: 0.65rem;
  font-weight: 400;
  color: var(--text-muted);
  text-transform: none;
  margin-top: 1px;
}

.td-matrix-cell {
  text-align: center;
  padding: 0.35rem 0.25rem !important;
  border-right: 1px solid rgba(255, 255, 255, 0.03);
}

.sym-ok {
  color: var(--success);
  font-weight: 600;
}

.sym-fail {
  color: var(--danger);
  font-weight: 600;
}

.th-resumen-col,
.td-resumen-cell {
  text-align: center;
  min-width: 80px;
  border-left: 1px solid var(--border-color);
}

.legend-inline {
  display: flex;
  gap: 12px;
}

.spinner {
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  100% { transform: rotate(360deg); }
}
</style>
