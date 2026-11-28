<template>
  <div class="page-container animate-fade">
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">Conversión de Fraccionados</h2>
        <p class="page-description">Administra las plantillas de conversión y procesa la división de productos fraccionados en stock.</p>
      </div>
      <div class="header-actions mt-2 d-flex gap-2 flex-wrap">
        <button 
          v-if="selectedItems.length > 0" 
          class="btn btn-primary animate-fade" 
          @click="openBulkProcesarModal"
        >
          <i class="ph ph-gear"></i> Procesar Lote ({{ selectedItems.length }})
        </button>
        <button class="btn btn-secondary" @click="fetchFraccionados" :disabled="loadingFraccionados">
          <i class="ph ph-spinner spinner" v-if="loadingFraccionados"></i>
          <i class="ph ph-arrows-clockwise" v-else></i> Actualizar Conversiones
        </button>
        <router-link 
          to="/productos" 
          class="btn btn-primary d-flex items-center gap-1 text-decoration-none" 
          title="Vincular o configurar productos fraccionados en el Catálogo"
        >
          <i class="ph ph-sliders"></i> Gestionar en Catálogo
        </router-link>
      </div>
    </div>

    <!-- Alertas -->
    <div v-if="alert.show" :class="['alert-box mb-4', alert.type]">
      {{ alert.message }}
    </div>

    <!-- TABLA 1: CONVERSIONES PENDIENTES DE PROCESAR -->
    <div class="card mb-4">
      <div class="card-header flex-between-center flex-wrap gap-3">
        <div class="d-flex items-center gap-4 flex-wrap">
          <span class="card-title text-white font-bold d-flex items-center gap-2">
            <i class="ph ph-scales text-lg"></i> Conversiones Pendientes de Procesar ({{ filteredAndSortedFraccionados.length }})
          </span>
          
          <!-- Totales rápidos -->
          <div class="badge-summary-pill text-white">
            <span>A Descontar: <strong class="text-danger-light">{{ totalKilosADescontarPendientes.toFixed(3) }} kg</strong></span>
            <span>|</span>
            <span>A Ingresar: <strong class="text-success-light">{{ totalKilosAFraccionarPendientes.toFixed(3) }} kg</strong></span>
          </div>

          <!-- Seleccionar Lote Completo -->
          <div v-if="filteredAndSortedFraccionados.length > 0" class="badge-select-all text-white font-extrabold">
            <input 
              type="checkbox" 
              id="chkSelectAllTop"
              v-model="selectAll" 
              @change="toggleSelectAll" 
              class="checkbox-scale cursor-pointer"
            />
            <label for="chkSelectAllTop" class="cursor-pointer select-none mb-0">
              Seleccionar todos ({{ filteredAndSortedFraccionados.length }})
            </label>
          </div>
        </div>

        <div class="d-flex items-center gap-3 flex-wrap">
          <label class="d-flex items-center gap-1 text-white text-xs cursor-pointer select-none">
            <input type="checkbox" v-model="mostrarTodasLasPlantillas" class="cursor-pointer" />
            Ver todas las plantillas (incluidas en 0 kg)
          </label>

          <div class="search-mini-box">
            <i class="ph ph-magnifying-glass text-secondary text-xs"></i>
            <input 
              type="text" 
              v-model="searchPendientesQuery" 
              placeholder="Filtrar pendientes..." 
              class="search-mini-input w-140"
            />
            <button v-if="searchPendientesQuery" @click="searchPendientesQuery = ''" class="btn-clear-search">✕</button>
          </div>
        </div>
      </div>

      <div class="table-container max-h-440 overflow-y-auto">
        <table v-if="!loadingFraccionados && filteredAndSortedFraccionados.length > 0">
          <thead>
            <tr>
              <th class="w-38 text-center">
                <input 
                  type="checkbox" 
                  v-model="selectAll" 
                  @change="toggleSelectAll" 
                  class="cursor-pointer"
                />
              </th>
              <th class="w-65 sortable" @click="sortBy('id')">
                ID <i class="ph" :class="getSortIcon('id')"></i>
              </th>
              <th>Producto Origen (Madre)</th>
              <th class="w-105 text-right sortable" @click="sortBy('stock_origen')">
                Stock <i class="ph" :class="getSortIcon('stock_origen')"></i>
              </th>
              <th class="w-120 text-right sortable" @click="sortBy('peso_a_descontar')">
                A Descontar <i class="ph" :class="getSortIcon('peso_a_descontar')"></i>
              </th>
              <th>Producto Destino (Fraccionado)</th>
              <th class="w-105 text-right sortable" @click="sortBy('stock_destino')">
                Stock <i class="ph" :class="getSortIcon('stock_destino')"></i>
              </th>
              <th class="w-120 text-right sortable" @click="sortBy('peso_a_fraccionar')">
                A Fraccionar <i class="ph" :class="getSortIcon('peso_a_fraccionar')"></i>
              </th>
              <th class="w-105 text-right">Diferencia</th>
              <th class="w-170 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="f in filteredAndSortedFraccionados" 
              :key="f.id"
              :class="{ 'selected-row': selectedItems.includes(f.id) }"
            >
              <td class="text-center">
                <input 
                  type="checkbox" 
                  :value="f.id" 
                  v-model="selectedItems" 
                  @change="updateSelectAllState" 
                  class="cursor-pointer"
                />
              </td>
              <td>
                <span class="badge badge-id font-mono font-extrabold">
                  #{{ f.id }}
                </span>
              </td>
              <td>
                <div class="d-flex items-center gap-2">
                  <span class="badge font-mono font-extrabold badge-code-box text-primary">
                    {{ f.codigo_producto_original }}
                  </span>
                  <span class="font-bold text-primary">
                    {{ f.ProductoOriginal?.nombre || 'Desconocido' }}
                  </span>
                </div>
              </td>
              <td class="text-right font-mono text-sm">
                <span :class="getStockOrigen(f) > 0 ? 'text-primary font-bold' : 'text-muted'">
                  {{ getStockOrigen(f).toFixed(3) }} kg
                </span>
              </td>
              <td class="text-right fw-bold text-red font-mono text-sm">
                -{{ parseFloat(f.peso_a_descontar).toFixed(3) }} kg
              </td>

              <td>
                <div class="d-flex items-center gap-2">
                  <span class="badge font-mono font-extrabold badge-code-box-blue text-info">
                    {{ f.codigo_fraccionado }}
                  </span>
                  <span class="font-bold text-primary">
                    {{ f.ProductoFraccionado?.nombre || 'Desconocido' }}
                  </span>
                </div>
              </td>
              <td class="text-right font-mono text-sm">
                <span :class="getStockDestino(f) > 0 ? 'text-info font-bold' : 'text-muted'">
                  {{ getStockDestino(f).toFixed(3) }} kg
                </span>
              </td>
              <td class="text-right fw-bold text-green font-mono text-sm">
                +{{ parseFloat(f.peso_a_fraccionar).toFixed(3) }} kg
              </td>
              <td class="text-right font-mono text-sm">
                <span 
                  :class="[
                    (parseFloat(f.peso_a_fraccionar) - parseFloat(f.peso_a_descontar)) >= 0 ? 'text-success' : 'text-danger',
                    'font-bold'
                  ]"
                >
                  {{ (parseFloat(f.peso_a_fraccionar) - parseFloat(f.peso_a_descontar)) >= 0 ? '+' : '' }}{{ (parseFloat(f.peso_a_fraccionar) - parseFloat(f.peso_a_descontar)).toFixed(3) }} kg
                </span>
              </td>
              <td class="text-center">
                <div class="d-flex gap-1 flex-center">
                  <button 
                    class="btn btn-sm btn-primary d-inline-flex items-center gap-1 font-bold text-xs py-1 px-2" 
                    @click.stop="confirmProcesar(f)"
                    :disabled="parseFloat(f.peso_a_fraccionar) <= 0 || parseFloat(f.peso_a_fraccionar) < parseFloat(f.peso_a_descontar)"
                    title="Procesar conversión de esta fila"
                  >
                    <i class="ph ph-gear"></i> Procesar
                  </button>
                  <button 
                    class="btn-action-text" 
                    title="Ajustar kilos pendientes"
                    @click.stop="openModal(f)"
                  >
                    Editar
                  </button>
                  <button 
                    class="btn-action-text text-danger" 
                    title="Desvincular del catálogo"
                    @click.stop="confirmDelete(f)"
                  >
                    Desvincular
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Cargando -->
        <div v-if="loadingFraccionados" class="loading-state">
          <i class="ph ph-spinner spinner icon-xl"></i>
          Cargando conversiones pendientes...
        </div>

        <!-- Vacío -->
        <div v-if="!loadingFraccionados && filteredAndSortedFraccionados.length === 0" class="empty-state">
          <i class="ph ph-check-circle icon-xl text-green"></i>
          No hay conversiones pendientes de procesar en este momento.
        </div>
      </div>
    </div>


    <!-- TABLA 2: HISTORIAL DE CONVERSIONES REALIZADAS -->
    <div class="card mb-4">
      <div class="card-header flex-between-center flex-wrap gap-2">
        <div class="d-flex items-center gap-3">
          <span class="card-title text-white font-bold d-flex items-center gap-2">
            <i class="ph ph-clock-counter-clockwise text-lg"></i> Historial de Conversiones Realizadas ({{ filteredLogs.length }})
          </span>
          <button 
            v-if="selectedLogs.length > 0"
            class="btn btn-sm btn-danger d-inline-flex items-center gap-1 font-bold py-1 px-3"
            @click="openRevertirLoteSeleccionados"
          >
            <i class="ph ph-arrow-u-down-left"></i> Revertir Selección ({{ selectedLogs.length }})
          </button>
        </div>

        <div class="d-flex items-center gap-2">
          <div class="search-mini-box">
            <i class="ph ph-magnifying-glass text-secondary text-xs"></i>
            <input 
              type="text" 
              v-model="searchLogsQuery" 
              placeholder="Buscar comprobante, orden, SKU..." 
              class="search-mini-input w-190"
            />
            <button v-if="searchLogsQuery" @click="searchLogsQuery = ''" class="btn-clear-search">✕</button>
          </div>
        </div>
      </div>

      <div class="table-container max-h-480 overflow-y-auto">
        <table v-if="!loadingLogs && filteredLogs.length > 0">
          <thead>
            <tr>
              <th class="w-38 text-center">
                <input 
                  type="checkbox" 
                  v-model="selectAllLogs" 
                  @change="toggleSelectAllLogs" 
                  class="cursor-pointer"
                  title="Seleccionar todas las conversiones visibles"
                />
              </th>
              <th class="w-135">Fecha y Hora</th>
              <th class="w-125">Comprobante</th>
              <th class="w-125 text-center">Orden Block (WMS)</th>
              <th>Producto Original (Origen)</th>
              <th class="w-120 text-right">Descontado</th>
              <th>Producto Fraccionado (Destino)</th>
              <th class="w-120 text-right">Ingresado</th>
              <th class="w-100">Operario</th>
              <th class="w-160 text-center">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="l in visibleLogs" 
              :key="l.id"
              :class="{ 'selected-row': selectedLogs.includes(l.id) }"
            >
              <td class="text-center">
                <input 
                  type="checkbox" 
                  :value="l.id" 
                  v-model="selectedLogs" 
                  @change="updateSelectAllLogsState" 
                  class="cursor-pointer"
                />
              </td>
              <td class="font-mono text-xs">{{ formatDateTime(l.fecha) }}</td>
              <td><strong class="font-mono">{{ l.comprobante }}</strong></td>
              <td class="text-center">
                <span v-if="l.id_orden_wms" class="badge badge-info-subtle font-extrabold font-mono">
                  <i class="ph ph-check-circle text-info me-1"></i>#{{ l.id_orden_wms }}
                </span>
                <span v-else class="text-muted text-xs">—</span>
              </td>
              <td>
                <div class="d-flex items-center gap-2">
                  <span class="badge badge-code-box font-mono font-extrabold text-primary">
                    {{ l.codigo_producto_original }}
                  </span>
                  <span class="font-bold text-primary text-sm">
                    {{ l.ProductoOriginal?.nombre || 'Desconocido' }}
                  </span>
                </div>
              </td>
              <td class="text-right fw-bold text-red font-mono">-{{ parseFloat(l.peso_descontado).toFixed(3) }} kg</td>
              <td>
                <div class="d-flex items-center gap-2">
                  <span class="badge badge-code-box-blue font-mono font-extrabold text-info">
                    {{ l.codigo_fraccionado }}
                  </span>
                  <span class="font-bold text-primary text-sm">
                    {{ l.ProductoFraccionado?.nombre || 'Desconocido' }}
                  </span>
                </div>
              </td>
              <td class="text-right fw-bold text-green font-mono">+{{ parseFloat(l.peso_fraccionado).toFixed(3) }} kg</td>
              <td class="text-xs">{{ l.usuario || 'Sistema' }}</td>
              <td class="text-center">
                <div class="d-flex gap-1 flex-center flex-wrap">
                  <button 
                    class="btn btn-secondary btn-revert font-bold text-xs py-1 px-2" 
                    title="Revertir solo esta conversión"
                    @click="confirmRevertir(l)"
                  >
                    <i class="ph ph-arrow-u-down-left"></i> Revertir
                  </button>
                  <button 
                    v-if="getBatchLogs(l.comprobante).length > 1"
                    class="btn btn-danger-subtle font-bold text-xs py-1 px-2 d-inline-flex items-center gap-1" 
                    :title="`Revertir lote completo (${getBatchLogs(l.comprobante).length} conversiones)`"
                    @click="confirmRevertirLoteComprobante(l.comprobante)"
                  >
                    <i class="ph ph-stack"></i> Lote ({{ getBatchLogs(l.comprobante).length }})
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Botón Mostrar Más Historial si hay muchos registros -->
        <div v-if="filteredLogs.length > visibleLogs.length" class="text-center p-3 border-t">
          <button 
            type="button" 
            class="btn btn-secondary text-xs font-bold py-1 px-4"
            @click="logsLimit += 100"
          >
            <i class="ph ph-caret-down"></i> Mostrar más historial (mostrando {{ visibleLogs.length }} de {{ filteredLogs.length }})
          </button>
        </div>

        <!-- Cargando -->
        <div v-if="loadingLogs" class="loading-state">
          <i class="ph ph-spinner spinner icon-xl"></i>
          Cargando log de conversiones realizadas...
        </div>

        <!-- Vacío -->
        <div v-if="!loadingLogs && filteredLogs.length === 0" class="empty-state">
          <i class="ph ph-clock-counter-clockwise icon-xl"></i>
          No hay procesamientos de conversiones registrados.
        </div>
      </div>
    </div>

    <!-- Modal Formulario: Ajustar Kilos de Conversión -->
    <Teleport to="body">
      <div v-if="showModal" class="modal-overlay" @mousedown.self="closeModal">
        <div class="modal-card dialog-md">
          <div class="modal-header modal-header-orange">
            <h3 class="modal-title text-white font-bold d-flex items-center gap-2">
              <i class="ph ph-scales"></i> Ajustar Kilos de Conversión #{{ editFraccionadoId }}
            </h3>
            <button class="win-dialog-close" @click="closeModal">✕</button>
          </div>
          <form @submit.prevent="submitFraccionadoForm">
            <div class="modal-body d-flex flex-col gap-3">
              
              <!-- Información de Productos Origen y Destino (Gobernados por el Catálogo) -->
              <div class="dialog-info-card d-flex flex-col gap-2 p-3">
                <div class="flex-between-center text-xs">
                  <span class="text-secondary font-bold">Origen (Madre):</span>
                  <span class="font-extrabold font-mono">{{ fraccionadoForm.codigo_producto_original }} - {{ selectedOrigProduct?.nombre || '' }}</span>
                </div>
                <div class="flex-between-center text-xs">
                  <span class="text-secondary font-bold">Destino (Fraccionado):</span>
                  <span class="font-extrabold font-mono text-primary">{{ fraccionadoForm.codigo_fraccionado }} - {{ selectedDestProduct?.nombre || '' }}</span>
                </div>
                <div class="text-xs text-muted border-t-dashed pt-2 d-flex items-center gap-1">
                  <i class="ph ph-info text-info text-sm"></i> La relación de productos se define y gestiona desde el Catálogo de Productos.
                </div>
              </div>

              <!-- Pesos y Conversión -->
              <div class="grid-2col gap-2">
                <div class="form-group">
                  <label class="form-label font-bold">Peso a Descontar (kg) *</label>
                  <input 
                    type="number" 
                    step="0.001" 
                    min="0" 
                    v-model.number="fraccionadoForm.peso_a_descontar" 
                    class="form-control fw-bold text-red" 
                    required 
                  />
                </div>

                <div class="form-group">
                  <label class="form-label font-bold">Peso a Fraccionar (kg) *</label>
                  <input 
                    type="number" 
                    step="0.001" 
                    min="0" 
                    v-model.number="fraccionadoForm.peso_a_fraccionar" 
                    class="form-control fw-bold text-blue" 
                    required 
                  />
                </div>
              </div>

            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" @click="closeModal">
                Cancelar
              </button>
              <button type="submit" class="btn btn-primary" :disabled="submittingFraccionado">
                <i class="ph ph-spinner spinner" v-if="submittingFraccionado"></i>
                <i class="ph ph-floppy-disk" v-else></i>
                {{ submittingFraccionado ? 'Guardando...' : 'Actualizar Kilos' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Eliminar -->
    <Teleport to="body">
      <div v-if="itemToDelete" class="win-dialog-overlay" @mousedown.self="itemToDelete = null">
        <div class="win-dialog">
          <div class="win-dialog-titlebar">
            <span class="win-dialog-titlebar-text">Confirmar Eliminación</span>
            <button class="win-dialog-close" @click="itemToDelete = null">✕</button>
          </div>
          <div class="win-dialog-body">
            <i class="ph ph-warning-circle win-dialog-icon text-red"></i>
            <p class="win-dialog-msg">
              ¿Estás seguro de que deseas eliminar la conversión del producto <strong>{{ itemToDelete.codigo_producto_original }}</strong> ({{ itemToDelete.ProductoOriginal?.nombre || '' }})?<br><br>
              Esta acción <strong>desvinculará el producto fraccionado en el Catálogo de Productos</strong> y eliminará esta plantilla de conversión.
            </p>
          </div>
          <div class="win-dialog-footer">
            <button class="win-dialog-btn win-dialog-btn-ok" @click="deleteItem">Sí</button>
            <button class="win-dialog-btn" @click="itemToDelete = null">No</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Procesar Conversión -->
    <Teleport to="body">
      <div v-if="itemsToProcesar.length > 0" class="win-dialog-overlay" @mousedown.self="closeProcesarModal">
        <div class="win-dialog dialog-md">
          <div class="win-dialog-titlebar modal-header-success">
            <span class="win-dialog-titlebar-text text-white">
              {{ itemsToProcesar.length > 1 ? 'Procesar Lote de Conversiones' : 'Confirmar Procesamiento' }}
            </span>
            <button class="win-dialog-close" @click="closeProcesarModal">✕</button>
          </div>
          <div class="win-dialog-body d-flex flex-col gap-2">
            
            <div class="alert-box alert-success p-2 text-xs mb-2">
              <strong>Información:</strong> Esta acción sumará el stock calculado al destino y registrará la trazabilidad. No restará stock del producto origen (se asume descontado previamente al registrar el proceso).
            </div>

            <!-- Si es una sola conversión -->
            <div v-if="itemsToProcesar.length === 1" class="d-flex gap-3 items-start">
              <i class="ph ph-gear win-dialog-icon text-green text-3xl"></i>
              <p class="win-dialog-msg">
                ¿Estás seguro de que deseas procesar la conversión de <strong>{{ parseFloat(itemsToProcesar[0].peso_a_fraccionar).toFixed(3) }} kg</strong>?<br><br>
                Esto sumará los kilos al campo <strong>Kilos Calculado</strong> del producto final <strong>{{ itemsToProcesar[0].ProductoFraccionado?.nombre || itemsToProcesar[0].codigo_fraccionado }}</strong> y restablecerá los pesos a 0 en esta plantilla.
              </p>
            </div>

            <!-- Si es un lote de conversiones -->
            <div v-else>
              <label class="form-label text-xs font-bold mb-1 d-block">
                Lote de conversiones a procesar ({{ itemsToProcesar.length }})
              </label>
              <div class="dialog-table-inset mb-3">
                <table class="table-full text-xs border-collapse">
                  <thead>
                    <tr class="sticky-th-row">
                      <th class="p-1 text-left">ID</th>
                      <th class="p-1 text-left">Origen</th>
                      <th class="p-1 text-left">Destino</th>
                      <th class="p-1 text-right">A Descontar</th>
                      <th class="p-1 text-right">A Fraccionar</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="item in itemsToProcesar" :key="item.id" class="border-b-subtle">
                      <td class="p-1 font-bold">{{ item.id }}</td>
                      <td class="p-1 truncate max-w-100">
                        {{ item.codigo_producto_original }}
                      </td>
                      <td class="p-1 truncate max-w-100">
                        {{ item.codigo_fraccionado }}
                      </td>
                      <td class="p-1 text-right text-danger font-bold">
                        {{ parseFloat(item.peso_a_descontar).toFixed(3) }} kg
                      </td>
                      <td class="p-1 text-right text-success font-bold">
                        {{ parseFloat(item.peso_a_fraccionar).toFixed(3) }} kg
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div class="grid-2col gap-2 mb-2">
                <div class="form-group">
                  <label class="form-label text-xs">Total Descontar (Lote)</label>
                  <input type="text" :value="`${totalKilosADescontar.toFixed(3)} kg`" class="form-control fw-bold text-red h-28 text-sm" disabled />
                </div>
                <div class="form-group">
                  <label class="form-label text-xs">Total Fraccionar (Lote)</label>
                  <input type="text" :value="`${totalKilosAFraccionar.toFixed(3)} kg`" class="form-control fw-bold text-green h-28 text-sm" disabled />
                </div>
              </div>
            </div>
            
            <div class="alert-box alert-success d-flex items-center gap-2 mt-2 text-sm">
              <i class="ph ph-check-circle text-success text-xl shrink-0"></i>
              <div>
                <strong>Ajuste Automático en BlockWMS:</strong> Al confirmar, se creará y finalizará la orden de ajuste directamente en BlockWMS asignándole automáticamente su número de orden oficial.
              </div>
            </div>
          </div>
          <div class="win-dialog-footer">
            <button 
              class="win-dialog-btn win-dialog-btn-ok btn-success-filled d-inline-flex items-center gap-2" 
              @click="handleProcesar" 
              :disabled="processingFrac"
            >
              <i class="ph ph-spinner spinner" v-if="processingFrac"></i>
              <span v-if="processingFrac">Procesando en BlockWMS...</span>
              <span v-else>{{ itemsToProcesar.length > 1 ? 'Sí, Procesar Lote' : 'Sí, Procesar' }}</span>
            </button>
            <button class="win-dialog-btn" @click="closeProcesarModal" :disabled="processingFrac">No</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Revertir Conversión del Log -->
    <Teleport to="body">
      <div v-if="itemToRevert" class="win-dialog-overlay" @mousedown.self="itemToRevert = null">
        <div class="win-dialog dialog-md">
          <div class="win-dialog-titlebar modal-header-error">
            <span class="win-dialog-titlebar-text text-white font-bold">Confirmar Reversión de Conversión</span>
            <button class="win-dialog-close text-white" @click="itemToRevert = null">✕</button>
          </div>
          <div class="win-dialog-body d-flex flex-col gap-3">
            <div class="d-flex gap-3 items-start">
              <i class="ph ph-arrow-u-down-left win-dialog-icon text-red text-3xl shrink-0"></i>
              <div class="win-dialog-msg">
                ¿Estás seguro de que deseas revertir la conversión del comprobante <strong>#{{ itemToRevert.comprobante }}</strong>?<br><br>
                <strong>Efectos de la reversión:</strong>
                <ul class="dialog-bullet-list mt-1 text-sm">
                  <li>Se descontarán <strong>{{ parseFloat(itemToRevert.peso_fraccionado).toFixed(3) }} kg</strong> del stock destino ({{ itemToRevert.codigo_fraccionado }}).</li>
                  <li>Se devolverán <strong>{{ parseFloat(itemToRevert.peso_descontado).toFixed(3) }} kg</strong> al stock del producto origen ({{ itemToRevert.codigo_producto_original }}).</li>
                  <li>La plantilla reaparecerá activa en la lista de conversiones pendientes para volver a procesarse.</li>
                  <li><em class="text-muted">Nota: Acción local en la app (sin órdenes en BlockWMS).</em></li>
                </ul>

                <div v-if="getBatchLogs(itemToRevert.comprobante).length > 1" class="mt-2 p-2 border rounded bg-warning-subtle text-warning text-xs d-flex items-center justify-between gap-2">
                  <span>
                    <i class="ph ph-stack font-bold"></i> Este ítem pertenece al lote <strong>#{{ itemToRevert.comprobante }}</strong> ({{ getBatchLogs(itemToRevert.comprobante).length }} conversiones en total).
                  </span>
                  <button 
                    type="button" 
                    class="btn btn-xs btn-outline-warning text-nowrap font-bold"
                    @click="switchToBatchRevert(itemToRevert.comprobante)"
                  >
                    Revertir Lote Completo
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div class="win-dialog-footer">
            <button 
              class="win-dialog-btn win-dialog-btn-ok btn-danger-filled" 
              @click="handleRevertir" 
              :disabled="revertingLog"
            >
              <i class="ph ph-spinner spinner" v-if="revertingLog"></i>
              {{ revertingLog ? 'Revirtiendo...' : 'Sí, Revertir' }}
            </button>
            <button class="win-dialog-btn" @click="itemToRevert = null" :disabled="revertingLog">Cancelar</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Revertir Lote Completo -->
    <Teleport to="body">
      <div v-if="loteToRevert" class="win-dialog-overlay" @mousedown.self="loteToRevert = null">
        <div class="win-dialog dialog-lg">
          <div class="win-dialog-titlebar modal-header-error">
            <span class="win-dialog-titlebar-text text-white font-bold d-flex items-center gap-2">
              <i class="ph ph-stack text-lg"></i> Confirmar Reversión de Lote Completo
            </span>
            <button class="win-dialog-close text-white" @click="loteToRevert = null">✕</button>
          </div>
          <div class="win-dialog-body d-flex flex-col gap-3">
            <div class="d-flex gap-3 items-start">
              <i class="ph ph-arrow-u-down-left win-dialog-icon text-red text-3xl shrink-0"></i>
              <div class="win-dialog-msg w-full">
                ¿Estás seguro de que deseas revertir 
                <strong v-if="loteToRevert.comprobante">el lote completo comprobante #{{ loteToRevert.comprobante }} ({{ loteToRevert.items.length }} conversiones)</strong>
                <strong v-else>las {{ loteToRevert.items.length }} conversiones seleccionadas</strong>?<br><br>

                <div class="table-container max-h-240 overflow-y-auto mb-2 border rounded">
                  <table class="table-compact text-xs w-full">
                    <thead>
                      <tr>
                        <th>Producto Origen</th>
                        <th class="text-right">A Devolver</th>
                        <th>Producto Destino</th>
                        <th class="text-right">A Descontar</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="it in loteToRevert.items" :key="it.id">
                        <td>
                          <span class="badge badge-code-box font-mono font-bold">{{ it.codigo_producto_original }}</span>
                          {{ it.ProductoOriginal?.nombre || 'Desconocido' }}
                        </td>
                        <td class="text-right text-success font-mono font-bold">+{{ parseFloat(it.peso_descontado).toFixed(3) }} kg</td>
                        <td>
                          <span class="badge badge-code-box-blue font-mono font-bold text-info">{{ it.codigo_fraccionado }}</span>
                          {{ it.ProductoFraccionado?.nombre || 'Desconocido' }}
                        </td>
                        <td class="text-right text-danger font-mono font-bold">-{{ parseFloat(it.peso_fraccionado).toFixed(3) }} kg</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <strong>Efectos de la reversión de este lote:</strong>
                <ul class="dialog-bullet-list mt-1 text-sm">
                  <li>Se descontarán los kilos fraccionados del stock de cada producto destino.</li>
                  <li>Se devolverán los kilos al stock y vencimientos de cada producto origen.</li>
                  <li>Las {{ loteToRevert.items.length }} plantillas volverán a estar activas en la lista de conversiones pendientes.</li>
                  <li><em class="text-muted">Nota: Acción local en la app (sin órdenes en BlockWMS).</em></li>
                </ul>
              </div>
            </div>
          </div>
          <div class="win-dialog-footer">
            <button 
              class="win-dialog-btn win-dialog-btn-ok btn-danger-filled" 
              @click="handleRevertirLote" 
              :disabled="revertingLote"
            >
              <i class="ph ph-spinner spinner" v-if="revertingLote"></i>
              {{ revertingLote ? 'Revirtiendo Lote...' : `Sí, Revertir Lote (${loteToRevert.items.length} conversiones)` }}
            </button>
            <button class="win-dialog-btn" @click="loteToRevert = null" :disabled="revertingLote">Cancelar</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { formatDateTime } from '../utils/dateFormat'

const authStore = useAuthStore()

// Pestañas (Tabs)
const activeTab = ref('templates')

// Datos
const fraccionados = ref([])
const productos = ref([])
const conversionLogs = ref([])
const loadingFraccionados = ref(false)
const loadingLogs = ref(false)
const submittingFraccionado = ref(false)
const isEditingFraccionado = ref(false)
const editFraccionadoId = ref(null)
const itemToDelete = ref(null)
const itemToRevert = ref(null)
const revertingLog = ref(false)
const itemsToProcesar = ref([])
const processingFrac = ref(false)
const showModal = ref(false)

const selectedRowItem = ref(null)

const handleRowAction = (action) => {
  const item = selectedRowItem.value
  selectedRowItem.value = null
  if (action === 'procesar') {
    confirmProcesar(item)
  } else if (action === 'editar') {
    openModal(item)
  } else if (action === 'eliminar') {
    confirmDelete(item)
  }
}

// Selección por Lote
const selectedItems = ref([])
const selectAll = ref(false)

// Historial Selección y Reversión Lote
const selectedLogs = ref([])
const selectAllLogs = ref(false)
const loteToRevert = ref(null)
const revertingLote = ref(false)

const alert = ref({ show: false, message: '', type: 'success' })

const openModal = (item = null) => {
  if (item) {
    loadFraccionadoToForm(item)
  } else {
    resetFraccionadoForm()
  }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  resetFraccionadoForm()
}

// Formulario Conversiones / Fraccionados
const defaultFraccionadoForm = {
  codigo_producto_original: '',
  peso_a_fraccionar: 0,
  codigo_fraccionado: '',
  peso_a_descontar: 0
}

const fraccionadoForm = ref({ ...defaultFraccionadoForm })

// Autocomplete Preselección
const origSearchQuery = ref('')
const selectedOrigProduct = ref(null)

const destSearchQuery = ref('')
const selectedDestProduct = ref(null)

const handleOrigProductInput = () => {
  const code = origSearchQuery.value.trim()
  const found = productos.value.find(p => p.codigo === code)
  if (found) {
    selectedOrigProduct.value = found
    fraccionadoForm.value.codigo_producto_original = found.codigo
  } else {
    selectedOrigProduct.value = null
    fraccionadoForm.value.codigo_producto_original = ''
  }
}

const handleDestProductInput = () => {
  const code = destSearchQuery.value.trim()
  const found = productos.value.find(p => p.codigo === code)
  if (found) {
    selectedDestProduct.value = found
    fraccionadoForm.value.codigo_fraccionado = found.codigo
  } else {
    selectedDestProduct.value = null
    fraccionadoForm.value.codigo_fraccionado = ''
  }
}

// Búsqueda y Ordenación
const searchPendientesQuery = ref('')
const searchLogsQuery = ref('')
const mostrarTodasLasPlantillas = ref(false)
const sortKey = ref('id')
const sortOrder = ref(-1) // Más reciente primero

const getSortIcon = (key) => {
  if (sortKey.value !== key) return 'ph-caret-up-down'
  return sortOrder.value === 1 ? 'ph-caret-up' : 'ph-caret-down'
}

const totalKilosADescontarPendientes = computed(() => {
  return filteredAndSortedFraccionados.value.reduce((acc, f) => acc + (parseFloat(f.peso_a_descontar) || 0), 0)
})

const totalKilosAFraccionarPendientes = computed(() => {
  return filteredAndSortedFraccionados.value.reduce((acc, f) => acc + (parseFloat(f.peso_a_fraccionar) || 0), 0)
})

const showAlert = (msg, type = 'success') => {
  alert.value = { show: true, message: msg, type }
  setTimeout(() => { alert.value.show = false }, 3500)
}

// Cargar Datos de Conversiones (Fraccionados)
const fetchFraccionados = async () => {
  loadingFraccionados.value = true
  selectedItems.value = []
  selectAll.value = false
  selectedLogs.value = []
  selectAllLogs.value = false
  try {
    const resProd = await fetch('/api/productos')
    if (resProd.ok) {
      productos.value = await resProd.json()
    }
    const resFrac = await fetch('/api/fraccionados')
    if (resFrac.ok) {
      fraccionados.value = await resFrac.json()
    } else {
      showAlert('Error al cargar historial de conversiones', 'error')
    }
    await fetchLogs()
  } catch (error) {
    console.error('Error fetching fraccionados:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    loadingFraccionados.value = false
  }
}

// Map reactivo para búsqueda O(1) de stock de catálogo
const productStockMap = computed(() => {
  const map = {}
  for (const p of productos.value) {
    if (p && p.codigo) {
      map[String(p.codigo).trim()] = p.stock !== undefined && p.stock !== null ? (parseFloat(p.stock) || 0) : 0
    }
  }
  return map
})

// Helpers para obtención de Stock Actual (O(1))
const getStockOrigen = (f) => {
  if (f.stock_origen !== undefined && f.stock_origen !== null) {
    return parseFloat(f.stock_origen) || 0
  }
  return productStockMap.value[String(f.codigo_producto_original).trim()] || 0
}

const getStockDestino = (f) => {
  if (f.stock_destino !== undefined && f.stock_destino !== null) {
    return parseFloat(f.stock_destino) || 0
  }
  return productStockMap.value[String(f.codigo_fraccionado).trim()] || 0
}

const fetchLogs = async () => {
  loadingLogs.value = true
  try {
    const res = await fetch('/api/fraccionados/logs')
    if (res.ok) {
      conversionLogs.value = await res.json()
    } else {
      console.error('Error al cargar log de conversiones')
    }
  } catch (error) {
    console.error('Error fetching logs:', error)
  } finally {
    loadingLogs.value = false
  }
}

// CRUD: CONVERTIR / FRACCIONADOS
const submitFraccionadoForm = async () => {
  if (!fraccionadoForm.value.codigo_producto_original || !fraccionadoForm.value.codigo_fraccionado) {
    showAlert('Debe completar ambos productos (Origen y Destino)', 'error')
    return
  }

  const pDescontar = parseFloat(fraccionadoForm.value.peso_a_descontar) || 0
  const pFraccionar = parseFloat(fraccionadoForm.value.peso_a_fraccionar) || 0

  if (pFraccionar < pDescontar) {
    showAlert('Validación fallida: El peso a convertir (fraccionar) no puede ser menor al peso a descontar', 'error')
    return
  }

  submittingFraccionado.value = true
  const url = isEditingFraccionado.value ? `/api/fraccionados/${editFraccionadoId.value}` : '/api/fraccionados'
  const method = isEditingFraccionado.value ? 'PUT' : 'POST'

  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        codigo_producto_original: fraccionadoForm.value.codigo_producto_original,
        peso_a_fraccionar: parseFloat(fraccionadoForm.value.peso_a_fraccionar) || 0,
        codigo_fraccionado: fraccionadoForm.value.codigo_fraccionado,
        peso_a_descontar: parseFloat(fraccionadoForm.value.peso_a_descontar) || 0
      })
    })

    const dataRes = await res.json()

    if (res.ok) {
      showAlert(isEditingFraccionado.value ? 'Conversión actualizada correctamente' : 'Conversión registrada exitosamente')
      closeModal()
      fetchFraccionados()
    } else {
      showAlert(dataRes.error || dataRes.mensaje || 'Error al guardar la conversión', 'error')
    }
  } catch (error) {
    console.error('Error saving fraccionado:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    submittingFraccionado.value = false
  }
}

