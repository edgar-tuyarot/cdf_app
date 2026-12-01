<template>
  <div class="page-container animate-fade">
    
    <!-- PESTAÑAS PRINCIPALES DE NAVEGACIÓN -->
    <div v-if="!selectedPedido" class="card-tabs mb-3 d-flex gap-1 pos-relative z-2">
      <button 
        :class="['btn tab-btn', activeMainTab === 'pedidos' ? 'btn-primary' : 'btn-secondary']" 
        @click="activeMainTab = 'pedidos'"
      >
      Gestión de Pedidos
      </button>
      <button 
        :class="['btn tab-btn font-bold d-flex items-center gap-2', activeMainTab === 'detalles' ? 'btn-primary' : 'btn-secondary']" 
        @click="activeMainTab = 'detalles'"
      >
      Detalles Requeridos 
      </button>
    </div>

    <!-- VISTA 1: LISTADO PRINCIPAL DE PEDIDOS (Cuando NO hay un pedido seleccionado) -->
    <div v-if="!selectedPedido && activeMainTab === 'pedidos'">
      <!-- Header de Página -->
      <div class="page-header" style="margin-top: 10px; ">
        <div class="header-content">
          <h2 class="page-title">Gestión de Pedidos</h2>
          <p class="page-description">Consulta el listado completo de pedidos de sucursales, controla su preparación y consulta los remitos de envío.</p>
        </div>
        <div class="header-actions mt-2 d-flex gap-2 flex-wrap">
          <button class="btn btn-secondary d-flex items-center gap-1" @click="fetchPedidos" :disabled="loading">
            <i class="ph ph-spinner spinner" v-if="loading"></i>
            <i class="ph ph-arrows-clockwise" v-else></i> Actualizar Datos
          </button>
        </div>
      </div>

      <!-- Alertas -->
      <div v-if="alert.show" :class="['alert-box mb-4', alert.type]">
        {{ alert.message }}
      </div>

      <!-- GRID DE DOS COLUMNAS: HISTORIAL DE PEDIDOS (IZQ) Y ALERTA DE STOCK (DER) -->
      <div :class="[productosConDeficit.length > 0 ? 'grid-split-deficit' : 'grid-1col', 'items-start gap-4']">
        
        <!-- COLUMNA 1: HISTORIAL DE PEDIDOS -->
        <div class="card mb-0">
          <div class="card-header card-header-navy flex-between-center flex-wrap gap-2">
            <span class="card-title text-white font-bold m-0 text-sm">
              Historial de Pedidos ({{ filteredAndSortedPedidos.length }})
            </span>
            
            <div class="d-flex items-center gap-2  ">


              <!-- Buscador Predictivo -->
              <div class="search-mini-box w-180 h-28">
                <i class="ph ph-magnifying-glass text-secondary text-xs"></i>
                <input 
                  type="text" 
                  v-model="searchQuery" 
                  placeholder="Buscar sucursal u orden..." 
                  class="form-control"
                />
              </div>
            </div>
          </div>

          <!-- Tabla de Historial: Fecha | Destino | % Completo | Estado | Egreso Block -->
          <div class="table-container max-h-viewport-250 overflow-y-auto">
            <table class="access-table table-full text-xs">
              <thead>
                <tr>
                  <th @click="sortBy('fecha')" class="sortable">Fecha <i v-if="sortKey === 'fecha'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i></th>
                  <th @click="sortBy('sucursal')" class="sortable">Destino <i v-if="sortKey === 'sucursal'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i></th>
                  <th @click="sortBy('porcentaje')" class="sortable text-center">% Completo <i v-if="sortKey === 'porcentaje'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i></th>
                  <th @click="sortBy('estado')" class="sortable text-center">Estado <i v-if="sortKey === 'estado'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i></th>
                  <th @click="sortBy('wms_orden_egreso')" class="sortable text-center">Egreso Block <i v-if="sortKey === 'wms_orden_egreso'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i></th>
                </tr>
              </thead>
              <tbody>
                <tr 
                  v-for="p in filteredAndSortedPedidos" 
                  :key="p.id" 
                  class="clickable-row cursor-pointer" 
                  @click="selectPedido(p)" 
                >
                  <td>{{ formatDate(p.fecha) }}</td>
                  <td>
                    <span class="fw-bold text-primary">{{ p.sucursal || '-' }}</span>
                  </td>
                  <td class="text-center font-mono fw-bold">
                    <span :class="getPedidoPorcentajeClass(p)">
                      {{ getPedidoPorcentajeCompleto(p) }}%
                    </span>
                  </td>
                  <td class="text-center">
                    <span :class="getEstadoTextClass(p.estado)">{{ p.estado }}</span>
                  </td>
                  <td class="text-center nowrap">
                    <span 
                      v-if="p.wms_orden_egreso" 
                      class="badge badge-info-subtle font-mono font-bold d-inline-flex items-center gap-1"
                      :title="`Orden Block: #${p.wms_orden_egreso} ${p.wms_documento ? '| Remito: ' + p.wms_documento : ''} | Despachado: ${parseFloat(p.wms_despachado_kg || 0).toFixed(3)} kg`"
                    >
                      <i class="ph ph-link-simple text-xs"></i>
                      #{{ p.wms_orden_egreso }}
                      <span v-if="p.wms_despachado_kg && parseFloat(p.wms_despachado_kg) > 0" class="text-2xs opacity-85 font-normal">
                        ({{ parseFloat(p.wms_despachado_kg).toFixed(1) }} kg)
                      </span>
                    </span>
                    <span v-else class="text-muted text-xs opacity-50">
                      —
                    </span>
                  </td>
                </tr>

                <!-- Estado de Carga -->
                <tr v-if="loading">
                  <td colspan="5" class="text-center p-4">
                    <i class="ph ph-spinner spinner icon-xl"></i><br>
                    <span class="text-xs text-secondary">Cargando listado de pedidos...</span>
                  </td>
                </tr>

                <!-- Lista Vacía -->
                <tr v-if="!loading && filteredAndSortedPedidos.length === 0">
                  <td colspan="5" class="text-center p-4 text-muted">
                    <i class="ph ph-shopping-cart icon-xl mb-2 text-2xl opacity-50"></i><br>
                    <span>No se encontraron pedidos con el criterio de búsqueda seleccionado.</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Barra de Paginación (Pedidos Históricos / Todos) -->
          <div v-if="isServerPaginated && !loading" class="pagination-bar">
            <div class="pagination-info text-xs">
              Mostrando <strong>{{ paginationFrom }} - {{ paginationTo }}</strong> de <strong>{{ totalItems }}</strong> pedidos
            </div>
            <div class="pagination-controls">
              <div class="page-size-selector text-xs">
                <label for="pedidosPageSize">Mostrar:</label>
                <select id="pedidosPageSize" v-model.number="pageSize" @change="onPageSizeChange" class="page-size-dropdown">
                  <option :value="25">25</option>
                  <option :value="50">50</option>
                  <option :value="100">100</option>
                </select>
              </div>
              <div class="page-buttons">
                <button type="button" class="btn-page" :disabled="currentPage <= 1" @click="goToPage(1)" title="Primera página">
                  <i class="ph ph-caret-double-left"></i>
                </button>
                <button type="button" class="btn-page" :disabled="currentPage <= 1" @click="goToPage(currentPage - 1)" title="Página anterior">
                  <i class="ph ph-caret-left"></i>
                </button>
                <span class="page-indicator">
                  Página <strong>{{ currentPage }}</strong> de <strong>{{ totalPages }}</strong>
                </span>
                <button type="button" class="btn-page" :disabled="currentPage >= totalPages" @click="goToPage(currentPage + 1)" title="Página siguiente">
                  <i class="ph ph-caret-right"></i>
                </button>
                <button type="button" class="btn-page" :disabled="currentPage >= totalPages" @click="goToPage(totalPages)" title="Última página">
                  <i class="ph ph-caret-double-right"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- COLUMNA 2: TABLA DE ALERTAS DE STOCK (DEMANDA TOTAL VS STOCK CD) -->
        <div v-if="productosConDeficit.length > 0" class="card card-deficit-alert mb-0">
          <div class="card-header card-header-red text-white flex-between-center">
            <span class="card-title text-white font-bold m-0 text-sm d-flex items-center gap-2">
              <i class="ph ph-warning-circle text-base"></i>
              Alerta de Stock CD Insuficiente ({{ productosConDeficit.length }})
            </span>
            <span class="badge-pill-header font-bold text-xs">
              Pedidos Activos
            </span>
          </div>

          <div class="table-container max-h-viewport-250 overflow-y-auto">
            <table class="access-table table-full text-xs">
              <thead>
                <tr class="bg-window-row">
                  <th class="w-80">Código</th>
                  <th>Producto</th>
                  <th class="text-right text-danger">Total a Enviar</th>
                  <th class="text-right text-warning">Stock CD</th>
                  <th class="text-right text-danger">Déficit</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="p in productosConDeficit" :key="p.codigo">
                  <td><strong class="font-mono">{{ p.codigo }}</strong></td>
                  <td class="fw-bold">{{ p.nombre }}</td>
                  <td class="text-right font-mono fw-bold text-red">{{ p.totalAEnviar.toFixed(2) }}</td>
                  <td class="text-right font-mono fw-bold" :class="p.stockCD <= 0 ? 'text-danger' : 'text-success'">
                    {{ p.stockCD.toFixed(2) }}
                  </td>
                  <td class="text-right font-mono fw-bold text-red">
                    +{{ (p.totalAEnviar - p.stockCD).toFixed(2) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </div>

    <!-- VISTA 2: DETALLE COMPLETO DEL PEDIDO (PÁGINA DEDICADA) -->
    <div v-else-if="selectedPedido" class="animate-fade">
      <!-- Encabezado de la vista con Botón de Regreso -->
      <div class="flex-between-center flex-wrap gap-4 mb-4">
        <div class="d-flex items-center gap-4">
          <button class="btn btn-secondary d-flex items-center gap-2 font-bold text-sm py-1 px-3 bg-window" @click="volverALaLista">
            <i class="ph ph-arrow-left text-base text-primary"></i> Volver a Pedidos
          </button>
          <div>
            <h2 class="page-subtitle m-0 text-xl font-bold text-primary d-flex items-center gap-2 flex-wrap">
              <span>{{ selectedPedido.sucursal || 'Sin Sucursal' }}</span>
              <span class="text-muted font-normal">|</span>
              <span>{{ formatDateDayMonth(selectedPedido.fecha) }}</span>
              <span class="text-muted font-normal">|</span>
              <span :class="getEstadoTextClass(selectedPedido.estado)">{{ selectedPedido.estado }}</span>
            </h2>
          </div>
        </div>

        <!-- Acciones Destacadas Superior -->
        <div class="d-flex gap-2 flex-wrap items-center">
          <!-- Botón Vincular / Estado Egreso Block WMS -->
          <button 
            v-if="!selectedPedido.wms_orden_egreso"
            type="button" 
            class="btn btn-secondary btn-vincular-alert d-flex items-center gap-1 font-bold"
            @click="openVincularModal(selectedPedido)"
            title="Vincular con una orden de egreso / despacho de Block WMS"
          >
            <i class="ph ph-link text-base"></i> Vincular Egreso Block
          </button>
          <div 
            v-else 
            class="badge-linked-success d-flex items-center gap-1"
          >
            <span class="text-xs font-extrabold text-success d-flex items-center gap-1" :title="'Documento: ' + (selectedPedido.wms_documento || 'S/N')">
              <i class="ph ph-link-simple text-base"></i> Block #{{ selectedPedido.wms_orden_egreso }} ({{ parseFloat(selectedPedido.wms_despachado_kg || 0).toFixed(3) }} kg)
            </span>
            <button 
              type="button" 
              class="btn btn-sm btn-secondary btn-unlink text-danger text-xs" 
              @click="desvincularEgreso(selectedPedido)" 
              title="Desvincular egreso de Block"
            >
              ✕ Desvincular
            </button>
          </div>

          <button 
            v-if="selectedPedido.estado === 'Pendiente' || selectedPedido.estado === 'Procesando'"
            type="button" 
            class="btn btn-success d-flex items-center gap-1 font-bold"
            @click="openConfirmEnvioModal"
          >
            <i class="ph ph-check-circle text-base"></i> Confirmar Preparación
          </button>

          <button 
            v-if="selectedPedido.estado === 'Listo'"
            type="button" 
            class="btn btn-success d-flex items-center gap-1 font-bold"
            @click="marcarComoEnviado(selectedPedido)"
            :disabled="markingEnviado"
          >
            <i class="ph ph-spinner spinner" v-if="markingEnviado"></i>
            <i class="ph ph-truck text-base" v-else></i>
            {{ markingEnviado ? 'Actualizando...' : 'Entregar / Enviar' }}
          </button>

          <button class="btn btn-secondary d-flex items-center gap-1" @click="openControlModal(selectedPedido)">
            <i class="ph ph-check-square text-base text-primary"></i> Control de Piezas
          </button>
          <button class="btn btn-secondary d-flex items-center gap-1 font-bold bg-window" @click="openBarcodesModalForPedido(selectedPedido)" title="Ver Códigos de Barra de los productos de este pedido">
            <i class="ph ph-barcode text-base text-info"></i> Códigos de Barra
          </button>
          <button class="btn btn-danger-filled d-flex items-center gap-1 font-bold" @click="printPedidoPdf(selectedPedido)" title="Generar PDF con Código, Nombre, Kilos y Código de Barras">
            <i class="ph ph-file-pdf text-base"></i> Generar PDF (Barras)
          </button>
          <button class="btn btn-secondary d-flex items-center gap-1 font-bold" @click="printPedido(selectedPedido)" title="Imprimir Remito de Preparación">
            <i class="ph ph-printer text-base text-navy"></i> Imprimir Remito
          </button>
          <button class="btn btn-secondary d-flex items-center gap-1 font-bold" @click="openEditModal(selectedPedido)" title="Modificar Datos y Productos del Pedido">
            <i class="ph ph-pencil-simple text-base text-primary"></i> Modificar
          </button>
          <button class="btn btn-secondary text-red d-flex items-center gap-1 font-bold" @click="confirmDeletePedido(selectedPedido)" title="Borrar Pedido Definitivamente">
            <i class="ph ph-trash text-base"></i> Borrar
          </button>
        </div>
      </div>

      <!-- Alertas -->
      <div v-if="alert.show" :class="['alert-box mb-4', alert.type]">
        {{ alert.message }}
      </div>

      <!-- Card Principal de Detalle -->
      <div class="card p-4">
        
        <!-- MODO DETALLE READ-ONLY -->
        <div v-if="!isEditingMode" class="d-flex flex-col gap-4">

          <!-- Barra de Sub-pestañas: Preparación vs Conciliación Block -->
          <div class="subtabs-bar flex-between-center flex-wrap gap-2 mb-1 pb-2">
            <div class="d-flex gap-2 items-center">
              <button 
                type="button" 
                :class="['btn text-sm font-extrabold py-1 px-3 d-flex items-center gap-1', subTabPedido === 'preparacion' ? 'btn-primary' : 'btn-secondary']"
                @click="subTabPedido = 'preparacion'"
              >
                <i class="ph ph-package"></i> Preparación del Pedido
              </button>

              <button 
                type="button" 
                :class="['btn text-sm font-extrabold py-1 px-3 d-flex items-center gap-1', subTabPedido === 'conciliacion' ? 'btn-primary' : 'btn-secondary']"
                @click="cambiarASubTabConciliacion"
              >
                <i class="ph ph-git-diff"></i> Conciliación Block WMS
                <span 
                  v-if="selectedPedido.wms_orden_egreso" 
                  class="badge badge-success badge-xs"
                >
                  Vinculado (#{{ selectedPedido.wms_orden_egreso }})
                </span>
                <span 
                  v-else 
                  class="badge badge-secondary badge-xs opacity-85"
                >
                  Sin vincular
                </span>
              </button>
            </div>

            <!-- Acciones de Conciliación si está activa -->
            <div v-if="subTabPedido === 'conciliacion' && selectedPedido.wms_orden_egreso" class="d-flex gap-2 items-center">
              <button 
                type="button" 
                class="btn btn-secondary btn-sm d-flex items-center gap-1 font-bold text-xs"
                @click="exportarConciliacionExcel"
              >
                <i class="ph ph-file-xls text-green"></i> Exportar Excel
              </button>
              <button 
                type="button" 
                class="btn btn-secondary btn-sm d-flex items-center gap-1 font-bold text-xs"
                @click="fetchConciliacion(selectedPedido)"
                :disabled="loadingConciliacion"
              >
                <i class="ph ph-spinner spinner" v-if="loadingConciliacion"></i>
                <i class="ph ph-arrows-clockwise" v-else></i> Refrescar
              </button>
            </div>
          </div>

          <!-- SUB-VISTA 1: TABLAS LADO A LADO (PREPARACIÓN) -->
          <div v-if="subTabPedido === 'preparacion'" :class="[itemsNoEnviados.length > 0 ? 'grid-2col' : 'grid-1col', 'items-start gap-4']">
            
            <!-- Ítems Enviados -->
            <div>
              <h3 class="section-title text-sm font-bold mb-2 text-primary d-flex items-center gap-2">
                <i class="ph ph-check-circle text-green text-base"></i> Ítems Enviados ({{ itemsEnviados.length }})
              </h3>
              <div class="table-container">
                <table class="access-table compact-items-table table-full text-xs">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th class="text-right">Pzas Ped.</th>
                      <th class="text-right">Frac Ped.</th>
                      <th class="text-right">Pzas Env.</th>
                      <th class="text-right">Frac Env.</th>
                      <th class="text-right">Peso Env.</th>
                      <th class="text-right text-warning">Stk CD</th>
                      <th class="text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in itemsEnviados" :key="item.id">
                      <td><strong>{{ item.codigo_producto }}</strong></td>
                      <td class="truncate max-w-150" :title="item.Producto?.nombre">{{ item.Producto?.nombre || 'Sin nombre' }}</td>
                      <td class="text-right">{{ item.pieza || 0 }}</td>
                      <td class="text-right">{{ parseFloat(item.fraccion || 0).toFixed(3) }}</td>
                      <td class="text-right fw-bold text-green">{{ item.cantidad_enviada || 0 }}</td>
                      <td class="text-right fw-bold text-green">{{ parseFloat(item.fraccion_enviada || 0).toFixed(3) }}</td>
                      <td class="text-right fw-bold text-green">{{ item.peso_enviado ? parseFloat(item.peso_enviado).toFixed(3) + ' kg' : '-' }}</td>
                      <td class="text-right font-mono fw-bold">
                        <span :class="getStockCD(item) <= 0 ? 'text-danger' : 'text-success'">
                          {{ formatStockVal(getStockCD(item)) }}
                        </span>
                      </td>
                      <td class="text-center">
                        <span class="badge badge-success badge-xs">Enviado</span>
                      </td>
                    </tr>
                    <tr v-if="itemsEnviados.length === 0">
                      <td colspan="9" class="text-center text-muted p-4">
                        Ningún producto enviado en este pedido.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Ítems No Enviados -->
            <div v-if="itemsNoEnviados.length > 0">
              <h3 class="section-title text-sm font-bold mb-2 text-primary d-flex items-center gap-2">
                <i class="ph ph-minus-circle text-muted text-base"></i> Ítems No Enviados ({{ itemsNoEnviados.length }})
              </h3>
              <div class="table-container">
                <table class="access-table compact-items-table table-full text-xs">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th class="text-right">Pzas Ped.</th>
                      <th class="text-right">Frac Ped.</th>
                      <th class="text-right text-warning">Stk CD</th>
                      <th class="text-center">Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in itemsNoEnviados" :key="item.id" class="opacity-85">
                      <td><strong>{{ item.codigo_producto }}</strong></td>
                      <td class="truncate max-w-150" :title="item.Producto?.nombre">{{ item.Producto?.nombre || 'Sin nombre' }}</td>
                      <td class="text-right">{{ item.pieza || 0 }}</td>
                      <td class="text-right">{{ parseFloat(item.fraccion || 0).toFixed(3) }}</td>
                      <td class="text-right font-mono fw-bold">
                        <span :class="getStockCD(item) <= 0 ? 'text-danger' : 'text-success'">
                          {{ formatStockVal(getStockCD(item)) }}
                        </span>
                      </td>
                      <td class="text-center">
                        <span v-if="item.no_envia" class="badge badge-secondary badge-xs">No Envía</span>
                        <span v-else class="badge badge-danger badge-xs">Sin Stock</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

          </div>

          <!-- SUB-VISTA 2: CONCILIACIÓN CON EGRESO BLOCK WMS -->
          <div v-else-if="subTabPedido === 'conciliacion'" class="d-flex flex-col gap-4">
            
            <!-- CASO 1: NO VINCULADO -->
            <div v-if="!selectedPedido.wms_orden_egreso" class="empty-unlinked-card">
              <i class="ph ph-link-break icon-unlinked-lg text-danger d-block mb-3"></i>
              <h3 class="m-0 text-lg font-extrabold text-primary">
                Pedido sin Egreso de Block Vinculado
              </h3>
              <p class="my-3 mx-auto text-sm text-secondary max-w-520">
                Para conciliar lo solicitado y preparado contra lo despachado en depósito, vincula este pedido con la orden de egreso finalizada en Block WMS.
              </p>
              <button 
                type="button" 
                class="btn btn-primary btn-danger-filled py-2 px-4 font-extrabold d-inline-flex items-center gap-2"
                @click="openVincularModal(selectedPedido)"
              >
                <i class="ph ph-link"></i> Vincular Egreso de Block Manualmente
              </button>
            </div>

            <!-- CASO 2: VINCULADO -->
            <div v-else class="d-flex flex-col gap-4">
              
              <!-- Tarjeta Resumen del Egreso Vinculado -->
              <div class="card-egreso-summary">
                <div>
                  <span class="text-xs text-secondary text-uppercase font-extrabold d-block">Nº Orden Block</span>
                  <span class="text-lg font-black font-mono text-danger">
                    #{{ selectedPedido.wms_orden_egreso }}
                  </span>
                </div>
                <div>
                  <span class="text-xs text-secondary text-uppercase font-extrabold d-block">Documento / Remito</span>
                  <span class="text-sm font-extrabold text-primary">
                    {{ selectedPedido.wms_documento || 'Sin comprobante' }}
                  </span>
                </div>
                <div>
                  <span class="text-xs text-secondary text-uppercase font-extrabold d-block">Fecha Cierre Block</span>
                  <span class="text-sm font-extrabold text-primary">
                    {{ selectedPedido.wms_fecha_egreso || '-' }}
                  </span>
                </div>
                <div>
                  <span class="text-xs text-secondary text-uppercase font-extrabold d-block">Total Despachado Block</span>
                  <span class="text-lg font-black text-danger">
                    {{ (parseFloat(selectedPedido.wms_despachado_kg || 0)).toFixed(3) }} kg
                  </span>
                </div>
                <div class="text-right">
                  <button 
                    type="button" 
                    class="btn btn-secondary btn-sm font-extrabold text-xs btn-unlink-outline"
                    @click="desvincularEgreso(selectedPedido)"
                    title="Desasociar este egreso del pedido"
                  >
                    <i class="ph ph-link-break"></i> Desvincular
                  </button>
                </div>
              </div>

              <!-- Loader de Conciliación -->
              <div v-if="loadingConciliacion" class="p-5 text-center text-secondary">
                <i class="ph ph-spinner spinner text-2xl text-danger mb-2"></i>
                <div>Calculando conciliación de productos...</div>
              </div>

              <!-- Tabla de Conciliación: cod | nombre | pedido | preparado kg | enviado kg | diferencia | estado -->
              <div v-else class="table-container table-conciliacion-wrapper">
                <table class="access-table table-full text-xs border-collapse">
                  <thead>
                    <tr class="table-head-conciliacion">
                      <th class="cell-head-conciliacion text-center col-w-cod">Cód</th>
                      <th class="cell-head-conciliacion text-left col-w-name">Nombre</th>
                      <th class="cell-head-conciliacion text-right col-w-pedido">Pedido</th>
                      <th class="cell-head-conciliacion text-right col-w-prep text-success">Preparado kg</th>
                      <th class="cell-head-conciliacion text-right col-w-env text-danger">Enviado kg</th>
                      <th class="cell-head-conciliacion text-right col-w-dif">Diferencia</th>
                      <th class="cell-head-conciliacion text-center col-w-estado">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr 
                      v-for="item in listaConciliacion" 
                      :key="item.codigo"
                      :class="[getConciliacionRowClass(item), 'border-b-subtle']"
                    >
                      <!-- Cód -->
                      <td class="cell-conciliacion text-center font-mono font-extrabold text-danger">
                        {{ item.codigo }}
                      </td>
                      <!-- Nombre -->
                      <td class="cell-conciliacion font-bold text-primary">
                        {{ item.nombre }}
                      </td>
                      <!-- Pedido -->
                      <td class="cell-conciliacion text-right font-bold">
                        {{ item.pedido_display !== '-' ? item.pedido_display : '-' }}
                      </td>
                      <!-- Preparado kg -->
                      <td class="cell-conciliacion text-right font-extrabold text-success">
                        <template v-if="item.preparado_kg > 0">
                          {{ item.preparado_kg.toFixed(3) }} kg
                          <span v-if="item.preparado_piezas > 0" class="text-2xs text-muted font-normal d-block">
                            ({{ item.preparado_piezas }} pz{{ item.preparado_piezas > 1 ? 's' : '' }})
                          </span>
                        </template>
                        <span v-else-if="item.no_envia" class="badge badge-secondary badge-xs">No Envía</span>
                        <span v-else-if="item.sin_stock" class="badge badge-danger badge-xs">Sin Stock</span>
                        <span v-else class="text-muted">-</span>
                      </td>
                      <!-- Enviado kg (Block) -->
                      <td class="cell-conciliacion text-right font-extrabold text-danger text-sm">
                        <template v-if="item.enviado_kg > 0">
                          {{ item.enviado_kg.toFixed(3) }} kg
                        </template>
                        <span v-else class="text-danger font-extrabold">0.000 kg</span>
                      </td>
                      <!-- Diferencia -->
                      <td class="cell-conciliacion text-right font-extrabold font-mono">
                        <span :class="getDiferenciaColorClass(item.diferencia_kg)">
                          {{ item.diferencia_kg > 0 ? '+' : '' }}{{ item.diferencia_kg.toFixed(3) }} kg
                        </span>
                      </td>
                      <!-- Estado / Badge -->
                      <td class="cell-conciliacion text-center">
                        <span v-if="item.estado_conciliacion === 'COINCIDE'" class="badge badge-success badge-xs">
                          Coincide
                        </span>
                        <span v-else-if="item.estado_conciliacion === 'DIFERENCIA'" class="badge badge-warning badge-xs">
                          Desvío
                        </span>
                        <span v-else-if="item.estado_conciliacion === 'FALTANTE_BLOCK'" class="badge badge-danger badge-xs">
                          Faltante Block
                        </span>
                        <span v-else-if="item.estado_conciliacion === 'EXTRA_BLOCK'" class="badge badge-info-subtle badge-xs">
                          Extra en Block
                        </span>
                      </td>
                    </tr>
                    <tr v-if="listaConciliacion.length === 0">
                      <td colspan="7" class="text-center p-5 text-muted">
                        No hay productos para conciliar.
                      </td>
                    </tr>
                  </tbody>
                  <!-- Footer con Totales -->
                  <tfoot v-if="listaConciliacion.length > 0" class="tfoot-conciliacion">
                    <tr>
                      <td colspan="3" class="p-2 text-right text-uppercase text-xs">
                        Totales Consolidados:
                      </td>
                      <td class="p-2 text-right text-success font-bold text-sm">
                        {{ totalPreparadoConciliacion.toFixed(3) }} kg
                      </td>
                      <td class="p-2 text-right text-danger font-bold text-sm">
                        {{ totalEnviadoConciliacion.toFixed(3) }} kg
                      </td>
                      <td class="p-2 text-right font-mono text-sm font-extrabold" :class="Math.abs(diferenciaNetaConciliacion) > 0.05 ? 'text-danger' : 'text-success'">
                        {{ diferenciaNetaConciliacion > 0 ? '+' : '' }}{{ diferenciaNetaConciliacion.toFixed(3) }} kg
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>

            </div>

          </div>
        </div>

        <!-- MODO EDICIÓN EN PÁGINA COMPLETA -->
        <div v-else>
          <div class="edit-header-bar flex-between-center mb-4 pb-3 border-b">
            <h3 class="m-0 text-base font-bold text-primary">
              Modificando: {{ editForm.sucursal || 'Sin Sucursal' }} | {{ formatDateDayMonth(editForm.fecha) }} | {{ editForm.estado }}
            </h3>
            <button class="btn btn-secondary btn-sm" @click="isEditingMode = false">Cancelar Edición</button>
          </div>

          <form @submit.prevent="saveEditPedido">
            <div class="d-flex flex-col gap-4">
              
              <!-- Metadatos de la Orden -->
              <div class="grid-responsive-panels gap-4">
                <div class="form-group">
                  <label class="form-label">Código de Pedido</label>
                  <input type="text" v-model="editForm.codigo" class="form-control" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Sucursal</label>
                  <input type="text" v-model="editForm.sucursal" class="form-control" />
                </div>
                <div class="form-group">
                  <label class="form-label">Fecha</label>
                  <input type="date" v-model="editForm.fecha" class="form-control" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Estado</label>
                  <select v-model="editForm.estado" class="form-control" required>
                    <option value="Pendiente">Pendiente</option>
                    <option value="Preparando">Preparando</option>
                    <option value="Listo">Listo</option>
                    <option value="Completado">Completado</option>
                    <option value="Enviado">Enviado</option>
                  </select>
                </div>
              </div>

              <!-- Formulario Agregar Producto al Pedido (AHORA ARRIBA DE TODO) -->
              <div class="card p-3 bg-secondary border-bevel">
                <div class="text-sm font-bold mb-2 text-primary d-flex items-center gap-1">
                  <i class="ph ph-plus-circle text-base"></i> Agregar Producto al Pedido
                </div>
                <div class="grid-add-product-row">
                  <div class="form-group mb-0">
                    <label class="form-label">Buscar Producto *</label>
                    <CustomCombobox 
                      v-model="editProductSearchInput"
                      :items="catalogProducts"
                      value-key="codigo"
                      label-key="nombre"
                      input-class="form-control text-xs h-32" 
                      placeholder="Escribe código o nombre de producto..."
                      @input="handleEditProductInput"
                      @select="handleEditProductInput"
                    />
                    <div v-if="selectedEditProduct" class="text-2xs text-success font-bold mt-1">
                      <i class="ph ph-check-circle"></i> {{ selectedEditProduct.nombre }} (Stock CD: {{ getStockActual(selectedEditProduct.codigo) }})
                    </div>
                  </div>
                  <div class="form-group mb-0">
                    <label class="form-label">Piezas</label>
                    <input type="number" v-model.number="newProductPiece" placeholder="Pzs" min="0" class="form-control text-right text-xs h-32" />
                  </div>
                  <div class="form-group mb-0">
                    <label class="form-label">Fracción (Kg)</label>
                    <input type="number" step="0.001" v-model.number="newProductFraccion" placeholder="Kg Frac" min="0" class="form-control text-right text-xs h-32" />
                  </div>
                  <button type="button" class="btn btn-primary h-32 px-4 font-bold" @click="addEditItem">
                    <i class="ph ph-plus"></i> Añadir
                  </button>
                </div>
              </div>

              <!-- Tabla de Ítems a Editar -->
              <div class="card p-3 bg-secondary border-bevel">
                <div class="text-sm font-bold mb-2 text-primary">
                  Productos en el Pedido ({{ editForm.items.length }})
                </div>
                <div class="table-container max-h-350 overflow-y-auto">
                  <table class="access-table compact-items-table table-full text-xs">
                    <thead>
                      <tr>
                        <th style="min-width: 140px;">Código (Cambiar)</th>
                        <th>Producto</th>
                        <th class="text-right w-75">Ped. Pzs</th>
                        <th class="text-right w-80">Ped. Frac</th>
                        <th class="text-right w-85 text-warning">Stock CD</th>
                        <th class="text-right w-75">Env. Pzs</th>
                        <th class="text-right w-80">Env. Frac</th>
                        <th class="text-right w-90">Env. Kg</th>
                        <th class="text-center w-40">X</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="(item, idx) in editForm.items" :key="idx">
                        <td style="min-width: 140px; padding: 2px 4px;">
                          <CustomCombobox
                            v-model="item.codigo_producto"
                            :items="catalogProducts"
                            value-key="codigo"
                            label-key="nombre"
                            input-class="form-control font-mono font-bold text-xs h-26 px-1"
                            placeholder="Código..."
                            @select="(prod) => changeItemProduct(item, prod)"
                            @change="(prod) => changeItemProduct(item, prod)"
                            @input="() => changeItemProduct(item)"
                          />
                        </td>
                        <td style="vertical-align: middle;">
                          <div class="font-bold text-primary" style="font-size: 0.8rem;">
                            {{ item.Producto?.nombre || getProductNombre(item.codigo_producto) || '-' }}
                          </div>
                        </td>
                        <td><input type="number" min="0" v-model.number="item.pieza" class="form-control text-right h-26" /></td>
                        <td><input type="number" step="0.001" min="0" v-model.number="item.fraccion" class="form-control text-right h-26" /></td>
                        <td class="text-right font-mono fw-bold">
                          <span :class="getStockCD(item) <= 0 ? 'text-danger' : 'text-success'">
                            {{ formatStockVal(getStockCD(item)) }}
                          </span>
                        </td>
                        <td><input type="number" min="0" v-model.number="item.cantidad_enviada" class="form-control text-right h-26" /></td>
                        <td><input type="number" step="0.001" min="0" v-model.number="item.fraccion_enviada" class="form-control text-right h-26" /></td>
                        <td><input type="number" step="0.001" min="0" v-model.number="item.peso_enviado" class="form-control text-right h-26" /></td>
                        <td class="text-center">
                          <button type="button" class="btn-action-text text-danger" @click="removeEditItem(idx)">Quitar</button>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="d-flex justify-end gap-2 mt-2">
                <button type="button" class="btn btn-secondary" @click="isEditingMode = false">Cancelar</button>
                <button type="submit" class="btn btn-primary" :disabled="savingEdit">
                  <i class="ph ph-spinner spinner" v-if="savingEdit"></i>
                  <i class="ph ph-floppy-disk" v-else></i> Guardar Cambios
                </button>
              </div>
            </div>
          </form>
        </div>

      </div>
    </div>

    <!-- Modal de Carga Masiva (Excel) -->
    <Teleport to="body">
      <div v-if="showUploadModal" class="modal-overlay" @mousedown.self="showUploadModal = false">
        <div class="modal-card dialog-md">
          <div class="modal-header">
            <h3 class="modal-title">Carga Masiva de Pedidos (Excel)</h3>
            <button class="win-dialog-close" @click="showUploadModal = false">✕</button>
          </div>
          
          <div class="modal-body p-4 d-flex flex-col gap-4">
            <p class="text-xs text-muted mb-2 line-normal">
              Selecciona un archivo de planilla Excel (<strong>.xlsx</strong> o <strong>.xls</strong>). El sistema agrupará automáticamente los productos bajo sus respectivos códigos de pedido y omitirá de forma segura los pedidos ya registrados en la base de datos para evitar duplicaciones.
            </p>

            <!-- Dropzone para Excel -->
            <div class="file-dropzone-custom cursor-pointer mb-2" @click="triggerFileInput">
              <input 
                type="file" 
                ref="fileInput" 
                @change="onFileSelected" 
                accept=".xlsx, .xls" 
                class="d-none" 
              />
              <i class="ph ph-file-xls text-blue text-4xl mb-2"></i>
              <div class="fw-bold text-xs text-primary">
                {{ selectedFile ? selectedFile.name : 'Haz clic para seleccionar archivo' }}
              </div>
              <span class="text-xs text-muted mt-1" v-if="!selectedFile">
                Soporta planillas .xlsx y .xls
              </span>
              <span class="text-xs text-green fw-bold mt-1" v-else>
                {{ (selectedFile.size / 1024).toFixed(1) }} KB - Listo para subir
              </span>
            </div>

            <!-- Resultado de la Importación -->
            <div v-if="uploadResult" class="card card-inset-secondary">
              <div class="card-header p-1 flex-between-center bg-bevel-dark">
                <span class="text-xs font-bold text-primary">Resultado de Importación</span>
                <button @click="uploadResult = null" class="win-dialog-close">✕</button>
              </div>
              <div class="p-3 text-xs line-relaxed text-primary">
                <div class="fw-bold mb-2 text-blue">{{ uploadResult.mensaje }}</div>
                <div class="grid-result-row">
                  <span>Pedidos Nuevos Registrados:</span>
                  <span class="fw-bold text-green">{{ uploadResult.pedidosRegistrados }}</span>
                  <span>Pedidos Duplicados (Omitidos):</span>
                  <span class="fw-bold text-orange">{{ uploadResult.pedidosOmitidos }}</span>
                </div>
              </div>
            </div>
          </div>
          
          <div class="modal-footer d-flex gap-2 justify-end p-3">
            <button 
              type="button" 
              class="btn btn-secondary" 
              @click="showUploadModal = false; clearFileSelection()" 
              :disabled="uploading"
            >
              Cancelar
            </button>
            <button 
              type="button" 
              class="btn btn-primary" 
              :disabled="!selectedFile || uploading" 
              @click="uploadFile"
            >
              <i class="ph ph-spinner spinner" v-if="uploading"></i>
              <i class="ph ph-upload-simple" v-else></i>
              {{ uploading ? 'Subiendo...' : 'Subir y Procesar' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal de Alta de Pedido -->
    <Teleport to="body">
      <div v-if="showCreateModal" class="modal-overlay" @mousedown.self="showCreateModal = false">
        <div class="modal-card dialog-lg">
          <div class="modal-header">
            <h3 class="modal-title">Registrar Nuevo Pedido</h3>
            <button class="win-dialog-close" @click="showCreateModal = false">✕</button>
          </div>
          
          <form @submit.prevent="saveCreatePedido">
            <div class="modal-body max-h-70vh overflow-y-auto p-4">
              
              <!-- Metadatos de la Orden -->
              <div class="grid-2col gap-3 mb-4 pb-4 border-b">
                <div class="form-group">
                  <label class="form-label">Código de Pedido *</label>
                  <input type="text" v-model="createForm.codigo" class="form-control" placeholder="Ej: PED-001" required />
                </div>
                
                <div class="form-group">
                  <label class="form-label">Sucursal</label>
                  <input type="text" v-model="createForm.sucursal" class="form-control" placeholder="Ej: Sucursal Centro" />
                </div>
                
                <div class="form-group">
                  <label class="form-label">Fecha</label>
                  <input type="date" v-model="createForm.fecha" class="form-control" required />
                </div>
                
                <div class="form-group">
                  <label class="form-label">Estado</label>
                  <select v-model="createForm.estado" class="form-control h-30" required>
                    <option value="Pendiente">Pendiente</option>
                    <option value="Procesando">Procesando</option>
                    <option value="Completado">Completado</option>
                  </select>
                </div>
              </div>

              <!-- Listado dinámico de Ítems -->
              <div class="card card-inset-secondary mb-3">
                <div class="card-header p-2 bg-bevel-dark">
                  <span class="text-xs font-bold text-primary">Productos en este Pedido ({{ createForm.items.length }})</span>
                </div>
                
                <div class="p-2 max-h-220 overflow-y-auto">
                  <table class="access-table table-full text-xs">
                    <thead>
                      <tr>
                        <th>Cód. Producto</th>
                        <th>Descripción</th>
                        <th class="w-80 text-right">Piezas</th>
                        <th class="w-110 text-right">Fracción</th>
                        <th class="w-50 text-center">Quitar</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="(item, idx) in createForm.items" :key="idx">
                        <td>
                          <strong>{{ item.codigo_producto }}</strong>
                        </td>
                        <td class="truncate max-w-180" :title="item.Producto?.nombre">
                          {{ item.Producto?.nombre || 'Sin nombre' }}
                        </td>
                        <td class="text-right">
                          <input 
                            type="number" 
                            v-model.number="item.pieza" 
                            min="0"
                            class="form-control text-right h-24 text-xs" 
                          />
                        </td>
                        <td class="text-right">
                          <input 
                            type="number" 
                            step="0.001" 
                            v-model.number="item.fraccion" 
                            min="0"
                            class="form-control text-right h-24 text-xs" 
                          />
                        </td>
                        <td class="text-center">
                          <button type="button" class="btn-action-text text-danger" @click="removeCreateItem(idx)">Quitar</button>
                        </td>
                      </tr>
                      
                      <tr v-if="createForm.items.length === 0">
                        <td colspan="5" class="text-center text-muted p-4 text-xs">
                          No hay productos en esta orden. Añade un producto usando el formulario de abajo.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Formulario de Agregar Nuevo Ítem -->
              <div class="card p-2 border-bevel">
                <div class="text-xs font-bold mb-1 text-secondary d-flex items-center gap-1">
                  <i class="ph ph-plus-circle"></i> Agregar Producto a la Orden
                </div>
                
                <div class="grid-add-product-row">
                  <div class="form-group mb-0">
                    <label class="form-label text-2xs mb-0">Producto *</label>
                    <CustomCombobox 
                      v-model="createProductSearchInput"
                      :items="catalogProducts"
                      value-key="codigo"
                      label-key="nombre"
                      input-class="form-control text-xs h-26 px-1" 
                      placeholder="Escribe código o nombre..."
                      @input="handleCreateProductInput"
                      @select="handleCreateProductInput"
                    />
                  </div>
                  
                  <div class="form-group mb-0">
                    <label class="form-label text-2xs mb-0">Piezas</label>
                    <input 
                      type="number" 
                      v-model.number="newCreateProductPiece" 
                      min="0"
                      class="form-control text-xs h-26 px-1 text-right" 
                    />
                  </div>
                  
                  <div class="form-group mb-0">
                    <label class="form-label text-2xs mb-0">Fracción</label>
                    <input 
                      type="number" 
                      step="0.001" 
                      v-model.number="newCreateProductFraccion" 
                      min="0"
                      class="form-control text-xs h-26 px-1 text-right" 
                    />
                  </div>
                  
                  <button type="button" class="btn btn-secondary h-26 d-flex flex-center text-xs px-2" @click="addCreateItem">
                    <i class="ph ph-plus"></i> Añadir
                  </button>
                </div>
              </div>

            </div>
            
            <div class="modal-footer p-3">
              <button type="button" class="btn btn-secondary" @click="showCreateModal = false">
                <i class="ph ph-x"></i> Cancelar
              </button>
              <button type="submit" class="btn btn-primary" :disabled="savingCreate">
                <i class="ph ph-spinner spinner" v-if="savingCreate"></i>
                <i class="ph ph-floppy-disk" v-else></i> 
                {{ savingCreate ? 'Registrando...' : 'Registrar Pedido' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Eliminar Pedido -->
    <Teleport to="body">
      <div v-if="pedidoToDelete" class="win-dialog-overlay" @mousedown.self="pedidoToDelete = null">
        <div class="win-dialog">
          <div class="win-dialog-titlebar">
            <span class="win-dialog-titlebar-text">Confirmar Eliminación</span>
            <button class="win-dialog-close" @click="pedidoToDelete = null">✕</button>
          </div>
          <div class="win-dialog-body">
            <i class="ph ph-warning-circle win-dialog-icon text-red"></i>
            <p class="win-dialog-msg">
              ¿Estás seguro de que deseas eliminar por completo el pedido <strong>{{ pedidoToDelete.codigo }}</strong>?<br><br>Esta acción eliminará de forma irreversible el pedido y todos sus productos vinculados.
            </p>
          </div>
          <div class="win-dialog-footer">
            <button class="win-dialog-btn win-dialog-btn-ok" @click="deletePedido">Sí</button>
            <button class="win-dialog-btn" @click="pedidoToDelete = null">No</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Envío Pedido -->
    <Teleport to="body">
      <div v-if="showConfirmEnvioModal" class="win-dialog-overlay" @mousedown.self="showConfirmEnvioModal = false">
        <div class="win-dialog dialog-md">
          <div class="win-dialog-titlebar">
            <span class="win-dialog-titlebar-text">Confirmar Envío del Pedido</span>
            <button class="win-dialog-close" @click="showConfirmEnvioModal = false">✕</button>
          </div>
          <div class="win-dialog-body p-4">
            <i class="ph ph-truck win-dialog-icon text-success text-3xl"></i>
            <p class="win-dialog-msg mt-2 line-relaxed">
              ¿Estás seguro de confirmar el envío del pedido <strong>{{ editForm.codigo }}</strong>?<br><br>
              Se descontará del stock los siguientes pesos enviados:
            </p>
            <div class="max-h-200 overflow-y-auto mt-2">
              <table class="table-full text-xs border-collapse">
                <thead>
                  <tr class="bg-secondary border-b">
                    <th class="text-left p-1 text-primary">Código</th>
                    <th class="text-left p-1 text-primary">Producto</th>
                    <th class="text-right p-1 text-primary">Peso Env. (kg)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in itemsConPeso" :key="item.codigo_producto" class="border-b-subtle">
                    <td class="p-1 text-primary"><strong>{{ item.codigo_producto }}</strong></td>
                    <td class="p-1 text-primary">{{ item.Producto?.nombre || '-' }}</td>
                    <td class="p-1 text-right font-bold text-primary">{{ parseFloat(item.peso_enviado).toFixed(3) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-if="itemsConPeso.length === 0" class="card-alert-inset text-secondary text-xs text-center mt-2 p-3">
              <i class="ph ph-warning-circle text-lg text-warning"></i><br>
              No hay items con peso enviado > 0. Completa la columna "Peso Env.(kg)" antes de confirmar.
            </div>

            <!-- Advertencia Informativa de Stock Negativo (NO bloqueante) -->
            <div v-if="itemsConStockNegativo.length > 0" class="alert-stock-negative mt-2">
              <div class="font-bold text-danger d-flex items-center gap-1 mb-1">
                <i class="ph ph-warning-circle text-base text-danger"></i>
                Atención: {{ itemsConStockNegativo.length }} producto(s) quedará(n) con stock negativo en CD:
              </div>
              <ul class="stock-negative-list text-danger-light">
                <li v-for="item in itemsConStockNegativo" :key="item.codigo_producto">
                  <strong>{{ item.codigo_producto }}</strong> ({{ item.Producto?.nombre || '-' }}): Stock actual {{ getStockCD(item).toFixed(2) }} kg, Descontando {{ parseFloat(item.peso_enviado).toFixed(2) }} kg
                </li>
              </ul>
            </div>

            <div v-if="confirmError" class="alert-box error mt-3 text-xs">
              {{ confirmError }}
            </div>
          </div>
          <div class="win-dialog-footer">
            <button 
              class="win-dialog-btn win-dialog-btn-ok" 
              :disabled="itemsConPeso.length === 0 || confirmingPedido" 
              @click="confirmarPedido"
            >
              <i class="ph ph-spinner spinner me-1" v-if="confirmingPedido"></i>
              {{ confirmingPedido ? 'Procesando...' : 'Sí, Confirmar Envío' }}
            </button>
            <button class="win-dialog-btn" @click="showConfirmEnvioModal = false">Cancelar</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Control de Ítems Enviados -->
    <Teleport to="body">
      <div v-if="showControlModal" class="win-dialog-overlay" @mousedown.self="closeControlModal">
        <div class="win-dialog dialog-md">
          <div class="win-dialog-titlebar">
            <span class="win-dialog-titlebar-text">Pre Despacho</span>
            <button class="win-dialog-close" @click="closeControlModal">✕</button>
          </div>
          <div class="win-dialog-body p-4">
            <!-- Barra de Progreso y Porcentaje -->
            
            <!-- Card del Ítem Actual -->
            <div v-if="currentControlItem" class="card card-control-item">
              <div>
                <h4 class="m-0 mb-2 text-base font-bold text-secondary line-normal">
                  {{ currentControlItem.Producto?.nombre || 'Sin nombre' }}
                </h4>

                <!-- Bloque de Código de Barras (Número e Imagen SVG) -->
                <div class="barcode-box-control">
                  <div class="text-sm font-extrabold font-mono text-primary mb-1 tracking-wide">
                    <i class="ph ph-barcode text-base me-1 v-align-mid text-primary"></i>
                    CÓDIGO BARRAS: {{ currentControlItem.codigo_producto }}
                  </div>
                  
                  <div class="barcode-white-wrapper">
                    <div 
                      v-html="generateBarcodeSVG(currentControlItem.codigo_producto)" 
                      class="d-flex flex-center"
                    ></div>
                  </div>
                </div>

                <div class="control-weight-display">
                  <div>
                    <span class="text-xs text-muted d-block font-bold text-uppercase tracking-wide">Código Interno</span>
                    <span class="text-3xl font-extrabold text-primary">
                      {{ currentControlItem.codigo_producto }}
                    </span>
                  </div>
                  <div class="text-right">
                    <span class="text-xs text-muted d-block font-bold text-uppercase tracking-wide">Peso / Frac</span>
                    <span class="text-3xl font-extrabold text-success">
                      {{ parseFloat(currentControlWeight).toFixed(3) }} kg
                    </span>
                  </div>

                </div>
              </div>
              
            </div>
            
            <!-- Estado Finalizado -->
            <div v-else class="card p-5 border-bevel bg-window text-center">
              <i class="ph ph-check-circle text-4xl text-success mb-2"></i>
              <h4 class="m-0 mb-2 text-lg font-bold text-primary">
                Control Completado
              </h4>
              <p class="text-xs text-secondary m-0">
                Se han verificado todos los ítems con peso en este pedido de forma exitosa.
              </p>
            </div>
            <div class="mb-4">
              <div class="control-progress-bar-track">
                <div :style="{ width: controlProgressPercentage + '%' }" class="control-progress-fill"></div>
              </div>
            </div>
          </div>
          
          <div class="win-dialog-footer flex-between-center p-3">
            <div>
              <button 
                v-if="currentControlIndex > 0" 
                class="win-dialog-btn" 
                @click="prevControlItem"
              >
                <i class="ph ph-arrow-left me-1"></i> Anterior
              </button>
            </div>
            <div class="d-flex gap-2">
              <button 
                v-if="currentControlItem"
                ref="btnNextControl"
                class="win-dialog-btn win-dialog-btn-ok" 
                @click="nextControlItem"
              >
                Siguiente <i class="ph ph-arrow-right ms-1"></i>
              </button>
              <button 
                v-else
                ref="btnFinishControl"
                class="win-dialog-btn win-dialog-btn-ok" 
                @click="closeControlModal"
              >
                Finalizar
              </button>
              <button class="win-dialog-btn" @click="closeControlModal">Cerrar</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- MODAL XL DE CÓDIGOS DE BARRA PARA PEDIDOS -->
    <Teleport to="body">
      <div v-if="showBarcodeModal" class="win-dialog-overlay modal-overlay-flex z-9999">
        <div class="win-dialog modal-barcode-dialog">
          
          <!-- Header del Modal -->
          <div class="win-dialog-header modal-header-barcode-navy flex-between-center text-white">
            <span class="font-extrabold text-base d-flex items-center gap-2">
              <i class="ph ph-barcode text-xl"></i>
              Código de Barras - Pedido Nº {{ selectedPedidoForBarcodes?.codigo || selectedPedidoForBarcodes?.id }}
            </span>
            <button @click="showBarcodeModal = false" class="win-dialog-close">✕</button>
          </div>

          <!-- Subheader Info + Paginador -->
          <div class="p-3 bg-secondary border-b-subtle flex-between-center flex-wrap gap-2">
            <div class="text-sm d-flex items-center gap-4 flex-wrap">
              <div>
                <strong>Sucursal:</strong> {{ selectedPedidoForBarcodes?.sucursal || '-' }}
                <span v-if="selectedPedidoForBarcodes?.fecha" class="ms-3">
                  <strong>Fecha:</strong> {{ formatDate(selectedPedidoForBarcodes.fecha) }}
                </span>
              </div>
              <span class="badge-keyboard-hint">
                <i class="ph ph-keyboard me-1"></i> Teclas ← / → para navegar
              </span>
            </div>
            
            <!-- Contador y Controles de Navegación -->
            <div class="d-flex items-center gap-2">
              <button 
                class="win-dialog-btn btn-nav-step font-extrabold text-sm" 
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
                class="win-dialog-btn btn-nav-step font-extrabold text-sm" 
                @click="nextBarcode" 
                :disabled="barcodeItems.length <= 1"
                title="Ver producto siguiente (Tecla Flecha Derecha)"
              >
                Siguiente <i class="ph ph-caret-right"></i>
              </button>
            </div>
          </div>

          <!-- Cuerpo del Modal (Tarjeta XL Clickeable) -->
          <div class="p-5 text-center">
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

              <!-- Código del Producto (Code 128) -->
              <div class="d-flex flex-center gap-5 flex-wrap mt-1">
                <div class="text-base font-black text-secondary tracking-wide text-uppercase">
                  CÓDIGO PRODUCTO: <span class="text-info font-mono text-xl">{{ currentBarcodeItem.codigo }}</span>
                </div>
              </div>

              <!-- Nombre del Producto -->
              <div class="text-xl font-black text-primary my-2 line-tight">
                {{ currentBarcodeItem.nombre }}
              </div>

              <!-- Código de Barras SVG Optimizado para Escáner en Pantalla -->
              <div class="barcode-svg-container mx-auto mb-4">
                <div v-html="generateBarcodeSVG(currentBarcodeItem.codigo, { scale: 2.4, height: 85, fontSize: 18, maxWidth: '360px' })"></div>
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
          <div class="win-dialog-footer modal-footer-bordered flex-between-center p-3">
            <button class="win-dialog-btn d-flex items-center gap-1 font-extrabold" @click="imprimirCodigosModal">
              <i class="ph ph-printer text-lg text-info"></i> Imprimir Todos los Códigos
            </button>
            
            <button class="win-dialog-btn win-dialog-btn-ok font-extrabold px-5" @click="showBarcodeModal = false">
              Cerrar
            </button>
          </div>

        </div>
      </div>
    </Teleport>

    <!-- MODAL DE VINCULACIÓN MANUAL CON EGRESO BLOCK WMS -->
    <Teleport to="body">
      <div v-if="showVincularModal" class="win-dialog-overlay modal-overlay-flex z-9999 p-4" @click.self="showVincularModal = false">
        <div class="win-dialog modal-vincular-dialog">
          
          <!-- Header -->
          <div class="win-dialog-header modal-header-red flex-between-center text-white flex-shrink-0">
            <span class="font-extrabold text-base d-flex items-center gap-2">
              <i class="ph ph-link text-lg"></i>
              Vincular Egreso de Block WMS al Pedido
            </span>
            <button @click="showVincularModal = false" class="win-dialog-close">✕</button>
          </div>

          <!-- Info del Pedido actual -->
          <div class="bg-secondary p-3 border-b-subtle text-sm flex-between-center flex-wrap gap-2 flex-shrink-0">
            <div>
              <strong>Pedido:</strong> <span class="font-mono font-bold text-danger">{{ selectedPedido?.codigo }}</span>
              <span class="ms-4">
                <strong>Sucursal:</strong> {{ selectedPedido?.sucursal || '-' }}
                <span v-if="vincularDepotLabel" class="badge badge-info ms-2 font-mono text-xs">{{ vincularDepotLabel }}</span>
              </span>
            </div>
            <div>
              <strong>Fecha Pedido:</strong> {{ formatDate(selectedPedido?.fecha) }}
            </div>
          </div>

          <!-- Contenido del Modal -->
          <div class="p-4 overflow-y-auto flex-1 d-flex flex-col gap-4 min-h-0">

            
            <!-- Entrada Directa del Nº de Orden o Remito -->
            <div class="card card-input-box">
              <label class="text-sm font-extrabold text-primary d-block mb-1">
                Nº de Orden de Egreso o Documento en Block WMS *
              </label>
              <div class="d-flex gap-2 items-center">
                <input 
                  type="text" 
                  v-model="vincularOrdenInput" 
                  placeholder="Ej: 10542 o R-0001-00045678..." 
                  class="form-control font-bold text-base h-38" 
                  @keydown.enter.prevent="ejecutarBusquedaBlock"
                />
                <button 
                  type="button" 
                  class="btn btn-secondary h-38 px-4 font-extrabold d-flex items-center gap-1 nowrap" 
                  @click="ejecutarBusquedaBlock"
                  :disabled="loadingBusquedaBlock"
                >
                  <i class="ph ph-spinner spinner" v-if="loadingBusquedaBlock"></i>
                  <i class="ph ph-magnifying-glass" v-else></i>
                  Buscar en Block
                </button>
                <button 
                  type="button" 
                  class="btn btn-secondary h-38 px-3 font-bold d-flex items-center gap-1 nowrap" 
                  @click="consultarEgresosBlockParaVincular"
                  :disabled="loadingBusquedaBlock"
                  title="Listar órdenes de los últimos 15 días"
                >
                  <i class="ph ph-spinner spinner" v-if="loadingBusquedaBlock"></i>
                  <i class="ph ph-list-magnifying-glass" v-else></i>
                  Listar
                </button>
              </div>
              <small class="text-muted text-xs mt-1 d-block">
                Puedes tipear directamente el número de orden de egreso de Block y vincular, o presionar "Listar" para ver las órdenes de los últimos 15 días (Site: {{ vincularSiteId }}).
              </small>
            </div>

            <!-- Lista de Egresos Encontrados en Block -->
            <div v-if="vincularOrdenesList.length > 0" class="border-bevel max-h-220 overflow-y-auto">
              <table class="access-table table-full text-xs border-collapse">
                <thead>
                  <tr class="table-head-sticky">
                    <th class="cell-head-sm text-center col-w-15">Nº Orden</th>
                    <th class="cell-head-sm text-left col-w-28">Destino / Entidad</th>
                    <th class="cell-head-sm text-left col-w-25">Documento</th>
                    <th class="cell-head-sm text-center col-w-14">Fecha</th>
                    <th class="cell-head-sm text-right col-w-18">Total kg</th>
                    <th class="cell-head-sm text-center col-w-10">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  <tr 
                    v-for="o in vincularOrdenesList" 
                    :key="o.orden"
                    :class="[vincularOrdenInput === o.orden ? 'row-selected-red' : '', 'border-b-subtle cursor-pointer']"
                    @click="seleccionarOrdenParaVincular(o)"
                  >
                    <td class="cell-data-sm text-center font-mono font-bold text-danger">
                      {{ o.orden }}
                    </td>
                    <td class="cell-data-sm font-bold">{{ o.destino }}</td>
                    <td class="cell-data-sm">{{ o.documento }}</td>
                    <td class="cell-data-sm text-center">{{ o.fechaCierre }}</td>
                    <td class="cell-data-sm text-right font-bold text-danger">
                      {{ (o.totalKilosDespachados || 0).toFixed(3) }} kg
                    </td>
                    <td class="cell-data-sm text-center">
                      <button 
                        type="button" 
                        class="btn btn-sm btn-choose-row"
                        :class="vincularOrdenInput === o.orden ? 'btn-primary' : 'btn-secondary'"
                        @click.stop="seleccionarOrdenParaVincular(o)"
                      >
                        {{ vincularOrdenInput === o.orden ? '✓ Elegida' : 'Elegir' }}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-else-if="busquedaRealizada && !loadingBusquedaBlock" class="text-center p-3 text-muted text-xs">
              No se encontraron órdenes de egreso con los filtros ingresados.
            </div>

            <!-- Orden Seleccionada Info Preview -->
            <div v-if="ordenSeleccionadaObj" class="card-selected-preview flex-between-center">
              <div>
                <strong>Orden Seleccionada: #{{ ordenSeleccionadaObj.orden }}</strong><br>
                <span>Destino: {{ ordenSeleccionadaObj.destino }} | Kilos: {{ (ordenSeleccionadaObj.totalKilosDespachados || 0).toFixed(3) }} kg ({{ ordenSeleccionadaObj.items?.length || 0 }} productos)</span>
              </div>
              <span class="badge badge-success text-xs py-1 px-2">Lista para vincular</span>
            </div>

          </div>

          <!-- Footer -->
          <div class="win-dialog-footer modal-footer-bordered flex-between-center p-3 flex-shrink-0">
            <button type="button" class="win-dialog-btn" @click="showVincularModal = false">
              Cancelar
            </button>

            <button 
              type="button" 
              class="win-dialog-btn win-dialog-btn-ok btn-success-filled font-extrabold d-flex items-center gap-1" 
              :disabled="!vincularOrdenInput || savingVinculacion"
              @click="guardarVinculacionManual"
            >
              <i class="ph ph-spinner spinner" v-if="savingVinculacion"></i>
              <i class="ph ph-link" v-else></i>
              Confirmar Vinculación
            </button>
          </div>

        </div>
      </div>
    </Teleport>

    <!-- Contenedor exclusivo para impresión física / PDF -->
    <div v-if="activePrintPedido" class="print-only-container d-none">
      <div class="print-header">
        <div class="flex-between-start">
          <div>
            <h1 class="font-mono font-bold m-0 text-2xl text-black">CDF GESTIÓN</h1>
            <p class="font-mono text-xs mt-1 m-0 text-black">Control de Distribución y Fraccionamiento</p>
          </div>
          <div class="text-right font-mono">
            <h2 class="m-0 text-xl font-bold text-black">REMITO DE PREPARACIÓN</h2>
            <p class="mt-1 m-0 text-xs text-black">Documento de Uso Interno</p>
          </div>
        </div>
        
        <div class="print-meta-grid">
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
          <tr>
            <th class="w-col-15">Código</th>
            <th class="w-col-45">Nombre</th>
            <th class="w-col-20 text-right">Peso</th>
            <th class="w-col-20 text-right">Piezas</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in activePrintPedido.items" :key="item.id">
            <td>
              <strong>{{ item.codigo_producto }}</strong>
            </td>
            <td>
              {{ item.Producto?.nombre || 'Producto sin nombre cargado' }}
            </td>
            <td class="text-right font-bold">
              {{ getPrintArmadoPeso(item.codigo_producto) }}
            </td>
            <td class="text-right font-bold">
              {{ getPrintArmadoPiezas(item.codigo_producto) }}
            </td>
          </tr>
          <tr v-if="!activePrintPedido.items || activePrintPedido.items.length === 0">
            <td colspan="4" class="p-3 text-center text-xs text-muted">
              No hay productos registrados en este pedido.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>

    <!-- VISTA 2: DETALLES REQUERIDOS (MATRIZ POR SUCURSALES Y PRODUCTOS) -->
    <div v-if="!selectedPedido && activeMainTab === 'detalles'" class="animate-fade">
      
      <!-- Header de la Vista -->
      <div class="page-header">
        <div class="header-content">
          <h2 class="page-title"><i class="ph ph-table text-blue"></i> Detalles Requeridos</h2>
          <p class="page-description">Matriz consolidada de cantidades solicitadas por sucursal en pedidos Pendientes o En Preparación.</p>
        </div>
        <div class="header-actions mt-2 d-flex gap-2 flex-wrap">
          <button class="btn btn-secondary d-flex items-center gap-1" @click="exportarDetallesRequeridosExcel" :disabled="matrizDetallesRequeridos.length === 0">
            <i class="ph ph-file-xls text-green text-base"></i> Exportar Excel
          </button>
          <button class="btn btn-secondary d-flex items-center gap-1" @click="fetchPedidos" :disabled="loading">
            <i class="ph ph-spinner spinner" v-if="loading"></i>
            <i class="ph ph-arrows-clockwise" v-else></i> Actualizar Datos
          </button>
        </div>
      </div>

      <!-- Tarjetas de Resumen KPI -->
      <div class="grid-responsive-panels gap-3 mb-4">
        <div class="status-card info">
          <div class="status-card-body">
            <div class="status-card-info">
              <span class="status-card-title">Productos Requeridos</span>
              <span class="status-card-value text-blue">{{ matrizDetallesRequeridos.length }}</span>
            </div>
            <i class="ph ph-package status-card-icon"></i>
          </div>
        </div>

        <div class="status-card warning">
          <div class="status-card-body">
            <div class="status-card-info">
              <span class="status-card-title">Sucursales Solicitantes</span>
              <span class="status-card-value text-orange">{{ sucursalesRequeridas.length }}</span>
            </div>
            <i class="ph ph-storefront status-card-icon"></i>
          </div>
        </div>

        <div class="status-card success">
          <div class="status-card-body">
            <div class="status-card-info">
              <span class="status-card-title">Total Solicitado</span>
              <span class="status-card-value text-green">{{ totalesPorSucursal.granTotal.toFixed(3) }}</span>
            </div>
            <i class="ph ph-scales status-card-icon"></i>
          </div>
        </div>
      </div>

      <!-- Tabla Matriz en Card -->
      <div class="card p-0 border-bevel bg-window overflow-hidden">
        <div class="card-header card-header-navy flex-between-center flex-wrap gap-2">
          <span class="card-title text-white font-bold m-0 text-sm">
            Cantidades Pedidas por Sucursal (Pedidos Pendientes y En Preparación)
          </span>

          <!-- Buscador Predictivo -->
          <div class="search-mini-box w-220 h-28">
            <i class="ph ph-magnifying-glass text-secondary text-xs"></i>
            <input 
              type="text" 
              v-model="searchQueryDetalles" 
              placeholder="Buscar producto o código..." 
              class="search-mini-input w-full"
            />
            <button v-if="searchQueryDetalles" @click="searchQueryDetalles = ''" class="btn-clear-search">✕</button>
          </div>
        </div>

        <!-- Tabla Matriz Requeridos -->
        <div class="table-container table-matriz-wrapper">
          <table class="access-table table-full border-collapse text-xs">
            <thead>
              <tr class="table-head-sticky">
                <th class="cell-matriz-head text-center col-w-90 border-r-bevel">Cod</th>
                <th class="cell-matriz-head text-left min-w-220 border-r-bevel">Nombre</th>
                
                <!-- Columnas por Cada Sucursal -->
                <th 
                  v-for="suc in sucursalesRequeridas" 
                  :key="suc" 
                  class="th-matriz-sucursal"
                >
                  {{ suc }}
                </th>

                <!-- Columna Total Horizontal -->
                <th class="th-matriz-total">
                  TOTAL
                </th>
              </tr>
            </thead>
            <tbody>
              <tr 
                v-for="(row, idx) in matrizDetallesRequeridos" 
                :key="row.codigo"
                :class="[idx % 2 === 0 ? 'table-row-even' : 'table-row-odd', 'border-b-subtle']"
              >
                <td class="cell-matriz-data text-center font-black font-mono border-r-bevel">
                  {{ row.codigo }}
                </td>
                <td class="cell-matriz-data font-bold text-primary border-r-bevel">
                  {{ row.nombre }}
                </td>

                <!-- Celdas por Sucursal -->
                <td 
                  v-for="suc in sucursalesRequeridas" 
                  :key="suc"
                  class="cell-matriz-data text-right font-bold border-r-subtle"
                  :class="row.sucursales[suc] > 0 ? 'text-info' : 'text-muted'"
                >
                  {{ row.sucursales[suc] > 0 ? row.sucursales[suc].toFixed(3) : '-' }}
                </td>

                <!-- Total Fila -->
                <td class="td-matriz-total">
                  {{ row.total.toFixed(3) }}
                </td>
              </tr>

              <!-- Estado Vacío -->
              <tr v-if="matrizDetallesRequeridos.length === 0">
                <td :colspan="sucursalesRequeridas.length + 3" class="text-center p-5 text-muted">
                  <i class="ph ph-info text-2xl d-block mb-2"></i>
                  No se encontraron pedidos en estado 'Pendiente' o 'En preparación' para generar la matriz de detalles requeridos.
                </td>
              </tr>
            </tbody>

            <!-- Footer con Totales Verticales -->
            <tfoot v-if="matrizDetallesRequeridos.length > 0" class="tfoot-matriz">
              <tr class="font-black">
                <td class="cell-matriz-head text-center border-r-bevel">TOTALES</td>
                <td class="cell-matriz-head text-left border-r-bevel">Resumen acumulado por columna</td>
                
                <!-- Totales por Sucursal -->
                <td 
                  v-for="suc in sucursalesRequeridas" 
                  :key="suc"
                  class="cell-matriz-head text-right text-info border-r-subtle"
                >
                  {{ (totalesPorSucursal.sucursales[suc] || 0).toFixed(3) }}
                </td>

                <!-- Gran Total -->
                <td class="td-matriz-tfoot-total">
                  {{ totalesPorSucursal.granTotal.toFixed(3) }}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </div>
</template>

<script setup>
defineOptions({ name: 'Pedidos' })
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { useWinDialog } from '../composables/useWinDialog'
import { calcularPiezasProducto } from '../utils/calculoPiezas'
import { generateBarcodeSVG } from '../utils/barcode'
import * as XLSX from 'xlsx'

const route = useRoute()
const authStore = useAuthStore()
const { winConfirm } = useWinDialog()

// Pestaña activa principal
const activeMainTab = ref('pedidos') // 'pedidos' | 'detalles'
const searchQueryDetalles = ref('')

// Pedidos filtrados para Detalles Requeridos (solo Pendiente o Preparando/En preparación)
const pedidosRequeridos = computed(() => {
  return pedidos.value.filter(p => {
    const est = (p.estado || '').toLowerCase()
    return est.includes('pendien') || est.includes('prepar')
  })
})

// Lista única de sucursales que tienen pedidos requeridos
const sucursalesRequeridas = computed(() => {
  const set = new Set()
  pedidosRequeridos.value.forEach(p => {
    if (p.sucursal && p.sucursal.trim()) {
      set.add(p.sucursal.trim())
    }
  })
  return Array.from(set).sort()
})

// Matriz consolidada: Producto x Sucursales
const matrizDetallesRequeridos = computed(() => {
  const mapProd = new Map()

  pedidosRequeridos.value.forEach(p => {
    const sucName = (p.sucursal || 'Sin Sucursal').trim()
    const items = p.items || []

    items.forEach(item => {
      const cod = String(item.codigo_producto || item.Producto?.codigo || '-').trim()
      if (!cod || cod === '-') return

      const nom = item.Producto?.nombre || item.nombre || 'Desconocido'
      
      const cantFrac = parseFloat(item.fraccion || 0)
      const cantPieza = parseFloat(item.pieza || 0)
      const cantEnviada = parseFloat(item.peso_enviado || item.fraccion_enviada || 0)
      const cantReq = cantFrac > 0 ? cantFrac : (cantPieza > 0 ? cantPieza : cantEnviada)

      if (!mapProd.has(cod)) {
        mapProd.set(cod, {
          codigo: cod,
          nombre: nom,
          sucursales: {},
          total: 0
        })
      }

      const prodRow = mapProd.get(cod)
      if (!prodRow.sucursales[sucName]) {
        prodRow.sucursales[sucName] = 0
      }
      prodRow.sucursales[sucName] += cantReq
      prodRow.total += cantReq
    })
  })

  let list = Array.from(mapProd.values())

  if (searchQueryDetalles.value.trim()) {
    const q = searchQueryDetalles.value.trim().toLowerCase()
    list = list.filter(r => r.codigo.toLowerCase().includes(q) || r.nombre.toLowerCase().includes(q))
  }

  list.sort((a, b) => a.codigo.localeCompare(b.codigo, undefined, { numeric: true }))

  return list
})

// Totales verticales por sucursal y gran total acumulado
const totalesPorSucursal = computed(() => {
  const totMap = {}
  let granTotal = 0

  sucursalesRequeridas.value.forEach(suc => {
    totMap[suc] = 0
  })

  matrizDetallesRequeridos.value.forEach(row => {
    sucursalesRequeridas.value.forEach(suc => {
      const cant = row.sucursales[suc] || 0
      totMap[suc] += cant
    })
    granTotal += row.total
  })

  return {
    sucursales: totMap,
    granTotal
  }
})

// Exportar matriz Detalles Requeridos a Excel
const exportarDetallesRequeridosExcel = () => {
  if (matrizDetallesRequeridos.value.length === 0) return

  const sucs = sucursalesRequeridas.value

  const dataExport = matrizDetallesRequeridos.value.map(row => {
    const obj = {
      'Cod': row.codigo,
      'Nombre': row.nombre
    }
    sucs.forEach(suc => {
      obj[suc] = row.sucursales[suc] ? parseFloat(row.sucursales[suc].toFixed(3)) : 0
    })
    obj['TOTAL'] = parseFloat(row.total.toFixed(3))
    return obj
  })

  // Fila resumen de totales
  const totObj = {
    'Cod': 'TOTALES',
    'Nombre': 'Totales Generales'
  }
  sucs.forEach(suc => {
    totObj[suc] = parseFloat((totalesPorSucursal.value.sucursales[suc] || 0).toFixed(3))
  })
  totObj['TOTAL'] = parseFloat(totalesPorSucursal.value.granTotal.toFixed(3))
  dataExport.push(totObj)

  const worksheet = XLSX.utils.json_to_sheet(dataExport)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Detalles Requeridos')

  const fileName = `Detalles_Requeridos_${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(workbook, fileName)
}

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
    const cantDisp = formatCantidadItemDisplay(it)

    if (!mapProds.has(cod)) {
      mapProds.set(cod, {
        codigo: cod,
        nombre: nom,
        cantidadDisplay: cantDisp
      })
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
    const svgCode = generateBarcodeSVG(it.codigo, { scale: 1.5, height: 40 })
    return `
      <div style="border: 1.5px solid #000; padding: 6px 4px; text-align: center; page-break-inside: avoid; border-radius: 4px; background: #fff; display: flex; flex-direction: column; justify-content: space-between; min-height: 100px;">
        <div style="font-size: 10px; font-weight: bold; font-family: monospace; color: #000;">CÓD: ${it.codigo}</div>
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

// Estados reactivos
const pedidos = ref([])
const selectedPedido = ref(null)
const showDetailModal = ref(false)

const getInitialStatusFilter = () => {
  const est = route.query.estado
  if (est === 'historicos' || est === 'historico') return 'Historicos'
  if (est === 'pendientes' || est === 'pendiente') return 'Pendientes'
  return 'Todos'
}

const statusFilter = ref(getInitialStatusFilter())

watch(() => route.query.estado, (newEstado) => {
  if (newEstado === 'historicos' || newEstado === 'historico') {
    statusFilter.value = 'Historicos'
  } else if (newEstado === 'pendientes' || newEstado === 'pendiente') {
    statusFilter.value = 'Pendientes'
  } else if (newEstado === 'todos' || !newEstado) {
    statusFilter.value = 'Todos'
  }
})

// Paginación server-side para consultas extensas (Históricos / Todos)
const currentPage = ref(1)
const pageSize = ref(25)
const totalItems = ref(0)
const totalPages = ref(1)

const isServerPaginated = computed(() => {
  return statusFilter.value !== 'Pendientes'
})

const paginationFrom = computed(() => {
  if (totalItems.value === 0) return 0
  return (currentPage.value - 1) * pageSize.value + 1
})

const paginationTo = computed(() => {
  return Math.min(currentPage.value * pageSize.value, totalItems.value)
})

const goToPage = (p) => {
  const target = Math.max(1, Math.min(p, totalPages.value))
  if (target !== currentPage.value) {
    currentPage.value = target
    fetchPedidos()
  }
}

const onPageSizeChange = () => {
  currentPage.value = 1
  fetchPedidos()
}

let searchDebounceTimer = null
watch(searchQuery, () => {
  if (!isServerPaginated.value) return
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    currentPage.value = 1
    fetchPedidos()
  }, 350)
})

watch(statusFilter, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    currentPage.value = 1
    fetchPedidos()
  }
})

// Estados para Conciliación y Vinculación con Block WMS
const subTabPedido = ref('preparacion') // 'preparacion' | 'conciliacion'
const conciliacionData = ref([])
const loadingConciliacion = ref(false)
const showVincularModal = ref(false)
const vincularOrdenInput = ref('')
const vincularSiteId = ref('194326')
const vincularFechaDesde = ref('')
const vincularFechaHasta = ref('')
const vincularOrdenesList = ref([])
const ordenSeleccionadaObj = ref(null)
const loadingBusquedaBlock = ref(false)
const busquedaRealizada = ref(false)
const savingVinculacion = ref(false)

const cambiarASubTabConciliacion = () => {
  subTabPedido.value = 'conciliacion'
  if (selectedPedido.value && selectedPedido.value.wms_orden_egreso) {
    fetchConciliacion(selectedPedido.value)
  }
}

// Matriz de conciliación calculada reactivamente
const listaConciliacion = computed(() => {
  if (conciliacionData.value && conciliacionData.value.length > 0) {
    return conciliacionData.value
  }

  // Fallback si el pedido ya tiene wms_datos_items
  if (!selectedPedido.value) return []
  let itemsBlock = selectedPedido.value.wms_datos_items
  if (typeof itemsBlock === 'string') {
    try {
      itemsBlock = JSON.parse(itemsBlock)
    } catch (e) {
      itemsBlock = []
    }
  }
  if (!Array.isArray(itemsBlock)) itemsBlock = []
  if (itemsBlock.length === 0 && (!selectedPedido.value.items || selectedPedido.value.items.length === 0)) return []

  const blockMap = new Map()
  for (const bi of itemsBlock) {
    const c = String(bi.codigo || bi.codigo_productos || '').trim().toUpperCase()
    if (!c) continue
    if (!blockMap.has(c)) {
      blockMap.set(c, {
        codigo: c,
        nombre: String(bi.producto || bi.nombre || '').trim(),
        lotes: [],
        despachada: 0,
        ubicaciones: new Set()
      })
    }
    const bObj = blockMap.get(c)
    bObj.despachada += parseFloat(bi.despachada || bi.cantidad_actual || 0)
    if (bi.lote && !bObj.lotes.includes(bi.lote)) bObj.lotes.push(bi.lote)
    if (bi.ubicacion) bObj.ubicaciones.add(bi.ubicacion)
  }

  const result = []
  const processedBlockCodes = new Set()

  const pedItems = selectedPedido.value.items || []
  for (const pi of pedItems) {
    const codigo = String(pi.codigo_producto || '').trim().toUpperCase()
    
    // Buscar coincidencia exacta o sin ceros
    let blockData = blockMap.get(codigo)
    if (!blockData) {
      const unpadded = codigo.replace(/^0+/, '')
      if (unpadded) {
        blockData = blockMap.get(unpadded)
        if (!blockData) {
          for (const [k, v] of blockMap.entries()) {
            if (k.replace(/^0+/, '') === unpadded) {
              blockData = v
              break
            }
          }
        }
      }
    }

    if (blockData) {
      processedBlockCodes.add(blockData.codigo)
    }
    processedBlockCodes.add(codigo)

    const enviadoKg = blockData ? parseFloat(blockData.despachada.toFixed(3)) : 0
    const preparadoKg = parseFloat(pi.peso_enviado || 0)
    const pzasPed = parseInt(pi.pieza || 0, 10)
    const fracPed = parseFloat(pi.fraccion || 0)
    const pzasEnv = parseInt(pi.cantidad_enviada || 0, 10)
    const fracEnv = parseFloat(pi.fraccion_enviada || 0)

    const diffKg = parseFloat((enviadoKg - preparadoKg).toFixed(3))
    let estado = 'COINCIDE'

    if (enviadoKg === 0 && (preparadoKg > 0 || pzasPed > 0 || fracPed > 0)) {
      estado = 'FALTANTE_BLOCK'
    } else if (Math.abs(diffKg) > 0.05) {
      estado = 'DIFERENCIA'
    }

    result.push({
      codigo,
      nombre: pi.Producto?.nombre || blockData?.nombre || 'Producto sin nombre',
      pedido_piezas: pzasPed,
      pedido_fraccion: fracPed,
      pedido_display: pzasPed > 0 ? `${pzasPed} pz${pzasPed > 1 ? 's' : ''}` : (fracPed > 0 ? `${fracPed.toFixed(3)} kg` : '-'),
      preparado_piezas: pzasEnv,
      preparado_fraccion: fracEnv,
      preparado_kg: preparadoKg,
      no_envia: !!pi.no_envia,
      sin_stock: !!pi.sin_stock,
      enviado_kg: enviadoKg,
      lotes: blockData ? blockData.lotes.join(', ') : '',
      ubicaciones: blockData ? Array.from(blockData.ubicaciones).join(', ') : '',
      diferencia_kg: diffKg,
      estado_conciliacion: estado
    })
  }

  for (const [c, bObj] of blockMap.entries()) {
    if (!processedBlockCodes.has(c)) {
      result.push({
        codigo: c,
        nombre: bObj.nombre || 'Producto Extra en Block',
        pedido_piezas: 0,
        pedido_fraccion: 0,
        pedido_display: '-',
        preparado_piezas: 0,
        preparado_fraccion: 0,
        preparado_kg: 0,
        no_envia: false,
        sin_stock: false,
        enviado_kg: parseFloat(bObj.despachada.toFixed(3)),
        diferencia_kg: parseFloat(bObj.despachada.toFixed(3)),
        estado_conciliacion: 'EXTRA_BLOCK'
      })
    }
  }

  return result
})

const totalPreparadoConciliacion = computed(() => {
  return listaConciliacion.value.reduce((acc, i) => acc + (i.preparado_kg || 0), 0)
})

const totalEnviadoConciliacion = computed(() => {
  return listaConciliacion.value.reduce((acc, i) => acc + (i.enviado_kg || 0), 0)
})

const diferenciaNetaConciliacion = computed(() => {
  return parseFloat((totalEnviadoConciliacion.value - totalPreparadoConciliacion.value).toFixed(3))
})

const getConciliacionRowClass = (item) => {
  if (item.estado_conciliacion === 'FALTANTE_BLOCK') return 'row-conciliacion-faltante'
  if (item.estado_conciliacion === 'EXTRA_BLOCK') return 'row-conciliacion-extra'
  if (item.estado_conciliacion === 'DIFERENCIA') return 'row-conciliacion-diferencia'
  return ''
}

const getDiferenciaColorClass = (diff) => {
  if (Math.abs(diff) < 0.005) return 'text-success'
  if (diff > 0) return 'text-info'
  return 'text-danger'
}

const vincularSucursalObj = computed(() => {
  const sucName = String(selectedPedido.value?.sucursal || '').trim().toUpperCase()
  if (!sucName || !Array.isArray(listSucursales.value)) return null
  return listSucursales.value.find(s => String(s.sucursal || '').trim().toUpperCase() === sucName) || null
})

const vincularDepotLabel = computed(() => {
  const num = vincularSucursalObj.value?.numero
  if (num === null || num === undefined || num === '') return ''
  return `DEPOT ${String(num).trim().padStart(3, '0')}`
})

const getRangoUltimos15Dias = () => {
  const hoy = new Date()
  const hace15 = new Date(hoy)
  hace15.setDate(hoy.getDate() - 15)
  return {
    desde: hace15.toISOString().split('T')[0],
    hasta: hoy.toISOString().split('T')[0]
  }
}

const openVincularModal = async (pedido) => {
  if (!pedido) return
  vincularOrdenInput.value = pedido.wms_orden_egreso || ''
  ordenSeleccionadaObj.value = null
  vincularOrdenesList.value = []
  busquedaRealizada.value = false

  const rango = getRangoUltimos15Dias()
  vincularFechaDesde.value = rango.desde
  vincularFechaHasta.value = rango.hasta

  showVincularModal.value = true

  if (listSucursales.value.length === 0) {
    try {
      const sRes = await fetch('/api/sucursales')
      if (sRes.ok) {
        listSucursales.value = await sRes.json()
      }
    } catch (e) {
      console.warn('No se pudieron cargar sucursales para filtro DEPOT:', e)
    }
  }
}

const seleccionarOrdenParaVincular = (orden) => {
  ordenSeleccionadaObj.value = orden
  vincularOrdenInput.value = orden.orden
}

const ejecutarBusquedaBlock = async () => {
  consultarEgresosBlockParaVincular()
}

const consultarEgresosBlockParaVincular = async () => {
  loadingBusquedaBlock.value = true
  busquedaRealizada.value = true
  vincularOrdenesList.value = []

  try {
    if (listSucursales.value.length === 0) {
      try {
        const sRes = await fetch('/api/sucursales')
        if (sRes.ok) {
          listSucursales.value = await sRes.json()
        }
      } catch (e) {
        console.warn('No se pudieron cargar sucursales:', e)
      }
    }

    const rango = getRangoUltimos15Dias()
    const params = new URLSearchParams()
    if (vincularSiteId.value) params.append('siteId', vincularSiteId.value)
    params.append('fechaDesde', rango.desde)
    params.append('fechaHasta', rango.hasta)
    params.append('tipoComprobante', 'Egreso desde sucursal a otra SUC o al CD')

    const res = await fetch(`/api/wms/ordenes-egreso?${params.toString()}`)
    if (res.ok) {
      const data = await res.json()
      if (data.ok && Array.isArray(data.ordenes)) {
        // 1. Filtrar estrictamente por tipo de documento
        let filtradas = data.ordenes.filter(o =>
          String(o.documento || '').trim().toUpperCase().includes('EGRESO DESDE SUCURSAL A OTRA SUC O AL CD')
        )

        // 2. Filtrar por destino DEPOT 0xx / DEPOT 00x según el número de sucursal del pedido
        const numSuc = vincularSucursalObj.value?.numero
        if (numSuc !== null && numSuc !== undefined && numSuc !== '') {
          const numStr = String(numSuc).trim()
          const depotRegex = new RegExp(`DEPOT\\s*0*${numStr}(?!\\d)`, 'i')
          filtradas = filtradas.filter(o => depotRegex.test(String(o.destino || '')))
        }

        // 3. Filtro adicional si el usuario tipeó algo en el buscador
        const textoBusqueda = vincularOrdenInput.value.trim()
        if (textoBusqueda) {
          const q = textoBusqueda.toUpperCase()
          filtradas = filtradas.filter(o => 
            String(o.orden).toUpperCase().includes(q) ||
            String(o.documento || '').toUpperCase().includes(q) ||
            String(o.destino || '').toUpperCase().includes(q)
          )
        }

        vincularOrdenesList.value = filtradas

        // Seleccionar automáticamente si queda una sola orden coincidente
        if (filtradas.length === 1 && !textoBusqueda) {
          seleccionarOrdenParaVincular(filtradas[0])
        }
      }
    }
  } catch (error) {
    console.error('Error al consultar egresos de Block:', error)
  } finally {
    loadingBusquedaBlock.value = false
  }
}

const guardarVinculacionManual = async () => {
  if (!selectedPedido.value) return
  if (!vincularOrdenInput.value.trim()) {
    showAlert('Ingresa o selecciona un número de orden de Block.', 'error')
    return
  }

  savingVinculacion.value = true
  try {
    const payload = {
      ordenCodigo: vincularOrdenInput.value.trim(),
      siteId: vincularSiteId.value
    }
    if (ordenSeleccionadaObj.value) {
      payload.ordenData = ordenSeleccionadaObj.value
    }

    const res = await fetch(`/api/pedidos/${selectedPedido.value.id}/vincular-egreso`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    const data = await res.json()
    if (res.ok) {
      selectedPedido.value.wms_orden_egreso = data.pedido.wms_orden_egreso
      selectedPedido.value.wms_documento = data.pedido.wms_documento
      selectedPedido.value.wms_fecha_egreso = data.pedido.wms_fecha_egreso
      selectedPedido.value.wms_despachado_kg = data.pedido.wms_despachado_kg
      selectedPedido.value.wms_datos_items = data.pedido.wms_datos_items

      conciliacionData.value = data.conciliacion || []
      showVincularModal.value = false
      subTabPedido.value = 'conciliacion'
      showAlert('Egreso de Block vinculado correctamente al pedido.')
      fetchPedidos()
    } else {
      showAlert(data.error || 'Error al vincular el egreso de Block.', 'error')
    }
  } catch (error) {
    console.error('Error al guardar vinculación:', error)
    showAlert('Error de conexión al vincular egreso.', 'error')
  } finally {
    savingVinculacion.value = false
  }
}

const desvincularEgreso = async (pedido) => {
  if (!pedido) return
  if (!await winConfirm(`¿Deseas desvincular la orden de egreso de Block #${pedido.wms_orden_egreso} de este pedido?`, 'Confirmar Desvinculación')) {
    return
  }

  try {
    const res = await fetch(`/api/pedidos/${pedido.id}/desvincular-egreso`, {
      method: 'DELETE'
    })
    const data = await res.json()
    if (res.ok) {
      pedido.wms_orden_egreso = null
      pedido.wms_documento = null
      pedido.wms_fecha_egreso = null
      pedido.wms_despachado_kg = null
      pedido.wms_datos_items = null
      conciliacionData.value = []
      showAlert('Egreso desvinculado del pedido.')
      fetchPedidos()
    } else {
      showAlert(data.error || 'Error al desvincular egreso.', 'error')
    }
  } catch (error) {
    console.error('Error al desvincular:', error)
    showAlert('Error de conexión al desvincular.', 'error')
  }
}

const fetchConciliacion = async (pedido) => {
  if (!pedido || !pedido.id) return
  loadingConciliacion.value = true
  try {
    const res = await fetch(`/api/pedidos/${pedido.id}/conciliacion`)
    if (res.ok) {
      const data = await res.json()
      conciliacionData.value = data.conciliacion || []
    }
  } catch (error) {
    console.error('Error al consultar conciliación:', error)
  } finally {
    loadingConciliacion.value = false
  }
}

const exportarConciliacionExcel = () => {
  if (listaConciliacion.value.length === 0) return
  const ped = selectedPedido.value
  const dataExport = listaConciliacion.value.map(it => ({
    'Cód SKU': it.codigo,
    'Producto': it.nombre,
    'Pedido': it.pedido_display,
    'Preparado (kg)': parseFloat((it.preparado_kg || 0).toFixed(3)),
    'Enviado Block (kg)': parseFloat((it.enviado_kg || 0).toFixed(3)),
    'Diferencia (kg)': parseFloat((it.diferencia_kg || 0).toFixed(3)),
    'Estado': it.estado_conciliacion === 'COINCIDE' ? 'Coincide' :
              (it.estado_conciliacion === 'DIFERENCIA' ? 'Desvío' :
              (it.estado_conciliacion === 'FALTANTE_BLOCK' ? 'Faltante en Block' : 'Extra en Block'))
  }))

  dataExport.push({
    'Cód SKU': 'TOTALES',
    'Producto': 'Resumen General',
    'Pedido': '-',
    'Preparado (kg)': parseFloat(totalPreparadoConciliacion.value.toFixed(3)),
    'Enviado Block (kg)': parseFloat(totalEnviadoConciliacion.value.toFixed(3)),
    'Diferencia (kg)': parseFloat(diferenciaNetaConciliacion.value.toFixed(3)),
    'Estado': Math.abs(diferenciaNetaConciliacion.value) <= 0.05 ? 'OK' : 'Diferencia Global'
  })

  const ws = XLSX.utils.json_to_sheet(dataExport)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Conciliación')

  const fileName = `Conciliacion_${ped?.codigo || 'Pedido'}_Block_${ped?.wms_orden_egreso || 'SN'}.xlsx`
  XLSX.writeFile(wb, fileName)
}

// Consulta de Stock por Ubicación / Sucursal Destino (Usando el ID de BBDD MariaDB de Sucursal)
const sucursalStockMap = ref({})
const loadingSucursalStock = ref(false)
const listSucursales = ref([])

const normalizeText = (str) => {
  return String(str || '')
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

const fetchSucursalStockForPedido = async (pedido) => {
  if (!pedido) {
    sucursalStockMap.value = {}
    return
  }

  loadingSucursalStock.value = true
  sucursalStockMap.value = {}

  try {
    // 1. Cargar lista de sucursales de MariaDB desde /api/sucursales si no está en memoria
    if (listSucursales.value.length === 0) {
      try {
        const sRes = await fetch('/api/sucursales')
        if (sRes.ok) {
          listSucursales.value = await sRes.json()
        }
      } catch (e) {}
    }

    // 2. Determinar la sucursal del pedido y sus datos de coincidencia
    const rawSucVal = String(pedido.sucursal || '').trim()
    const normRawSucVal = normalizeText(rawSucVal)

    const foundSuc = listSucursales.value.find(s => 
      String(s.id) === rawSucVal || 
      String(s.numero) === rawSucVal ||
      normalizeText(s.sucursal) === normRawSucVal ||
      (s.Ubicacion && normalizeText(s.Ubicacion.nombre) === normRawSucVal)
    )

    const normFoundName = foundSuc ? normalizeText(foundSuc.sucursal) : ''
    const normFoundUbi = (foundSuc && foundSuc.Ubicacion) ? normalizeText(foundSuc.Ubicacion.nombre) : ''
    const numPadded = foundSuc && foundSuc.numero ? String(foundSuc.numero).padStart(2, '0') : ''
    const siteIdStr = foundSuc ? String(foundSuc.id) : ''

    console.log(`[Pedidos] Consultando stock WMS para sucursal: val="${rawSucVal}", foundName="${normFoundName}", foundUbi="${normFoundUbi}", num="${numPadded}"`)

    // 3. Consultar stock invocando el endpoint POST /api/wms/stock-sucursales
    const res = await fetch('/api/wms/stock-sucursales', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        codigoProducto: ''
      })
    })

    if (res.ok) {
      const data = await res.json()
      if (data.ok && Array.isArray(data.items)) {
        const map = {}
        data.items.forEach(i => {
          const normSiteStr = normalizeText(i.sucursal)

          const isMatch = (normRawSucVal && (normSiteStr.includes(normRawSucVal) || normRawSucVal.includes(normSiteStr))) ||
                          (normFoundName && (normSiteStr.includes(normFoundName) || normFoundName.includes(normSiteStr))) ||
                          (normFoundUbi && (normSiteStr.includes(normFoundUbi) || normFoundUbi.includes(normSiteStr))) ||
                          (numPadded && normSiteStr.includes(numPadded)) ||
                          (siteIdStr && normSiteStr.includes(siteIdStr))

          if (isMatch && i.codigo) {
            const rawCode = String(i.codigo).trim()
            const unpaddedCode = rawCode.replace(/^0+/, '')
            const stockVal = parseFloat(i.stock) || 0

            map[rawCode] = stockVal
            if (unpaddedCode) {
              map[unpaddedCode] = stockVal
            }
          }
        })
        console.log('[Pedidos] sucursalStockMap final:', map)
        sucursalStockMap.value = map
      }
    }
  } catch (err) {
    console.error('Error al consultar stock con ID de sucursal MariaDB:', err)
  } finally {
    loadingSucursalStock.value = false
  }
}

const getSucursalStockForItem = (item) => {
  if (!item) return 0.00
  const code = String(item.codigo_producto || item.codigo || '').trim()
  if (!code) return 0.00
  const codeUnpadded = code.replace(/^0+/, '')

  if (sucursalStockMap.value[code] !== undefined) {
    return sucursalStockMap.value[code]
  }
  if (sucursalStockMap.value[codeUnpadded] !== undefined) {
    return sucursalStockMap.value[codeUnpadded]
  }
  return 0.00
}

const formatStockVal = (val) => {
  if (val === undefined || val === null) return '0.00'
  const num = parseFloat(val)
  return isNaN(num) ? '0.00' : num.toFixed(2)
}

const getStockCD = (item) => {
  if (!item) return 0.00
  if (item.Producto && item.Producto.stock !== undefined && item.Producto.stock !== null) {
    return parseFloat(item.Producto.stock)
  }
  const code = item.codigo_producto || item.codigo
  if (code && catalogProducts.value.length > 0) {
    const found = catalogProducts.value.find(p => p.codigo === code)
    if (found && found.stock !== undefined && found.stock !== null) {
      return parseFloat(found.stock)
    }
  }
  return 0.00
}

const getStockColor = (val) => {
  if (val === undefined || val === null) return 'var(--text-muted)'
  const num = parseFloat(val || 0)
  return num <= 0 ? 'var(--accent-danger)' : 'var(--accent-success)'
}

const selectPedido = (p) => {
  selectedPedido.value = p
  isEditingMode.value = false
  subTabPedido.value = 'preparacion'
  conciliacionData.value = []
  fetchSucursalStockForPedido(p)
  if (p && p.wms_orden_egreso) {
    fetchConciliacion(p)
  }
}

const volverALaLista = () => {
  selectedPedido.value = null
  isEditingMode.value = false
}

const loading = ref(false)
const uploading = ref(false)
const selectedFile = ref(null)
const uploadResult = ref(null)
const showUploadModal = ref(false)
const expandedPedidos = ref({})
const alert = ref({ show: false, message: '', type: 'success' })

const fileInput = ref(null)

// Estados para el Modal de Control de Ítems
const showControlModal = ref(false)
const controlItems = ref([])
const currentControlIndex = ref(0)
const btnNextControl = ref(null)
const btnFinishControl = ref(null)

const currentControlItem = computed(() => {
  return controlItems.value[currentControlIndex.value] || null
})

const controlCheckedCount = computed(() => {
  return currentControlIndex.value
})

const controlProgressPercentage = computed(() => {
  if (controlItems.value.length === 0) return 0
  return Math.round((currentControlIndex.value / controlItems.value.length) * 100)
})

const currentControlWeight = computed(() => {
  if (!currentControlItem.value) return 0
  const p = parseFloat(currentControlItem.value.peso_enviado || 0)
  const f = parseFloat(currentControlItem.value.fraccion_enviada || 0)
  return p > 0 ? p : f
})

// Estados reactivos para la Edición de Pedidos
const catalogProducts = ref([])
const isEditingMode = ref(false)
const editingPedido = ref(null)
const editForm = ref({
  id: null,
  codigo: '',
  sucursal: '',
  fecha: '',
  estado: 'Pendiente',
  items: []
})

// Variables para agregar productos en el modal de edición
const selectedProductCode = ref('')
const newProductPiece = ref(0)
const newProductFraccion = ref(0)

const editProductSearchInput = ref('')
const selectedEditProduct = ref(null)

const handleEditProductInput = (selectedItem) => {
  if (selectedItem && typeof selectedItem === 'object' && selectedItem.codigo) {
    selectedEditProduct.value = selectedItem
    selectedProductCode.value = selectedItem.codigo
    editProductSearchInput.value = selectedItem.codigo
    return
  }
  const val = String(editProductSearchInput.value || '').trim()
  if (!val) {
    selectedEditProduct.value = null
    selectedProductCode.value = ''
    return
  }
  const found = catalogProducts.value.find(p => 
    String(p.codigo).toLowerCase() === val.toLowerCase() || 
    String(p.nombre).toLowerCase() === val.toLowerCase()
  )
  if (found) {
    selectedEditProduct.value = found
    selectedProductCode.value = found.codigo
  } else {
    selectedEditProduct.value = null
    selectedProductCode.value = val
  }
}

// Cambiar producto directamente en la fila de la tabla de edición
const changeItemProduct = (item, prodOrCode) => {
  if (!item) return
  if (prodOrCode && typeof prodOrCode === 'object' && prodOrCode.codigo) {
    item.codigo_producto = prodOrCode.codigo
    item.Producto = {
      ...(item.Producto || {}),
      nombre: prodOrCode.nombre,
      stock: prodOrCode.stock
    }
    return
  }
  const code = String(item.codigo_producto || '').trim()
  const found = catalogProducts.value.find(p => String(p.codigo) === code)
  if (found) {
    item.Producto = {
      ...(item.Producto || {}),
      nombre: found.nombre,
      stock: found.stock
    }
  }
}

// Obtener nombre del producto desde el catálogo
const getProductNombre = (codigo) => {
  if (!codigo) return ''
  const found = catalogProducts.value.find(p => String(p.codigo) === String(codigo))
  return found ? found.nombre : ''
}

const pedidoToDelete = ref(null)

// Estados reactivos para la Creación de Pedidos
const showCreateModal = ref(false)
const createForm = ref({
  codigo: '',
  sucursal: '',
  fecha: '',
  state: 'Pendiente',
  items: []
})
const selectedCreateProductCode = ref('')
const newCreateProductPiece = ref(0)
const newCreateProductFraccion = ref(0)

const createProductSearchInput = ref('')
const selectedCreateProduct = ref(null)

const handleCreateProductInput = (selectedItem) => {
  if (selectedItem && typeof selectedItem === 'object' && selectedItem.codigo) {
    selectedCreateProduct.value = selectedItem
    selectedCreateProductCode.value = selectedItem.codigo
    createProductSearchInput.value = selectedItem.codigo
    return
  }
  const code = String(createProductSearchInput.value || '').trim()
  if (!code) {
    selectedCreateProduct.value = null
    selectedCreateProductCode.value = ''
    return
  }
  const found = catalogProducts.value.find(p => 
    String(p.codigo).toLowerCase() === code.toLowerCase() || 
    String(p.nombre).toLowerCase() === code.toLowerCase()
  )
  if (found) {
    selectedCreateProduct.value = found
    selectedCreateProductCode.value = found.codigo
  } else {
    selectedCreateProduct.value = null
    selectedCreateProductCode.value = code
  }
}

// Búsqueda y Ordenación
const searchQuery = ref('')
const sortKey = ref('fecha')
const sortOrder = ref(-1) // Más recientes primero por defecto

// Mensajes interactivos
const showAlert = (msg, type = 'success') => {
  alert.value = { show: true, message: msg, type }
  setTimeout(() => { alert.value.show = false }, 4000)
}

// Cargar pedidos desde API
const fetchPedidos = async () => {
  loading.value = true
  try {
    const params = new URLSearchParams()
    const userRole = authStore.user?.rol?.toLowerCase() || ''
    if (userRole === 'sucursal' && authStore.user?.usuario) {
      params.append('sucursal', authStore.user.usuario)
    }

    if (statusFilter.value === 'Pendientes') {
      params.append('estado', 'pendientes')
    } else if (statusFilter.value === 'Historicos') {
      params.append('estado', 'historicos')
    } else if (statusFilter.value === 'Vinculados') {
      params.append('vinculacion', 'vinculados')
    } else if (statusFilter.value === 'NoVinculados') {
      params.append('vinculacion', 'no_vinculados')
    } else if (statusFilter.value && statusFilter.value !== 'Todos') {
      params.append('estado', statusFilter.value)
    }

    if (isServerPaginated.value) {
      params.append('page', String(currentPage.value))
      params.append('limit', String(pageSize.value))
      if (searchQuery.value && searchQuery.value.trim()) {
        params.append('search', searchQuery.value.trim())
      }
    }

    const queryString = params.toString() ? `?${params.toString()}` : ''
    const res = await fetch(`/api/pedidos${queryString}`)
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data)) {
        pedidos.value = data
        totalItems.value = data.length
        totalPages.value = 1
      } else {
        pedidos.value = Array.isArray(data.items) ? data.items : []
        totalItems.value = data.total ?? pedidos.value.length
        totalPages.value = data.totalPages || 1
        if (data.page) currentPage.value = data.page
      }

      if (selectedPedido.value) {
        const found = pedidos.value.find(p => p.id === selectedPedido.value.id)
        selectedPedido.value = found || null
        if (selectedPedido.value) {
          fetchSucursalStockForPedido(selectedPedido.value)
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

// Abrir Selector de Archivos al hacer click en la zona de drop
const triggerFileInput = () => {
  fileInput.value.click()
}

// Archivo Seleccionado
const onFileSelected = (e) => {
  const file = e.target.files[0]
  if (!file) return
  
  // Validar extensión
  const ext = file.name.split('.').pop().toLowerCase()
  if (ext !== 'xlsx' && ext !== 'xls') {
    showAlert('Por favor, selecciona únicamente archivos Excel (.xlsx o .xls)', 'error')
    clearFileSelection()
    return
  }

  selectedFile.value = file
}

const clearFileSelection = () => {
  selectedFile.value = null
  if (fileInput.value) fileInput.value.value = ''
}

// Subida de Archivo Excel FormData
const uploadFile = async () => {
  if (!selectedFile.value) return

  uploading.value = true
  uploadResult.value = null
  
  const formData = new FormData()
  formData.append('file', selectedFile.value)

  try {
    const res = await fetch('/api/pedidos/upload', {
      method: 'POST',
      body: formData // El navegador asigna el boundary y content-type multipart/form-data solo
    })

    const dataRes = await res.json()

    if (res.ok) {
      uploadResult.value = {
        mensaje: dataRes.mensaje || 'Carga completada con éxito.',
        pedidosRegistrados: dataRes.pedidosRegistrados ?? 0,
        pedidosOmitidos: dataRes.pedidosOmitidos ?? 0
      }
      
      showAlert('Planilla Excel cargada y procesada correctamente')
      clearFileSelection()
      fetchPedidos() // Recargar historial de pedidos
    } else {
      showAlert(dataRes.error || dataRes.mensaje || 'Ocurrió un error al procesar el Excel', 'error')
    }
  } catch (error) {
    console.error('Error uploading file:', error)
    showAlert('Error de red o conexión al subir el archivo', 'error')
  } finally {
    uploading.value = false
  }
}

// Expandir o Contraer items de Pedidos
const togglePedidoExpand = (id) => {
  expandedPedidos.value[id] = !expandedPedidos.value[id]
}

const activePrintPedido = ref(null)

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

const generateCode128SVG = (text, options = {}) => {
  const str = String(text || '').trim()
  if (!str) return ''

  const patterns = [
    "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
    "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
    "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
    "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
    "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
    "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
    "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
    "112412", "122114", "122411", "142112", "142411", "241211", "221114", "411122", "411221", "421112",
    "421221", "212141", "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113",
    "411311", "113141", "114131", "311141", "411131", "211412", "211214", "211232", "233111"
  ]
  const startB = 104
  const stopPattern = "2331112"

  const codes = [startB]
  let checksum = startB

  for (let i = 0; i < str.length; i++) {
    const charCode = str.charCodeAt(i)
    let val = charCode >= 32 && charCode <= 126 ? charCode - 32 : 0
    codes.push(val)
    checksum += val * (i + 1)
  }

  const checkVal = checksum % 103
  codes.push(checkVal)

  const quietZoneModules = 10
  const moduleWidth = options.moduleWidth || 1.8
  const barHeight = options.height || 45

  let rects = []
  let x = quietZoneModules * moduleWidth

  const renderPattern = (patStr) => {
    let isBar = true
    for (let j = 0; j < patStr.length; j++) {
      const w = parseInt(patStr[j], 10) * moduleWidth
      if (isBar) {
        rects.push(`<rect x="${x.toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${barHeight}" fill="#000000"/>`)
      }
      x += w
      isBar = !isBar
    }
  }

  for (const c of codes) {
    if (patterns[c]) renderPattern(patterns[c])
  }
  renderPattern(stopPattern)

  x += quietZoneModules * moduleWidth

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${x.toFixed(0)}" height="${barHeight + 20}" viewBox="0 0 ${x.toFixed(0)} ${barHeight + 20}">
    <rect width="100%" height="100%" fill="#ffffff"/>
    <g>${rects.join('')}</g>
    <text x="${(x / 2).toFixed(2)}" y="${barHeight + 14}" font-family="monospace" font-size="12" font-weight="bold" text-anchor="middle" fill="#000000">${str}</text>
  </svg>`
}

const printPedidoPdf = (pedido) => {
  if (!pedido || !pedido.items || pedido.items.length === 0) {
    showAlert('El pedido no contiene ítems para generar el PDF.', 'error')
    return
  }

  // Filtrar únicamente los productos que tengan peso o cantidad enviada cargada (> 0) y no tengan no_envia / sin_stock
  const itemsEnviadosFilter = pedido.items.filter(item => {
    if (item.no_envia || item.sin_stock) return false
    const peso = parseFloat(item.peso_enviado || 0)
    const frac = parseFloat(item.fraccion_enviada || 0)
    const pzas = parseInt(item.cantidad_enviada || 0, 10)
    return peso > 0 || frac > 0 || pzas > 0
  })

  if (itemsEnviadosFilter.length === 0) {
    showAlert('El pedido no posee ningún producto con peso/cantidad enviada cargada para generar etiquetas PDF.', 'error')
    return
  }

  const win = window.open('', '_blank', 'width=950,height=800')
  if (!win) {
    showAlert('Por favor permita las ventanas emergentes (pop-ups) en el navegador para ver el PDF.', 'error')
    return
  }

  const sucursal = pedido.sucursal || 'Sin Sucursal'
  const fechaStr = formatDate(pedido.fecha)
  const codigoPedido = pedido.codigo || 'S/N'

  const itemsHtml = itemsEnviadosFilter.map(item => {
    const cod = item.codigo_producto || '-'
    const nombre = item.Producto?.nombre || item.codigo_producto || 'Sin descripción'
    const barCodeText = item.codigo_producto || cod
    
    const pesoVal = parseFloat(item.peso_enviado || 0)
    const fracVal = parseFloat(item.fraccion_enviada || 0)
    const pzasVal = parseInt(item.cantidad_enviada || 0, 10)
    const kilosFinal = pesoVal > 0 ? pesoVal : fracVal
    
    let kilosDisplay = kilosFinal > 0 ? `${kilosFinal.toFixed(3)} kg` : (pzasVal > 0 ? `${pzasVal} pz` : '0.000 kg')

    const svgBarcode = generateBarcodeSVG(barCodeText, { scale: 1.6, height: 38 })

    return `
      <div class="product-card">
        <div class="product-header">
          <span class="product-code">CÓD: ${cod}</span>
          <span class="product-kilos">${kilosDisplay}</span>
        </div>
        <div class="product-name">${nombre}</div>
        <div class="barcode-container">
          ${svgBarcode}
        </div>
      </div>
    `
  }).join('')

  const fullContent = [
    '<!DOCTYPE html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8">',
    `<title>Etiquetas PDF - Pedido ${codigoPedido} (${sucursal})</title>`,
    '<style>',
    '@page { size: A4; margin: 8mm; }',
    '* { box-sizing: border-box; }',
    'body { font-family: "Nunito", Arial, sans-serif; margin: 0; padding: 10px; color: #0f172a; background: #ffffff; }',
    '.header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }',
    '.title { font-size: 18px; font-weight: 800; color: #0f172a; margin: 0; }',
    '.subtitle { font-size: 12px; color: #64748b; margin-top: 2px; font-weight: 600; }',
    '.meta-box { background: #f8fafc; border: 1px solid #cbd5e1; padding: 6px 12px; border-radius: 4px; font-size: 12px; display: flex; gap: 20px; margin-bottom: 12px; }',
    '.meta-item strong { color: #0f172a; }',
    '.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }',
    '.product-card { border: 1.5px solid #0f172a; border-radius: 4px; padding: 6px 8px; background: #ffffff; page-break-inside: avoid; display: flex; flex-direction: column; justify-content: space-between; min-height: 110px; }',
    '.product-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; margin-bottom: 4px; }',
    '.product-code { font-weight: 800; font-size: 11px; color: #ef4444; font-family: monospace; }',
    '.product-kilos { font-weight: 800; font-size: 12px; color: #16a34a; background: #f0fdf4; padding: 1px 6px; border-radius: 3px; border: 1px solid #bbf7d0; }',
    '.product-name { font-weight: 700; font-size: 11px; color: #0f172a; margin-bottom: 4px; line-height: 1.2; }',
    '.barcode-container { text-align: center; margin-top: auto; padding-top: 2px; }',
    '.barcode-container svg { max-width: 100%; height: auto; }',
    '.btn-print { padding: 6px 14px; background: #ef4444; color: white; border: none; border-radius: 4px; font-weight: 800; cursor: pointer; font-size: 13px; }',
    '@media print { body { padding: 0; } .no-print { display: none !important; } }',
    '</style>',
    '</head>',
    '<body>',
    '<div class="header">',
    '<div>',
    '<h1 class="title">REMITO / ETIQUETAS CON CÓDIGO DE BARRAS</h1>',
    `<div class="subtitle">Orden de Pedido Nº ${codigoPedido} — Sucursal ${sucursal}</div>`,
    '</div>',
    '<div class="no-print">',
    '<button class="btn-print" onclick="window.print()">📄 Imprimir / Guardar como PDF</button>',
    '</div>',
    '</div>',
    '<div class="meta-box">',
    `<div class="meta-item"><strong>Sucursal Destino:</strong> ${sucursal}</div>`,
    `<div class="meta-item"><strong>Fecha Emisión:</strong> ${fechaStr}</div>`,
    `<div class="meta-item"><strong>Total Ítems Enviados:</strong> ${itemsEnviadosFilter.length}</div>`,
    '</div>',
    `<div class="grid">${itemsHtml}</div>`,
    '<' + 'script>',
    'window.onload = () => { setTimeout(() => { window.print(); }, 300); };',
    '<' + '/script>',
    '</body>',
    '</html>'
  ].join('\n')

  win.document.write(fullContent)
  win.document.close()
}

const printPedido = (pedido) => {
  activePrintPedido.value = pedido
  setTimeout(() => {
    window.print()
  }, 100)
}

// Auxiliares
const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  const parts = dateStr.split('T')[0].split('-')
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  return dateStr
}

const formatDateDayMonth = (dateStr) => {
  if (!dateStr) return '-'
  const parts = dateStr.split('T')[0].split('-')
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}`
  }
  return dateStr
}

const getEstadoTextClass = (estado) => {
  if (estado === 'Pendiente') return 'status-text-pendiente'
  if (estado === 'Preparando' || estado === 'Procesando' || estado === 'Armando') return 'status-text-preparando'
  if (estado === 'Listo') return 'status-text-listo'
  if (estado === 'Enviado') return 'status-text-enviado'
  if (estado === 'Completado') return 'status-text-completado'
  return 'status-text-default'
}

const getPedidoPorcentajeClass = (p) => {
  const pct = getPedidoPorcentajeCompleto(p)
  if (pct === 100) return 'text-success'
  if (pct > 0) return 'text-primary'
  return 'text-muted'
}

const getPedidoPorcentajeCompleto = (p) => {
  if (!p) return 0
  if (p.estado === 'Enviado' || p.estado === 'Completado') return 100
  if (!p.items || p.items.length === 0) return 0

  let totalReq = 0
  let totalEnv = 0

  p.items.forEach(item => {
    const pzasReq = parseFloat(item.pieza || 0)
    const fracReq = parseFloat(item.fraccion || 0)
    const pzasEnv = parseFloat(item.cantidad_enviada || 0)
    const fracEnv = parseFloat(item.fraccion_enviada || 0)
    const pesoEnv = parseFloat(item.peso_enviado || 0)

    const pesoPieza = parseFloat(item.Producto?.peso_pieza || 0)
    const pesoFrac = parseFloat(item.Producto?.peso_fraccion || 0)

    let req = 0
    if (pesoPieza > 0 || pesoFrac > 0) {
      req = (pzasReq * (pesoPieza > 0 ? pesoPieza : 1)) + (fracReq * (pesoFrac > 0 ? pesoFrac : 1))
    } else {
      req = pzasReq + fracReq
    }

    if (req <= 0) req = 1

    let env = 0
    if (pesoEnv > 0) {
      env = pesoEnv
    } else if (pzasEnv > 0 || fracEnv > 0) {
      if (pesoPieza > 0 || pesoFrac > 0) {
        env = (pzasEnv * (pesoPieza > 0 ? pesoPieza : 1)) + (fracEnv * (pesoFrac > 0 ? pesoFrac : 1))
      } else {
        env = pzasEnv + fracEnv
      }
    } else if (item.no_envia || item.sin_stock) {
      env = req
    }

    totalReq += req
    totalEnv += Math.min(env, req)
  })

  if (totalReq <= 0) return 0
  const pct = Math.round((totalEnv / totalReq) * 100)
  return Math.min(100, Math.max(0, pct))
}

// Buscador predictivo reactivo
const filteredAndSortedPedidos = computed(() => {
  let result = [...pedidos.value]

  // Si el rol es Sucursal, forzar que solo vea sus propios pedidos
  const userRole = authStore.user?.rol?.toLowerCase() || ''
  if (userRole === 'sucursal' && authStore.user?.usuario) {
    const sucursalName = authStore.user.usuario.toLowerCase()
    result = result.filter(p => p.sucursal && p.sucursal.toLowerCase() === sucursalName)
  }

  // Filtrar por estado o vinculación si no es Todos
  if (statusFilter.value && statusFilter.value !== 'Todos') {
    if (statusFilter.value === 'Vinculados') {
      result = result.filter(p => !!p.wms_orden_egreso)
    } else if (statusFilter.value === 'NoVinculados') {
      result = result.filter(p => !p.wms_orden_egreso)
    } else if (statusFilter.value === 'Pendientes') {
      result = result.filter(p => ['Pendiente', 'Preparando', 'Listo', 'Procesando', 'Armando'].includes(p.estado))
    } else if (statusFilter.value === 'Historicos') {
      result = result.filter(p => ['Enviado', 'Completado'].includes(p.estado))
    } else {
      result = result.filter(p => p.estado === statusFilter.value)
    }
  }

  // Búsqueda interactiva (busca en código de pedido, sucursal, orden de egreso block, remito o productos)
  if (searchQuery.value.trim()) {
    const query = searchQuery.value.toLowerCase().trim()
    result = result.filter(p => {
      const codeMatch = p.codigo ? p.codigo.toLowerCase().includes(query) : false
      const sucursalMatch = p.sucursal ? p.sucursal.toLowerCase().includes(query) : false
      const statusMatch = p.estado ? p.estado.toLowerCase().includes(query) : false
      const wmsMatch = p.wms_orden_egreso ? String(p.wms_orden_egreso).toLowerCase().includes(query) : false
      const docMatch = p.wms_documento ? String(p.wms_documento).toLowerCase().includes(query) : false
      const itemMatch = p.items ? p.items.some(item => 
        item.codigo_producto.toLowerCase().includes(query) || 
        (item.Producto?.nombre && item.Producto.nombre.toLowerCase().includes(query))
      ) : false

      return codeMatch || sucursalMatch || statusMatch || wmsMatch || docMatch || itemMatch
    })
  }

  // Ordenación interactiva
  if (sortKey.value) {
    result.sort((a, b) => {
      if (sortKey.value === 'porcentaje') {
        const pctA = getPedidoPorcentajeCompleto(a)
        const pctB = getPedidoPorcentajeCompleto(b)
        return (pctA - pctB) * sortOrder.value
      }

      let valA = a[sortKey.value]
      let valB = b[sortKey.value]

      if (valA === undefined || valA === null) valA = ''
      if (valB === undefined || valB === null) valB = ''

      const isNumeric = !isNaN(parseFloat(valA)) && isFinite(valA) && !isNaN(parseFloat(valB)) && isFinite(valB)

      if (isNumeric) {
        return (parseFloat(valA) - parseFloat(valB)) * sortOrder.value
      } else {
        return valA.toString().localeCompare(valB.toString(), undefined, { numeric: true }) * sortOrder.value
      }
    })
  }

  return result
})

const itemsEnviados = computed(() => {
  if (!selectedPedido.value) return []
  return (selectedPedido.value.items || []).filter(item => {
    const pzas = parseInt(item.cantidad_enviada, 10) || 0
    const frac = parseFloat(item.fraccion_enviada) || 0
    const peso = parseFloat(item.peso_enviado) || 0
    return pzas > 0 || frac > 0 || peso > 0
  })
})

const itemsNoEnviados = computed(() => {
  if (!selectedPedido.value) return []
  return (selectedPedido.value.items || []).filter(item => {
    const pzas = parseInt(item.cantidad_enviada, 10) || 0
    const frac = parseFloat(item.fraccion_enviada) || 0
    const peso = parseFloat(item.peso_enviado) || 0
    return pzas === 0 && frac === 0 && peso === 0
  })
})

// Productos con demanda total mayor al stock CD (en todos los pedidos activos excepto enviados y completados, solo con peso asignado)
const productosConDeficit = computed(() => {
  const map = {}

  pedidos.value.forEach(p => {
    // Consideramos todos los pedidos activos (excluyendo Enviado y Completado)
    if (!['Enviado', 'Completado'].includes(p.estado) && Array.isArray(p.items)) {
      p.items.forEach(item => {
        const code = item.codigo_producto
        if (!code) return

        const pesoEnviado = parseFloat(item.peso_enviado || 0)

        // Si no se asignó peso (peso_enviado <= 0), omitir
        if (pesoEnviado <= 0) return

        if (!map[code]) {
          map[code] = {
            codigo: code,
            nombre: item.Producto?.nombre || 'Sin nombre',
            totalAEnviar: 0,
            stockCD: getStockCD(item)
          }
        }
        map[code].totalAEnviar += pesoEnviado
      })
    }
  })

  return Object.values(map)
    .filter(p => p.totalAEnviar > p.stockCD)
    .sort((a, b) => (b.totalAEnviar - b.stockCD) - (a.totalAEnviar - a.stockCD))
})

const sortBy = (key) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value * -1
  } else {
    sortKey.value = key
    sortOrder.value = 1
  }
}

// Cargar catálogo de productos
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

// Obtener stock actual de un producto para mostrar en la tabla
const getStockActual = (codigo) => {
  const prod = catalogProducts.value.find(p => p.codigo === codigo)
  if (prod) {
    return parseFloat(prod.stock || 0).toFixed(3)
  }
  return '-'
}

// Métodos para la Creación de Pedidos
const openCreateModal = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  
  createForm.value = {
    codigo: `PED-${year}${month}${day}-${hours}${minutes}`,
    sucursal: '',
    fecha: `${year}-${month}-${day}`,
    estado: 'Pendiente',
    items: []
  }
  
  selectedCreateProductCode.value = ''
  createProductSearchInput.value = ''
  selectedCreateProduct.value = null
  newCreateProductPiece.value = 0
  newCreateProductFraccion.value = 0
  
  showCreateModal.value = true
  
  if (catalogProducts.value.length === 0) {
    fetchCatalogProducts()
  }
}

const removeCreateItem = (idx) => {
  createForm.value.items.splice(idx, 1)
}

const addCreateItem = () => {
  if (!selectedCreateProductCode.value) {
    showAlert('Por favor, selecciona un producto para agregar', 'error')
    return
  }

  const existingItemIndex = createForm.value.items.findIndex(
    item => item.codigo_producto === selectedCreateProductCode.value
  )

  if (existingItemIndex !== -1) {
    createForm.value.items[existingItemIndex].pieza += newCreateProductPiece.value || 0
    createForm.value.items[existingItemIndex].fraccion += newCreateProductFraccion.value || 0
  } else {
    const prodInfo = catalogProducts.value.find(p => p.codigo === selectedCreateProductCode.value)
    createForm.value.items.push({
      codigo_producto: selectedCreateProductCode.value,
      pieza: newCreateProductPiece.value || 0,
      fraccion: newCreateProductFraccion.value || 0,
      Producto: {
        nombre: prodInfo ? prodInfo.nombre : 'Producto Agregado'
      }
    })
  }

  // Reiniciar
  selectedCreateProductCode.value = ''
  createProductSearchInput.value = ''
  selectedCreateProduct.value = null
  newCreateProductPiece.value = 0
  newCreateProductFraccion.value = 0
}

const savingCreate = ref(false)

const saveCreatePedido = async () => {
  if (!createForm.value.codigo) {
    showAlert('El código del pedido es obligatorio.', 'error')
    return
  }

  savingCreate.value = true
  try {
    const res = await fetch('/api/pedidos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        codigo: createForm.value.codigo,
        sucursal: createForm.value.sucursal,
        fecha: createForm.value.fecha || new Date(),
        estado: createForm.value.estado || 'Pendiente',
        items: createForm.value.items.map(item => ({
          codigo_producto: item.codigo_producto,
          pieza: item.pieza || 0,
          fraccion: item.fraccion || 0,
          peso_enviado: 0,
          cantidad_enviada: 0,
          fraccion_enviada: 0
        }))
      })
    })

    const data = await res.json()
    if (res.ok) {
      showAlert('Pedido registrado exitosamente')
      showCreateModal.value = false
      fetchPedidos()
    } else {
      showAlert(data.error || 'Error al crear el pedido', 'error')
    }
  } catch (error) {
    console.error('Error saving create:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    savingCreate.value = false
  }
}

// Abrir modal de edición
const openEditModal = (pedido) => {
  editingPedido.value = pedido
  
  // Clonación profunda de los items para no mutar el estado principal
  const clonedItems = (pedido.items || []).map(item => ({
    id: item.id,
    id_pedido: item.id_pedido,
    codigo_producto: item.codigo_producto,
    pieza: item.pieza || 0,
    fraccion: item.fraccion || 0,
    peso_enviado: item.peso_enviado || 0,
    cantidad_enviada: item.cantidad_enviada || 0,
    fraccion_enviada: item.fraccion_enviada || 0,
    Producto: item.Producto ? { ...item.Producto } : null
  }))

  editForm.value = {
    id: pedido.id,
    codigo: pedido.codigo,
    sucursal: pedido.sucursal || '',
    fecha: pedido.fecha ? pedido.fecha.split('T')[0] : '',
    estado: pedido.estado || 'Pendiente',
    items: clonedItems
  }

  selectedProductCode.value = ''
  editProductSearchInput.value = ''
  selectedEditProduct.value = null
  newProductPiece.value = 0
  newProductFraccion.value = 0

  isEditingMode.value = true
  
  if (catalogProducts.value.length === 0) {
    fetchCatalogProducts()
  }
}

// Quitar un item de la edición
const removeEditItem = (idx) => {
  editForm.value.items.splice(idx, 1)
}

// Agregar un item en la edición
const addEditItem = () => {
  if (!selectedProductCode.value) {
    showAlert('Por favor, selecciona un producto para agregar', 'error')
    return
  }

  // Verificar si ya existe en la lista de items del editForm
  const existingItemIndex = editForm.value.items.findIndex(
    item => String(item.codigo_producto) === String(selectedProductCode.value)
  )

  if (existingItemIndex !== -1) {
    editForm.value.items[existingItemIndex].pieza += newProductPiece.value || 0
    editForm.value.items[existingItemIndex].fraccion += newProductFraccion.value || 0
  } else {
    const prodInfo = catalogProducts.value.find(p => String(p.codigo) === String(selectedProductCode.value))
    editForm.value.items.push({
      codigo_producto: selectedProductCode.value,
      pieza: newProductPiece.value || 0,
      fraccion: newProductFraccion.value || 0,
      peso_enviado: 0,
      cantidad_enviada: 0,
      fraccion_enviada: 0,
      Producto: {
        nombre: prodInfo ? prodInfo.nombre : 'Producto Agregado',
        stock: prodInfo ? prodInfo.stock : 0
      }
    })
  }

  // Reiniciar campos
  selectedProductCode.value = ''
  editProductSearchInput.value = ''
  selectedEditProduct.value = null
  newProductPiece.value = 0
  newProductFraccion.value = 0
}

const savingEdit = ref(false)

// Guardar cambios del pedido editado
const saveEditPedido = async () => {
  savingEdit.value = true
  try {
    const res = await fetch(`/api/pedidos/${editForm.value.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        codigo: editForm.value.codigo,
        sucursal: editForm.value.sucursal,
        fecha: editForm.value.fecha || new Date(),
        estado: editForm.value.estado,
        items: editForm.value.items.map(item => ({
          codigo_producto: item.codigo_producto,
          pieza: item.pieza || 0,
          fraccion: item.fraccion || 0,
          peso_enviado: item.peso_enviado || 0,
          cantidad_enviada: item.cantidad_enviada || 0,
          fraccion_enviada: item.fraccion_enviada || 0
        }))
      })
    })

    const data = await res.json()
    if (res.ok) {
      showAlert('Pedido actualizado correctamente')
      isEditingMode.value = false
      fetchPedidos()
    } else {
      showAlert(data.error || 'Error al actualizar el pedido', 'error')
    }
  } catch (error) {
    console.error('Error saving edit:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    savingEdit.value = false
  }
}

// Confirmación para eliminar pedido
const confirmDeletePedido = (pedido) => {
  pedidoToDelete.value = pedido
}

// Eliminar pedido de forma permanente
const deletePedido = async () => {
  if (!pedidoToDelete.value) return
  
  try {
    const res = await fetch(`/api/pedidos/${pedidoToDelete.value.id}`, {
      method: 'DELETE'
    })
    
    const data = await res.json()
    if (res.ok) {
      showAlert('Pedido y productos asociados eliminados correctamente')
      showDetailModal.value = false
      selectedPedido.value = null
      fetchPedidos()
    } else {
      showAlert(data.error || 'Error al eliminar el pedido', 'error')
    }
  } catch (error) {
    console.error('Error deleting order:', error)
    showAlert('Error de conexión al eliminar', 'error')
  } finally {
    pedidoToDelete.value = null
  }
}

// Confirmar envío: descontar stock
const showConfirmEnvioModal = ref(false)

const openConfirmEnvioModal = () => {
  if (!selectedPedido.value) return
  editForm.value = {
    id: selectedPedido.value.id,
    codigo: selectedPedido.value.codigo,
    sucursal: selectedPedido.value.sucursal || '',
    fecha: selectedPedido.value.fecha || '',
    estado: selectedPedido.value.estado || 'Pendiente',
    items: (selectedPedido.value.items || []).map(item => ({
      id: item.id,
      id_pedido: item.id_pedido,
      codigo_producto: item.codigo_producto,
      pieza: item.pieza || 0,
      fraccion: item.fraccion || 0,
      peso_enviado: item.peso_enviado || 0,
      cantidad_enviada: item.cantidad_enviada || 0,
      fraccion_enviada: item.fraccion_enviada || 0,
      Producto: item.Producto ? { ...item.Producto } : null
    }))
  }
  showConfirmEnvioModal.value = true
}

const confirmingPedido = ref(false)
const confirmError = ref('')

// Items que tienen peso_enviado > 0
const itemsConPeso = computed(() => {
  return editForm.value.items.filter(item => parseFloat(item.peso_enviado) > 0)
})

// Items que quedarán con stock negativo en CD al enviar
const itemsConStockNegativo = computed(() => {
  return itemsConPeso.value.filter(item => {
    const pesoEnv = parseFloat(item.peso_enviado || 0)
    const stockCD = getStockCD(item)
    return pesoEnv > 0 && (stockCD - pesoEnv < 0 || stockCD <= 0)
  })
})

const confirmarPedido = async () => {
  confirmingPedido.value = true
  confirmError.value = ''

  try {
    const itemsPayload = itemsConPeso.value.map(item => ({
      codigo: item.codigo_producto,
      peso: parseFloat(item.peso_enviado)
    }))

    const res = await fetch(`/api/pedidos/${editForm.value.id}/confirmar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: itemsPayload })
    })

    const data = await res.json()

    if (res.ok) {
      showConfirmEnvioModal.value = false
      editForm.value.estado = 'Enviado'
      showAlert('Pedido confirmado y stock descontado exitosamente')
      isEditingMode.value = false
      fetchPedidos()
    } else {
      // Mostrar detalle de productos sin stock si viene
      if (data.productos_sin_stock && data.productos_sin_stock.length > 0) {
        const detalles = data.productos_sin_stock.map(p => 
          `${p.codigo} (${p.nombre}): stock ${p.stock_actual} kg, solicitado ${p.peso_solicitado} kg`
        ).join(' | ')
        confirmError.value = `${data.error} ${detalles}`
      } else {
        confirmError.value = data.error || 'Error al confirmar el pedido'
      }
    }
  } catch (error) {
    console.error('Error confirming order:', error)
    confirmError.value = 'Error de conexión con el servidor'
  } finally {
    confirmingPedido.value = false
  }
}