const loadFraccionadoToForm = (item) => {
  isEditingFraccionado.value = true
  editFraccionadoId.value = item.id

  fraccionadoForm.value = {
    codigo_producto_original: item.codigo_producto_original,
    peso_a_fraccionar: parseFloat(item.peso_a_fraccionar),
    codigo_fraccionado: item.codigo_fraccionado,
    peso_a_descontar: parseFloat(item.peso_a_descontar) || 0
  }

  const matchedOrig = productos.value.find(p => p.codigo === item.codigo_producto_original)
  origSearchQuery.value = matchedOrig ? matchedOrig.codigo : item.codigo_producto_original
  selectedOrigProduct.value = matchedOrig || null

  const matchedDest = productos.value.find(p => p.codigo === item.codigo_fraccionado)
  destSearchQuery.value = matchedDest ? matchedDest.codigo : item.codigo_fraccionado
  selectedDestProduct.value = matchedDest || null
}

const cancelFraccionadoEdit = () => {
  closeModal()
}

const resetFraccionadoForm = () => {
  isEditingFraccionado.value = false
  editFraccionadoId.value = null
  fraccionadoForm.value = { ...defaultFraccionadoForm }
  origSearchQuery.value = ''
  destSearchQuery.value = ''
  selectedOrigProduct.value = null
  selectedDestProduct.value = null
}

// Métodos de Selección
const toggleSelectAll = () => {
  if (selectAll.value) {
    selectedItems.value = filteredAndSortedFraccionados.value.map(f => f.id)
  } else {
    selectedItems.value = []
  }
}

const updateSelectAllState = () => {
  const visibleIds = filteredAndSortedFraccionados.value.map(f => f.id)
  if (visibleIds.length === 0) {
    selectAll.value = false
    return
  }
  selectAll.value = visibleIds.every(id => selectedItems.value.includes(id))
}

// PROCESAMIENTO DE FRACCIONADOS
const confirmProcesar = (item) => {
  const pDescontar = parseFloat(item.peso_a_descontar) || 0
  const pFraccionar = parseFloat(item.peso_a_fraccionar) || 0

  if (pFraccionar < pDescontar) {
    showAlert('Validación fallida: El peso a convertir no puede ser menor al peso a descontar', 'error')
    return
  }

  itemsToProcesar.value = [item]
}

const openBulkProcesarModal = () => {
  if (selectedItems.value.length === 0) return
  const items = fraccionados.value.filter(f => selectedItems.value.includes(f.id))
  
  const invalid = items.filter(item => (parseFloat(item.peso_a_fraccionar) || 0) < (parseFloat(item.peso_a_descontar) || 0))
  if (invalid.length > 0) {
    showAlert(`No se puede procesar el lote: Hay ${invalid.length} conversión(es) donde el peso a convertir es menor al peso a descontar`, 'error')
    return
  }

  itemsToProcesar.value = items
}