const markingEnviado = ref(false)

const marcarComoEnviado = async (pedido) => {
  if (!await winConfirm('¿Estás seguro de marcar este pedido como Enviado?', 'Confirmar Envío')) return
  
  markingEnviado.value = true
  try {
    const res = await fetch(`/api/pedidos/${pedido.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        codigo: pedido.codigo,
        sucursal: pedido.sucursal,
        fecha: pedido.fecha,
        estado: 'Enviado',
        items: (pedido.items || []).map(item => ({
          codigo_producto: item.codigo_producto,
          pieza: item.pieza || 0,
          fraccion: item.fraccion || 0,
          peso_enviado: item.peso_enviado || 0,
          cantidad_enviada: item.cantidad_enviada || 0,
          fraccion_enviada: item.fraccion_enviada || 0
        }))
      })
    })

    if (res.ok) {
      showAlert('El pedido ha sido marcado como Enviado.')
      if (selectedPedido.value && selectedPedido.value.id === pedido.id) {
        selectedPedido.value.estado = 'Enviado'
      }
      fetchPedidos()
    } else {
      showAlert('Error al actualizar el estado del pedido.', 'error')
    }
  } catch (error) {
    console.error('Error updating status:', error)
    showAlert('Error de conexión con el servidor.', 'error')
  } finally {
    markingEnviado.value = false
  }
}

// Funciones para el Control de Ítems
const openControlModal = (pedido) => {
  console.log('openControlModal clicked for order:', pedido)
  if (!pedido) {
    console.warn('openControlModal: no order provided')
    return
  }
  
  // Filtrar items: sólo los que tienen peso_enviado > 0 o fraccion_enviada > 0
  controlItems.value = (pedido.items || []).filter(item => {
    return parseFloat(item.peso_enviado || 0) > 0 || parseFloat(item.fraccion_enviada || 0) > 0
  })
  console.log('Filtered controlItems:', controlItems.value)

  if (controlItems.value.length === 0) {
    console.warn('openControlModal: no items with weight/fraction > 0')
    showAlert('El pedido no tiene ningún ítem con peso enviado o fracción registrada.', 'error')
    return
  }

  currentControlIndex.value = 0
  showControlModal.value = true
  
  window.addEventListener('keydown', handleControlKeyDown)
  focusNextButton()
}

const closeControlModal = () => {
  showControlModal.value = false
  window.removeEventListener('keydown', handleControlKeyDown)
}

const nextControlItem = () => {
  if (currentControlIndex.value < controlItems.value.length) {
    currentControlIndex.value++
    focusNextButton()
  }
}

const prevControlItem = () => {
  if (currentControlIndex.value > 0) {
    currentControlIndex.value--
    focusNextButton()
  }
}

const focusNextButton = () => {
  nextTick(() => {
    if (btnNextControl.value) {
      btnNextControl.value.focus()
    } else if (btnFinishControl.value) {
      btnFinishControl.value.focus()
    }
  })
}

const handleControlKeyDown = (e) => {
  if (!showControlModal.value) return
  
  // Esc para cerrar
  if (e.key === 'Escape') {
    closeControlModal()
    return
  }

  // Enter o Barra espaciadora para avanzar
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    if (currentControlIndex.value < controlItems.value.length) {
      nextControlItem()
    } else {
      closeControlModal()
    }
  }
}

onMounted(() => {
  fetchPedidos()
  fetchCatalogProducts()
})
</script>

<style scoped>
.pedidos-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
  align-items: start;
}

@media (min-width: 992px) {
  .pedidos-grid {
    grid-template-columns: 4fr 8fr;
  }
}

.form-column {
  position: sticky;
  top: 0.5rem;
}

.list-column {
  min-height: 350px;
}

/* Dropzone de Carga de Archivos */
.file-dropzone {
  border: 2px dashed var(--bevel-dark);
  background: var(--bg-window);
  box-shadow: var(--inset-shadow);
  padding: 1.5rem;
  text-align: center;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.file-dropzone:hover {
  background-color: var(--bg-secondary);
  border-color: var(--accent-primary-hover);
}

.bg-active-row {
  background-color: var(--bg-secondary) !important;
}

/* Cabeceras de tabla interactivas */
th.sortable {
  cursor: pointer;
  user-select: none;
}

th.sortable:hover {
  background-color: var(--accent-primary-hover);
}

th i {
  margin-left: 0.25rem;
  font-size: 0.8rem;
  vertical-align: middle;
}

.sub-table th {
  background-color: var(--bg-secondary) !important;
  color: var(--text-primary) !important;
  font-weight: bold;
  border-bottom: 1px solid var(--bevel-dark);
  border-top: none;
}

.sub-table td {

}

.sub-table tr:hover {
  background-color: var(--bg-secondary) !important;
}

.text-xs {
  font-size: 0.75rem;
}

.text-blue {
  color: var(--accent-primary) !important;
}

.text-orange {
  color: var(--accent-orange) !important;
}

.text-green {
  color: var(--accent-success) !important;
}

/* Tabla compacta sin espacio desperdiciado */
.compact-items-table th,
.compact-items-table td {
  padding: 0.25rem 0.35rem !important;
  font-size: 0.78rem !important;
}

/* Grids and Cards */
.grid-split-deficit {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 1rem;
}

.card-header-navy {
  background-color: var(--accent-primary);
  color: #ffffff;
  padding: 0.5rem 0.75rem;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}

.card-header-red {
  background-color: var(--accent-danger);
  color: #ffffff;
  padding: 0.5rem 0.75rem;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
}

.card-deficit-alert {
  border: 2px solid var(--accent-danger);
}

.empty-unlinked-card {
  border: 1px dashed var(--bevel-dark);
  border-radius: 6px;
  padding: 1rem;
  text-align: center;
  color: var(--text-muted);
}

.card-egreso-summary {
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
  border-radius: 4px;
  padding: 0.65rem 0.85rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

/* Conciliación */
.table-conciliacion-wrapper {
  max-height: 480px;
  overflow-y: auto;
  border: 1px solid var(--bevel-dark);
  border-radius: 4px;
}

.table-head-conciliacion th {
  background-color: var(--bg-header);
  padding: 0.4rem 0.6rem;
  border-bottom: 2px solid var(--bevel-dark);
}

.cell-conciliacion {
  padding: 0.45rem 0.65rem;
}

.tfoot-conciliacion td {
  padding: 0.5rem 0.65rem;
  background: var(--bg-window);
}

.row-conciliacion-faltante {
  background-color: rgba(239, 68, 68, 0.15) !important;
}

.row-conciliacion-extra {
  background-color: rgba(56, 189, 248, 0.15) !important;
}

.row-conciliacion-diferencia {
  background-color: rgba(245, 158, 11, 0.15) !important;
}

/* Status texts */
.status-text-pendiente {
  color: #d97706;
  font-weight: bold;
}

.status-text-preparando {
  color: #2563eb;
  font-weight: bold;
}

.status-text-listo {
  color: #0284c7;
  font-weight: bold;
}

.status-text-enviado {
  color: #16a34a;
  font-weight: bold;
}

.status-text-completado {
  color: #15803d;
  font-weight: bold;
}

.status-text-default {
  color: var(--text-secondary);
  font-weight: bold;
}

/* Modals & Helpers */
.badge-keyboard-hint {
  font-size: 0.7rem;
  padding: 2px 6px;
  border-radius: 3px;
  background: var(--bg-secondary);
  border: 1px solid var(--bevel-dark);
  color: var(--text-muted);
  font-family: monospace;
}

.grid-add-product-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1fr auto;
  gap: 0.5rem;
  align-items: end;
}

.modal-vincular-dialog {
  width: 950px;
  max-width: 96vw;
  max-height: calc(100vh - 2.5rem) !important;
  max-height: calc(100dvh - 2.5rem) !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  margin: auto !important;
}

.modal-barcode-dialog {
  width: 900px;
  max-width: 96vw;
  max-height: calc(100vh - 2.5rem) !important;
  max-height: calc(100dvh - 2.5rem) !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  margin: auto !important;
}

.modal-header-red {
  background: var(--accent-danger) !important;
  color: #ffffff !important;
  flex-shrink: 0 !important;
  padding: 0.85rem 1.25rem;
}

.modal-header-barcode-navy {
  background: #0f172a !important;
  color: #ffffff !important;
  flex-shrink: 0 !important;
  padding: 0.85rem 1.25rem;
}

.modal-subheader {
  background: var(--bg-window);
  border-bottom: 1.5px solid var(--bevel-dark);
  padding: 0.65rem 1rem;
  flex-shrink: 0 !important;
}

.modal-footer-bordered {
  border-top: 1.5px solid var(--bevel-dark);
  background: var(--bg-primary);
  flex-shrink: 0 !important;
}


/* Matriz */
.table-matriz-wrapper {
  overflow-x: auto;
  max-height: calc(100vh - 280px);
  border: 1px solid var(--bevel-dark);
}

.th-matriz-sucursal {
  min-width: 90px;
  text-align: right;
  padding: 0.4rem 0.6rem;
  font-size: 0.8rem;
}

.th-matriz-total {
  min-width: 95px;
  text-align: right;
  background: var(--bg-active-row);
  font-weight: 800;
  font-size: 0.85rem;
}

.td-matriz-total {
  background: var(--bg-active-row);
  font-weight: 800;
  text-align: right;
}

.tfoot-matriz th,
.tfoot-matriz td {
  background: var(--bg-header);
  font-weight: bold;
  border-top: 2px solid var(--bevel-dark);
  padding: 0.5rem;
}

/* Modal de Código de Barras (Carrusel y Pantalla) */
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

/* ============================================== */
/* ESTILOS EXCLUSIVOS PARA IMPRESIÓN (PDF/REMITO) */
/* ============================================== */
@media print {
  /* Reset document scrolling wrappers for multi-page prints */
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
  .modal-overlay,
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

/* Barra de Paginación */
.pagination-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  background: var(--bg-window);
  border-top: 1.5px solid var(--bevel-dark);
  font-size: 0.85rem;
}

.pagination-info {
  color: var(--text-secondary);
}

.pagination-controls {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.page-size-selector {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--text-secondary);
}

.page-size-dropdown {
  background: var(--bg-secondary);
  color: var(--text-primary);
  border: 1px solid var(--bevel-dark);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.page-buttons {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.btn-page {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 30px;
  padding: 0 0.4rem;
  background: var(--bg-secondary);
  color: var(--text-primary);
  border: 1px solid var(--bevel-dark);
  border-radius: 4px;
  cursor: pointer;
  font-weight: 700;
  transition: all 0.15s ease;
}

.btn-page:hover:not(:disabled) {
  background: var(--accent-primary);
  color: white;
  border-color: var(--accent-primary);
}

.btn-page:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.page-indicator {
  padding: 0 0.5rem;
  color: var(--text-primary);
  font-size: 0.82rem;
}
</style>