const closeProcesarModal = () => {
  itemsToProcesar.value = []
}

const totalKilosADescontar = computed(() => {
  return itemsToProcesar.value.reduce((sum, item) => sum + (parseFloat(item.peso_a_descontar) || 0), 0)
})

const totalKilosAFraccionar = computed(() => {
  return itemsToProcesar.value.reduce((sum, item) => sum + (parseFloat(item.peso_a_fraccionar) || 0), 0)
})

const handleProcesar = async () => {
  if (processingFrac.value) return
  if (itemsToProcesar.value.length === 0) return

  // Validación previa al envío
  const invalid = itemsToProcesar.value.filter(item => (parseFloat(item.peso_a_fraccionar) || 0) < (parseFloat(item.peso_a_descontar) || 0))
  if (invalid.length > 0) {
    showAlert('Validación fallida: El peso a convertir no puede ser menor al peso a descontar', 'error')
    return
  }

  processingFrac.value = true
  try {
    let headers = { 'Content-Type': 'application/json' }
    const savedSession = localStorage.getItem('wms_session')
    if (savedSession) {
      try {
        const sess = JSON.parse(savedSession)
        if (sess.sessionId) {
          headers['X-WMS-Session-Id'] = sess.sessionId
          headers['X-WMS-Site-Id'] = sess.siteId || '194326'
          headers['X-WMS-Host'] = sess.host || 'http://192.168.10.2'
        }
      } catch (e) {}
    }

    let res
    if (itemsToProcesar.value.length === 1) {
      res = await fetch(`/api/fraccionados/${itemsToProcesar.value[0].id}/procesar`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          usuario: authStore.user?.nombre || 'Sistema'
        })
      })
    } else {
      res = await fetch('/api/fraccionados/procesar-lote', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ids: itemsToProcesar.value.map(item => item.id),
          usuario: authStore.user?.nombre || 'Sistema'
        })
      })
    }

    const dataRes = await res.json()

    if (res.ok) {
      const ordenNum = dataRes.id_orden_wms || dataRes.comprobante
      const msg = itemsToProcesar.value.length === 1
        ? `Fraccionamiento exitoso (Orden Block #${ordenNum}): Se sumaron ${parseFloat(itemsToProcesar.value[0].peso_a_fraccionar).toFixed(3)} kg al stock de ${dataRes.productoDestinoActualizado?.nombre || itemsToProcesar.value[0].codigo_fraccionado}`
        : `Procesamiento de lote exitoso (Orden Block #${ordenNum}): Se procesaron ${itemsToProcesar.value.length} conversiones`
      showAlert(msg)
      closeProcesarModal()
      fetchFraccionados()
    } else {
      showAlert(dataRes.error || dataRes.mensaje || 'Error al procesar la conversión', 'error')
    }
  } catch (error) {
    console.error('Error processing fraccionado:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    processingFrac.value = false
  }
}

// ELIMINACIÓN
const confirmDelete = (item) => {
  itemToDelete.value = item
}

const deleteItem = async () => {
  if (!itemToDelete.value) return

  try {
    const res = await fetch(`/api/fraccionados/${itemToDelete.value.id}`, { method: 'DELETE' })
    if (res.ok) {
      showAlert('Registro de conversión eliminado correctamente')
      fetchFraccionados()
    } else {
      showAlert('No se pudo eliminar el registro', 'error')
    }
  } catch (error) {
    console.error('Error deleting:', error)
    showAlert('Error de conexión', 'error')
  } finally {
    itemToDelete.value = null
  }
}

// REVERSIÓN DE LOG DE CONVERSIÓN
const confirmRevertir = (item) => {
  itemToRevert.value = item
}

// Métodos de Reversión por Lote
const batchLogsMap = computed(() => {
  const map = {}
  const list = conversionLogs.value || []
  for (let i = 0; i < list.length; i++) {
    const l = list[i]
    if (l && l.comprobante) {
      if (!map[l.comprobante]) {
        map[l.comprobante] = []
      }
      map[l.comprobante].push(l)
    }
  }
  return map
})

const getBatchLogs = (comprobante) => {
  if (!comprobante) return []
  return batchLogsMap.value[comprobante] || []
}

const toggleSelectAllLogs = () => {
  if (selectAllLogs.value) {
    selectedLogs.value = visibleLogs.value.map(l => l.id)
  } else {
    selectedLogs.value = []
  }
}

const updateSelectAllLogsState = () => {
  const visibleIds = visibleLogs.value.map(l => l.id)
  if (visibleIds.length === 0) {
    selectAllLogs.value = false
    return
  }
  selectAllLogs.value = visibleIds.every(id => selectedLogs.value.includes(id))
}

const confirmRevertirLoteComprobante = (comprobante) => {
  const items = getBatchLogs(comprobante)
  if (items.length === 0) return
  loteToRevert.value = {
    comprobante,
    items
  }
}

const openRevertirLoteSeleccionados = () => {
  if (selectedLogs.value.length === 0) return
  const items = conversionLogs.value.filter(l => selectedLogs.value.includes(l.id))
  loteToRevert.value = {
    comprobante: null,
    items
  }
}

const switchToBatchRevert = (comprobante) => {
  itemToRevert.value = null
  confirmRevertirLoteComprobante(comprobante)
}

const handleRevertirLote = async () => {
  if (!loteToRevert.value || revertingLote.value) return
  revertingLote.value = true
  try {
    const payload = loteToRevert.value.comprobante
      ? { comprobante: loteToRevert.value.comprobante, usuario: authStore.user?.nombre || 'Sistema' }
      : { ids: loteToRevert.value.items.map(i => i.id), usuario: authStore.user?.nombre || 'Sistema' }

    const res = await fetch('/api/fraccionados/logs/revertir-lote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    const dataRes = await res.json()
    if (res.ok) {
      showAlert(dataRes.mensaje || 'Lote de conversiones revertido exitosamente')
      loteToRevert.value = null
      selectedLogs.value = []
      selectAllLogs.value = false
      if (itemToRevert.value) itemToRevert.value = null
      await fetchFraccionados()
      activeTab.value = 'templates'
    } else {
      showAlert(dataRes.error || dataRes.mensaje || 'Error al revertir el lote', 'error')
    }
  } catch (error) {
    console.error('Error reverting lote:', error)
    showAlert('Error de conexión al revertir el lote', 'error')
  } finally {
    revertingLote.value = false
  }
}

const handleRevertir = async () => {
  if (!itemToRevert.value || revertingLog.value) return

  revertingLog.value = true
  try {
    const res = await fetch(`/api/fraccionados/logs/${itemToRevert.value.id}/revertir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })

    const dataRes = await res.json()

    if (res.ok) {
      showAlert(dataRes.mensaje || 'Conversión revertida correctamente')
      itemToRevert.value = null
      await fetchFraccionados()
      activeTab.value = 'templates'
    } else {
      showAlert(dataRes.error || dataRes.mensaje || 'Error al revertir la conversión', 'error')
    }
  } catch (error) {
    console.error('Error reverting conversion:', error)
    showAlert('Error de conexión al revertir la conversión', 'error')
  } finally {
    revertingLog.value = false
  }
}

const sortBy = (key) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value * -1
  } else {
    sortKey.value = key
    sortOrder.value = 1
  }
}

// Búsqueda y Ordenación Reactiva
const filteredAndSortedFraccionados = computed(() => {
  let result = [...fraccionados.value]

  // Si no está marcado ver todas, SOLO mostrar las que tengan valores pendientes de convertir
  if (!mostrarTodasLasPlantillas.value) {
    result = result.filter(f => {
      const pFrac = parseFloat(f.peso_a_fraccionar) || 0
      const pDesc = parseFloat(f.peso_a_descontar) || 0
      return pFrac > 0 || pDesc > 0
    })
  }

  if (searchPendientesQuery.value.trim()) {
    const query = searchPendientesQuery.value.toLowerCase().trim()
    result = result.filter(f => {
      const idMatch = f.id ? f.id.toString().includes(query) : false
      const origCodeMatch = f.codigo_producto_original ? f.codigo_producto_original.toLowerCase().includes(query) : false
      const origNameMatch = f.ProductoOriginal?.nombre ? f.ProductoOriginal.nombre.toLowerCase().includes(query) : false
      const destCodeMatch = f.codigo_fraccionado ? f.codigo_fraccionado.toLowerCase().includes(query) : false
      const destNameMatch = f.ProductoFraccionado?.nombre ? f.ProductoFraccionado.nombre.toLowerCase().includes(query) : false
      return idMatch || origCodeMatch || origNameMatch || destCodeMatch || destNameMatch
    })
  }

  if (sortKey.value) {
    result.sort((a, b) => {
      let valA, valB
      if (sortKey.value === 'stock_origen') {
        valA = getStockOrigen(a)
        valB = getStockOrigen(b)
      } else if (sortKey.value === 'stock_destino') {
        valA = getStockDestino(a)
        valB = getStockDestino(b)
      } else {
        valA = a[sortKey.value]
        valB = b[sortKey.value]
      }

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

// Filtrado de logs de conversión procesados (solo fraccionados)
const filteredLogs = computed(() => {
  let result = [...conversionLogs.value]

  // SOLO mostrar conversiones de fraccionado (peso_fraccionado > 0 y código fraccionado asignado)
  result = result.filter(l => {
    const pFrac = parseFloat(l.peso_fraccionado) || 0
    return pFrac > 0 && Boolean(l.codigo_fraccionado)
  })

  if (searchLogsQuery.value.trim()) {
    const query = searchLogsQuery.value.toLowerCase().trim()
    result = result.filter(l => {
      const idMatch = l.id ? l.id.toString().includes(query) : false
      const compMatch = l.comprobante ? l.comprobante.toLowerCase().includes(query) : false
      const wmsMatch = l.id_orden_wms ? l.id_orden_wms.toLowerCase().includes(query) : false
      const origCodeMatch = l.codigo_producto_original ? l.codigo_producto_original.toLowerCase().includes(query) : false
      const origNameMatch = l.ProductoOriginal?.nombre ? l.ProductoOriginal.nombre.toLowerCase().includes(query) : false
      const destCodeMatch = l.codigo_fraccionado ? l.codigo_fraccionado.toLowerCase().includes(query) : false
      const destNameMatch = l.ProductoFraccionado?.nombre ? l.ProductoFraccionado.nombre.toLowerCase().includes(query) : false
      const userMatch = l.usuario ? l.usuario.toLowerCase().includes(query) : false
      return idMatch || compMatch || wmsMatch || origCodeMatch || origNameMatch || destCodeMatch || destNameMatch || userMatch
    })
  }

  return result
})

const logsLimit = ref(60)
const visibleLogs = computed(() => {
  return filteredLogs.value.slice(0, logsLimit.value)
})

onMounted(() => {
  fetchFraccionados()
})
</script>

<style scoped>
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
tr.selected-row {
  background-color: rgba(16, 185, 129, 0.08); /* Soft emerald green for selected conversions */
}

tbody tr:hover {
  background-color: var(--bevel-dark, rgba(0, 0, 0, 0.03)) !important;
}

.badge-summary-pill {
  display: flex;
  gap: 0.75rem;
  font-size: 0.78rem;
  background: rgba(0, 0, 0, 0.2);
  padding: 3px 10px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.15);
}

.text-danger-light { color: #fca5a5; }
.text-success-light { color: #86efac; }

.badge-select-all {
  font-size: 0.82rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  background: rgba(255, 255, 255, 0.15);
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.checkbox-scale {
  transform: scale(1.15);
}

.cursor-pointer { cursor: pointer; }
.select-none { user-select: none; }

.search-mini-box {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  background: var(--bg-window);
  padding: 0.1rem 0.3rem;
  box-shadow: var(--inset-shadow);
  height: 26px;
}

.search-mini-input {
  border: none;
  outline: none;
  font-size: 0.82rem;
  background: transparent;
  color: var(--text-primary);
}

.badge-id {
  background: var(--bg-secondary);
  border: 1px solid var(--bevel-dark);
}

.badge-code-box {
  background: var(--bg-secondary);
  border: 1px solid var(--bevel-dark);
  font-size: 0.82rem;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.badge-code-box-blue {
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  font-size: 0.82rem;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.badge-info-subtle {
  background: rgba(56, 189, 248, 0.15);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
}

.btn-revert {
  color: var(--accent-error);
  border-color: var(--accent-error);
}

.btn-danger-subtle {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-danger-subtle:hover {
  background: rgba(239, 68, 68, 0.28);
  color: #fca5a5;
  border-color: rgba(239, 68, 68, 0.5);
}

.modal-header-orange {
  background-color: var(--accent-orange);
}

.modal-header-success {
  background: var(--accent-success);
}

.modal-header-error {
  background: var(--accent-error);
}

.dialog-table-inset {
  max-height: 160px;
  overflow-y: auto;
  border: 1px solid var(--bevel-dark);
  background: var(--bg-window);
  box-shadow: var(--inset-shadow);
}

.sticky-th-row {
  background: var(--bg-secondary);
  border-bottom: 1px solid var(--bevel-dark);
  position: sticky;
  top: 0;
  z-index: 1;
}

.border-b-subtle {
  border-bottom: 1px solid var(--bg-secondary);
}

.btn-success-filled {
  background-color: var(--accent-success);
  color: white;
}

.btn-danger-filled {
  background-color: var(--accent-error);
  color: white;
}

.dialog-bullet-list {
  margin-left: 1.2rem;
  line-height: 1.4;
}

.border-t-dashed {
  border-top: 1px dashed var(--bevel-dark);
}

.w-30 { width: 30px; }
.w-38 { width: 38px; }
.w-65 { width: 65px; }
.w-90 { width: 90px; }
.w-100 { width: 100px; }
.w-105 { width: 105px; }
.w-110 { width: 110px; }
.w-120 { width: 120px; }
.w-125 { width: 125px; }
.w-130 { width: 130px; }
.w-135 { width: 135px; }
.w-140 { width: 140px; }
.w-160 { width: 160px; }
.w-170 { width: 170px; }
.w-190 { width: 190px; }
.max-w-100 { max-width: 100px; }
.h-28 { height: 28px; }
.max-h-240 { max-height: 240px; }
.max-h-440 { max-height: 440px; }
.max-h-480 { max-height: 480px; }
</style>
