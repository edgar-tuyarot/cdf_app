<template>
  <div class="page-container animate-fade">
    <!-- VISTA 1: LISTADO DE PRODUCTOS Y TABLA (Cuando !showModal) -->
    <div v-if="!showModal">
      <div class="page-header">
        <div class="header-content">
          <h2 class="page-title">Gestión de Productos</h2>
          <p class="page-description">Administra el catálogo de productos y sus detalles.</p>
        </div>
        <div class="header-actions mt-2">
          <input v-if="isAdmin" type="file" ref="stockFileInput" accept=".xlsx, .xls" class="d-none" @change="handleStockFileUpload" />
          <button v-if="isAdmin" class="btn btn-secondary" @click="triggerStockFileInput" :disabled="uploadingStock">
            <i class="ph ph-spinner spinner" v-if="uploadingStock"></i>
            <i class="ph ph-package text-orange" v-else></i> Cargar Stock (Excel)
          </button>
          <button v-if="isAdmin" class="btn btn-secondary" @click="runStockSync" :disabled="syncingBlock">
            <i class="ph ph-spinner spinner" v-if="syncingBlock"></i>
            <i class="ph ph-arrows-clockwise text-orange" v-else></i> Sync Block
          </button>
          <button 
            v-if="isAdmin && productosNoEncontradosBlock.length > 0" 
            class="btn btn-warning font-bold d-inline-flex items-center gap-1" 
            @click="showModalNoEncontradosBlock = true"
            title="Ver productos encontrados en BlockWMS que no existen en la base de datos"
          >
            <i class="ph ph-warning-diamond"></i> {{ productosNoEncontradosBlock.length }} No en BD
          </button>
          <button v-if="!isSucursal" class="btn btn-secondary" @click="exportToExcel" :disabled="loading || productos.length === 0">
            <i class="ph ph-file-xls text-orange"></i> Exportar Vencimientos
          </button>
          <button class="btn btn-secondary" @click="exportTableToExcel" :disabled="loading || filteredAndSortedProductos.length === 0">
            <i class="ph ph-table text-orange"></i> Exportar Tabla
          </button>
          <button v-if="isAdmin" class="btn btn-secondary" @click="desactivarInactivos" :disabled="deactivatingInactivos" title="Evaluar inactividad (Desactivar >30 días / Activar <=30 días)">
            <i class="ph ph-spinner spinner" v-if="deactivatingInactivos"></i>
            <i class="ph ph-clock-afternoon text-orange" v-else></i> Evaluar Inactividad (30 días)
          </button>
          <button v-if="isAdmin" class="btn btn-primary" @click="openModal()">
            <i class="ph ph-plus"></i> Nuevo Producto
          </button>
        </div>
      </div>

      <!-- Mensajes de estado -->
      <div v-if="alert.show" :class="['alert-box mb-4', alert.type]">
        {{ alert.message }}
      </div>

      <!-- Tabla de Productos -->
      <div class="card">
        <div class="card-header responsive-card-header flex-between-center flex-wrap gap-2">
          <span class="card-title">Listado de Productos ({{ filteredAndSortedProductos.length }})</span>
          <div class="header-filter-bar d-flex items-center gap-2 flex-wrap">
            <!-- Filtro de Proveedor -->
            <div class="">
              <i class="ph ph-truck text-muted"></i>
              <select v-model="filterProveedor" class="form-control">
                <option value="">Todos los Proveedores</option>
                <option v-for="prov in proveedores" :key="prov.id" :value="prov.id">
                  {{ prov.nombre }}
                </option>
              </select>
            </div>

            <!-- Buscador -->
            <div class="">
              <i class="ph ph-magnifying-glass text-muted"></i>
              <input 
                type="text" 
                v-model="searchQuery" 
                placeholder="Buscar por código, nombre..." 
                class="form-control"
              />
            </div>

            <!-- Casilla de Ver Productos Desactivados -->
            <label class="d-flex items-center gap-1 font-semibold text-sm cursor-pointer user-select-none">
              <input type="checkbox" v-model="showTodosProductos" class="cursor-pointer" />
              <span>Mostrar desactivados</span>
            </label>

            <!-- Casilla de Solo Productos Destacados -->
            <label class="d-flex items-center gap-1 font-semibold text-sm cursor-pointer user-select-none">
              <input type="checkbox" v-model="showSoloDestacados" class="cursor-pointer" />
              <span>Solo destacados</span>
            </label>
          </div>
        </div>

        <!-- Tabla -->
        <div class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th @click="sortBy('codigo')" class="sortable">
                  Código 
                  <i v-if="sortKey === 'codigo'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th @click="sortBy('nombre')" class="sortable">
                  Nombre 
                  <i v-if="sortKey === 'nombre'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th @click="sortBy('proveedor')" class="sortable">
                  Proveedor 
                  <i v-if="sortKey === 'proveedor'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th @click="sortBy('stock')" class="sortable text-right">
                  {{ isSucursal ? 'KG Stock' : 'Stock' }} 
                  <i v-if="sortKey === 'stock'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th @click="sortBy('piezas_est')" class="sortable text-right" title="Piezas estimadas calculadas dividiendo Stock / Peso por Pieza">
                  Piezas Est.
                  <i v-if="sortKey === 'piezas_est'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th @click="sortBy('activo')" class="sortable text-center">
                  Estado 
                  <i v-if="sortKey === 'activo'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th v-if="!isSucursal" @click="sortBy('updated_at')" class="sortable text-center">
                  Última Modificación 
                  <i v-if="sortKey === 'updated_at'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
                <th @click="sortBy('cantidad_piezas')" class="sortable text-center">
                  Piezas 
                  <i v-if="sortKey === 'cantidad_piezas'" :class="['ph', sortOrder === 1 ? 'ph-caret-up' : 'ph-caret-down']"></i>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr 
                v-for="p in filteredAndSortedProductos" 
                :key="p.codigo" 
                class="clickable-row cursor-pointer" 
                @click="openModal(p)" 
              >
                <td><strong>{{ p.codigo }}</strong></td>
                <td>
                  <span v-if="p.destacado" class="text-warning font-bold me-1" title="Producto Destacado">★</span>
                  {{ p.nombre }}
                </td>
                <td>
                  <span v-if="p.Proveedor" class="font-medium">{{ p.Proveedor.nombre }}</span>
                  <span v-else class="text-muted text-sm">-</span>
                </td>
                <td class="text-right">{{ p.stock }} {{ p.tipo_calculo_piezas !== 'unidad' ? 'kg' : 'ud' }}</td>
                <td class="text-right fw-bold text-blue">{{ getPiezasEstimadas(p) }}</td>
                <td class="text-center">
                  <span :class="p.activo !== false ? 'status-badge-active' : 'status-badge-inactive'">
                    {{ p.activo !== false ? 'Activo' : 'Desactivado' }}
                  </span>
                </td>
                <td v-if="!isSucursal" class="text-center">{{ formatDateTime(p.updated_at) }}</td>
                <td class="text-center fw-bold">{{ calcularPiezasProducto(p.stock, p) }}</td>
              </tr>
            </tbody>
          </table>

          <!-- Estado de Carga -->
          <div v-if="loading" class="loading-state">
            <i class="ph ph-spinner spinner icon-xl"></i>
            Cargando productos...
          </div>

          <!-- Estado Vacío -->
          <div v-if="!loading && filteredAndSortedProductos.length === 0" class="empty-state">
            <i class="ph ph-package icon-xl"></i>
            No hay productos que coincidan con la búsqueda.
          </div>
        </div>
      </div>
    </div>

    <!-- VISTA 2: VISTA DE DETALLE DEL PRODUCTO (Cuando showModal está activo) -->
    <div v-else class="animate-fade">
      <!-- Botón Superior "Volver a la Tabla de Productos" -->
      <div class="flex-between-center flex-wrap gap-2 mb-4">
        <button class="btn btn-secondary font-bold d-flex items-center gap-2" @click="closeModal">
          <i class="ph ph-arrow-left text-lg text-blue"></i> Volver a la Tabla de Productos
        </button>

        <div class="d-flex gap-2 items-center">
          <template v-if="isAdmin && isEditing">
            <button v-if="form.activo !== false" type="button" class="btn btn-warning font-semibold" @click="handleFormDeactivate">
              <i class="ph ph-eye-slash me-1"></i> Desactivar
            </button>
            <button v-else type="button" class="btn btn-success font-semibold" @click="handleFormReactivate">
              <i class="ph ph-check me-1"></i> Activar
            </button>
            <button type="button" class="btn btn-danger font-bold" @click="openModalEliminarDefinitivo">
              <i class="ph ph-trash me-1"></i> Eliminar Definitivo
            </button>
          </template>
        </div>
      </div>

      <!-- Card Banner de Título de la Vista de Detalle -->
      <div class="card mb-3 panel-secondary p-4">
        <div class="flex-between-center flex-nowrap gap-2">
          <div>
            <h3 class="m-0 font-extrabold text-xl">
              <span v-if="isEditing"><i class="ph ph-pencil-simple text-blue me-1"></i> Editar Producto: {{ form.nombre }} ({{ form.codigo }})</span>
              <span v-else><i class="ph ph-plus-circle text-green me-1"></i> Nuevo Producto</span>
            </h3>
          </div>

          <div v-if="isEditing">
            <span :class="form.activo !== false ? 'status-badge-active text-sm' : 'status-badge-inactive text-sm'">
              ● {{ form.activo !== false ? 'Producto Activo' : 'Producto Desactivado' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Formulario de Campos de Detalle del Producto -->
      <form @submit.prevent="saveProducto">
        <div class="grid-responsive-panels">
          
          <!-- Columna Izquierda: Información del Producto y Pesos -->
          <div class="panel-inset p-4 d-flex flex-col gap-3">
            <h4 class="panel-header-sub font-bold text-base m-0 text-primary d-flex items-center gap-1">
              <i class="ph ph-package"></i> Datos y Pesos de Stock
            </h4>
            
            <div class="form-group">
              <label class="form-label">Nombre del Producto *</label>
              <input type="text" v-model="form.nombre" class="form-control" required :disabled="isViewingOnly || !isAdmin" />
            </div>

            <div class="form-group">
              <label class="form-label">Proveedor</label>
              <select v-model="form.proveedor_id" class="form-control" :disabled="isViewingOnly || !isAdmin">
                <option :value="null">-- Ninguno --</option>
                <option v-for="prov in proveedores" :key="prov.id" :value="prov.id">
                  {{ prov.nombre }}
                </option>
              </select>
            </div>

            <!-- Tara / Peso Caja Vacía (Visible solo para proveedores externos, no Elaboración Propia) -->
            <div v-if="form.proveedor_id && !isElaboracionPropia" class="form-group animate-fade">
              <label class="form-label font-bold text-orange">
                <i class="ph ph-package"></i> Tara / Caja Vacía (kg)
              </label>
              <input 
                type="number" 
                step="0.001" 
                min="0" 
                v-model.number="form.peso_caja_vacia" 
                class="form-control font-mono" 
                placeholder="0.000" 
                :disabled="isViewingOnly || !isAdmin" 
              />
              <span class="text-xs text-muted d-block mt-1">Peso de la caja vacía para descuento automático de tara al ingresar mercadería.</span>
            </div>
            
            <div class="form-group">
              <label class="form-label">Producto Fraccionado Relacionado</label>
              <CustomCombobox 
                v-model="fraccionadoSearchQuery" 
                :items="productos.filter(p => p.codigo !== form.codigo && p.activo !== false)" 
                value-key="codigo"
                label-key="nombre"
                input-class="form-control" 
                placeholder="Escribe código o nombre para buscar..." 
                :disabled="isViewingOnly || !isAdmin"
                @input="handleFraccionadoProductInput" 
                @select="handleFraccionadoProductInput" 
              />
              
              <!-- Vista previa del producto seleccionado -->
              <div 
                v-if="selectedFraccionadoProduct" 
                class="selected-product-badge mt-2 animate-fade d-flex items-center gap-2 p-2 text-sm"
              >
                <i class="ph ph-circle-wavy-check text-green text-md"></i>
                <span>
                  Relacionado con: <strong>{{ selectedFraccionadoProduct.nombre }}</strong>
                </span>
              </div>
            </div>
            
            <div class="grid-2col">
              <div class="form-group">
                <div class="flex-between-center mb-1">
                  <label class="form-label mb-0">Código *</label>
                  <button 
                    v-if="isEditing && isAdmin && !isViewingOnly" 
                    type="button" 
                    class="btn btn-sm btn-secondary btn-action-mini text-info font-bold" 
                    @click="openModalCambiarCodigo"
                    title="Modificar el código de este producto en todo el sistema"
                  >
                    <i class="ph ph-pencil-simple"></i> Cambiar
                  </button>
                </div>
                <input type="text" v-model="form.codigo" class="form-control font-mono" :disabled="isEditing || !isAdmin" required />
              </div>
              
              <div class="form-group">
                <label class="form-label">Código de barras</label>
                <input type="text" v-model="form.codigo_barra" class="form-control" placeholder="EAN / Código Barra" :disabled="isViewingOnly || !isAdmin" />
              </div>
            </div>

            <div class="grid-2col">
              <div class="form-group">
                <label class="form-label">Stock</label>
                <input type="number" :step="form.tipo_calculo_piezas !== 'unidad' ? '0.001' : '1'" v-model="form.stock" class="form-control" :disabled="isEditing || !isAdmin" />
              </div>
            </div>

            <div class="form-group mb-2">
              <label class="form-label font-bold">Tipo de Producto / Presentación</label>
              <select v-model="form.tipo_calculo_piezas" class="form-control font-bold" :disabled="isViewingOnly || !isAdmin">
                <option value="normal">Pieza (Horma entera)</option>
                <option value="fraccionado">Fracción (Feteado / Bolsita)</option>
                <option value="unidad">Unidad (Bulto / Unidad)</option>
              </select>
            </div>

            <div class="grid-2col">
              <div v-if="form.tipo_calculo_piezas === 'normal' || !form.tipo_calculo_piezas" class="form-group">
                <label class="form-label">Peso x Pieza (kg) *</label>
                <input type="number" step="0.001" v-model="form.peso_pieza" class="form-control" :disabled="isViewingOnly || !isAdmin" required />
              </div>

              <div v-if="form.tipo_calculo_piezas === 'fraccionado'" class="form-group">
                <label class="form-label">Peso x Bolsita (kg) *</label>
                <input type="number" step="0.001" v-model="form.peso_fraccion" class="form-control" :disabled="isViewingOnly || !isAdmin" required />
              </div>

              <div v-if="form.tipo_calculo_piezas === 'unidad'" class="form-group">
                <label class="form-label">Peso x Unidad (kg) *</label>
                <input type="number" step="0.001" v-model="form.peso_unidad" class="form-control" :disabled="isViewingOnly || !isAdmin" required />
              </div>

              <div class="form-group">
                <label class="form-label">Piezas Calculadas (Auto)</label>
                <input type="number" :value="calcularPiezasProducto(form.stock, form)" class="form-control font-bold text-success" disabled />
              </div>
            </div>

            <div class="grid-2col">
              <div class="form-group">
                <label class="form-label">Stock p/ Decomisar</label>
                <input type="number" :step="form.tipo_calculo_piezas !== 'unidad' ? '0.001' : '1'" v-model="form.kg_decomiso" class="form-control" :disabled="isViewingOnly || !isAdmin" />
              </div>
              
              <div class="form-group">
                <label class="form-label">Stock p/ Picada</label>
                <input type="number" :step="form.tipo_calculo_piezas !== 'unidad' ? '0.001' : '1'" v-model="form.kg_recorte" class="form-control" :disabled="isViewingOnly || !isAdmin" />
              </div>
            </div>

            <div class="product-checks-bar grid-2col pt-2">
              <label class="d-flex items-center gap-1 text-sm cursor-pointer user-select-none text-primary">
                <input type="checkbox" v-model="form.destacado" class="cursor-pointer check-15" :disabled="isViewingOnly || !isAdmin" />
                <span class="font-bold text-warning"><i class="ph ph-star-fill"></i> Destacado</span>
              </label>
              <label class="d-flex items-center gap-1 text-sm cursor-pointer user-select-none text-primary">
                <input type="checkbox" v-model="form.activo" class="cursor-pointer check-15" :disabled="isViewingOnly || !isAdmin" />
                <span class="font-bold text-success"><i class="ph ph-check-square"></i> Activo (Habilitado)</span>
              </label>
            </div>
          </div>

          <!-- Columna Derecha: Sucursales Habilitadas para Pedido -->
          <div class="panel-inset p-4 d-flex flex-col gap-3 h-full">
            <div class="panel-header-sub">
              <div>
                <h4 class="m-0 font-bold text-base text-primary d-flex items-center gap-1">
                  <i class="ph ph-storefront text-blue text-lg"></i> Sucursales Habilitadas para Pedido
                </h4>
                <p class="text-xs text-muted m-0">
                  Selecciona las sucursales autorizadas a realizar pedidos de este producto.
                </p>
              </div>
              <div v-if="isAdmin && !isViewingOnly" class="d-flex gap-1">
                <button type="button" class="btn btn-secondary btn-sm text-xs" @click="form.sucursalesHabilitadas = sucursales.map(s => s.id)">
                  Marcar Todas
                </button>
                <button type="button" class="btn btn-secondary btn-sm text-xs" @click="form.sucursalesHabilitadas = []">
                  Desmarcar
                </button>
              </div>
            </div>

            <div class="table-container sucursales-list-container">
              <div class="d-flex flex-col gap-1">
                <label 
                  v-for="suc in sucursales" 
                  :key="suc.id" 
                  :class="['item-checkbox-row', { 'is-active': form.sucursalesHabilitadas.includes(suc.id) }]"
                >
                  <input 
                    type="checkbox" 
                    :value="suc.id" 
                    v-model="form.sucursalesHabilitadas" 
                    :disabled="isViewingOnly || !isAdmin"
                    class="checkbox-input-accent" 
                  />
                  <span class="font-semibold text-sm text-primary">
                    {{ suc.sucursal }}
                  </span>
                  <span v-if="form.sucursalesHabilitadas.includes(suc.id)" class="badge-pill-success ms-auto">
                    Habilitada
                  </span>
                  <span v-else class="badge-pill-secondary ms-auto">
                    No disponible
                  </span>
                </label>

                <div v-if="!sucursales || sucursales.length === 0" class="text-center p-4 text-muted fst-italic">
                  No hay sucursales registradas en la base de datos.
                </div>
              </div>
            </div>
          </div>        
        </div>

        <!-- Barra Inferior de Navegación y Guardado -->
        <div class="card mt-3 flex-between-center panel-secondary p-4">
          <button type="button" class="btn btn-secondary d-flex items-center gap-1 font-bold text-primary" @click="closeModal">
            <i class="ph ph-arrow-left text-blue"></i> Volver a la Tabla de Productos
          </button>

          <button v-if="isAdmin && !isViewingOnly" type="submit" class="btn btn-primary btn-lg font-extrabold px-4" :disabled="saving">
            <i class="ph ph-spinner spinner" v-if="saving"></i>
            <i class="ph ph-floppy-disk me-1" v-else></i> Guardar Cambios
          </button>
        </div>
      </form>
    </div>

    <!-- Modal Confirmación Eliminar -->
    <Teleport to="body">
      <div v-if="itemToDelete" class="win-dialog-overlay" @mousedown.self="itemToDelete = null">
        <div class="win-dialog">
          <div class="win-dialog-titlebar">
            <span class="win-dialog-titlebar-text">Confirmar Desactivación</span>
            <button class="win-dialog-close" @click="itemToDelete = null">✕</button>
          </div>
          <div class="win-dialog-body">
            <i class="ph ph-warning-circle win-dialog-icon text-red"></i>
            <p class="win-dialog-msg">
              ¿Estás seguro de que deseas desactivar el producto <strong>{{ itemToDelete.nombre }}</strong>?<br><br>El producto dejará de estar visible para pedidos y movimientos, pero podrás volver a activarlo en cualquier momento.
            </p>
          </div>
          <div class="win-dialog-footer">
            <button class="win-dialog-btn win-dialog-btn-ok" @click="deleteProducto">Sí</button>
            <button class="win-dialog-btn" @click="itemToDelete = null">No</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Cambiar Código de Producto -->
    <Teleport to="body">
      <div v-if="showModalCambiarCodigo" class="win-dialog-overlay" @mousedown.self="closeModalCambiarCodigo">
        <div class="win-dialog dialog-sm">
          <div class="win-dialog-titlebar dialog-titlebar-primary">
            <span class="win-dialog-titlebar-text text-white font-bold d-flex items-center gap-1">
              <i class="ph ph-pencil-simple"></i> Cambiar Código de Producto
            </span>
            <button class="win-dialog-close text-white" @click="closeModalCambiarCodigo">✕</button>
          </div>
          <div class="win-dialog-body dialog-body-padded">
            <div class="dialog-info-card">
              <div><strong>Producto:</strong> {{ form.nombre }}</div>
              <div><strong>Código Actual:</strong> <span class="font-mono font-bold text-orange">{{ form.codigo }}</span></div>
            </div>

            <div class="form-group">
              <label class="form-label font-bold text-sm">Nuevo Código *</label>
              <input 
                type="text" 
                v-model="nuevoCodigoInput" 
                class="form-control font-mono font-bold text-uppercase text-md" 
                placeholder="Ej: 1057A" 
                required 
                @keyup.enter="confirmarCambioCodigo"
                :disabled="cambiandoCodigo"
              />
            </div>

            <div class="alert-box alert-danger text-xs">
              <i class="ph ph-warning text-lg flex-shrink-0"></i>
              <span>
                <strong>Atención:</strong> Esta acción modificará el código del producto y actualizará automáticamente <strong>todo su historial</strong> en la base de datos (stock, pedidos, vencimientos, movimientos y recetas).
              </span>
            </div>
          </div>
          <div class="win-dialog-footer dialog-footer-padded">
            <button class="win-dialog-btn win-dialog-btn-ok" @click="confirmarCambioCodigo" :disabled="cambiandoCodigo || !nuevoCodigoInput.trim()">
              <i class="ph ph-spinner spinner" v-if="cambiandoCodigo"></i>
              {{ cambiandoCodigo ? 'Cambiando...' : 'Confirmar Cambio' }}
            </button>
            <button class="win-dialog-btn" @click="closeModalCambiarCodigo" :disabled="cambiandoCodigo">Cancelar</button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Confirmación Eliminación Definitiva -->
    <Teleport to="body">
      <div v-if="showModalEliminarDefinitivo" class="win-dialog-overlay" @mousedown.self="showModalEliminarDefinitivo = false">
        <div class="win-dialog dialog-md">
          <div class="win-dialog-titlebar dialog-titlebar-danger">
            <span class="win-dialog-titlebar-text text-white font-bold d-flex items-center gap-1">
              <i class="ph ph-warning-octagon"></i> Eliminar Producto Definitivamente
            </span>
            <button class="win-dialog-close text-white" @click="showModalEliminarDefinitivo = false">✕</button>
          </div>
          <div class="win-dialog-body dialog-body-padded">
            <div class="dialog-info-card">
              <div><strong>Producto:</strong> {{ form.nombre }}</div>
              <div><strong>Código:</strong> <span class="font-mono font-bold text-danger">{{ form.codigo }}</span></div>
            </div>

            <div class="alert-box alert-danger">
              <i class="ph ph-warning-circle text-danger text-xl flex-shrink-0"></i>
              <div>
                <strong>¿Estás completamente seguro de borrarlo?</strong><br>
                Esta acción es <strong>definitiva e irreversible</strong>. Se eliminará el producto del catálogo y <strong>todo su historial en la base de datos</strong> (stock en todas las sucursales, lotes/vencimientos, movimientos y recetas).
              </div>
            </div>
          </div>
          <div class="win-dialog-footer dialog-footer-padded d-flex justify-end gap-2">
            <button class="btn btn-danger font-bold" @click="confirmarEliminarDefinitivo" :disabled="eliminandoDefinitivo">
              <i class="ph ph-spinner spinner" v-if="eliminandoDefinitivo"></i>
              <i class="ph ph-trash" v-else></i>
              {{ eliminandoDefinitivo ? 'Eliminando...' : 'Sí, Eliminar Definitivamente' }}
            </button>
            <button class="win-dialog-btn" @click="showModalEliminarDefinitivo = false" :disabled="eliminandoDefinitivo">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Modal Productos de BlockWMS no encontrados en la BBDD -->
    <Teleport to="body">
      <div v-if="showModalNoEncontradosBlock" class="win-dialog-overlay" @mousedown.self="showModalNoEncontradosBlock = false">
        <div class="win-dialog dialog-lg dialog-h-max d-flex flex-col">
          <div class="win-dialog-titlebar dialog-titlebar-warning">
            <span class="win-dialog-titlebar-text text-white font-bold d-flex items-center gap-1">
              <i class="ph ph-warning-diamond"></i> Productos en BlockWMS no encontrados en la BBDD ({{ productosNoEncontradosBlock.length }})
            </span>
            <button class="win-dialog-close text-white" @click="showModalNoEncontradosBlock = false">✕</button>
          </div>

          <div class="win-dialog-body dialog-body-padded overflow-y-auto flex-1">
            
            <!-- Banner Informativo -->
            <div class="alert-box alert-warning">
              <i class="ph ph-info text-warning text-lg flex-shrink-0"></i>
              <div>
                Durante la sincronización con BlockWMS se encontraron <strong>{{ productosNoEncontradosBlock.length }} productos con stock</strong> en el depósito que <strong>no están registrados en la base de datos</strong> de la aplicación.
                <div class="mt-1 text-warning">
                  Podés agregarlos directamente al catálogo usando el botón <strong>"+ Crear"</strong> en cada fila o exportar la lista a Excel.
                </div>
              </div>
            </div>

            <!-- Barra de Búsqueda y Estadísticas -->
            <div class="flex-between-center gap-3 flex-wrap">
              <div class="search-box filter-chip-box w-280">
                <i class="ph ph-magnifying-glass text-muted"></i>
                <input 
                  type="text" 
                  v-model="searchNoEncontradosQuery" 
                  placeholder="Filtrar por código, nombre, EAN..." 
                  class="w-full"
                />
              </div>

              <div class="text-sm text-muted font-semibold">
                Stock total no vinculado: <strong class="text-warning">{{ totalKilosNoEncontrados.toFixed(3) }} kg/ud</strong>
              </div>
            </div>

            <!-- Tabla de Productos No Encontrados -->
            <div class="table-container-scrollable">
              <table class="data-table text-sm w-full">
                <thead class="sticky-thead">
                  <tr>
                    <th class="w-14 text-left">Código Block</th>
                    <th class="w-38 text-left">Descripción (BlockWMS)</th>
                    <th class="w-14 text-right">Stock Block</th>
                    <th class="w-14 text-left">EAN / Barra</th>
                    <th class="w-10 text-left">Lotes / Ubic.</th>
                    <th class="w-10 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="item in filteredNoEncontrados" :key="item.codigo" class="border-bottom-bevel">
                    <td class="font-mono font-bold text-info">{{ item.codigo }}</td>
                    <td class="font-semibold">{{ item.nombre }}</td>
                    <td class="text-right font-bold text-success">{{ Number(item.cantidad_fisica).toFixed(3) }}</td>
                    <td class="font-mono text-muted text-xs">{{ item.ean !== '-' ? item.ean : '—' }}</td>
                    <td class="text-xs text-muted" :title="`Lotes: ${item.lote} | Ubic: ${item.ubicacion}`">
                      {{ item.lote !== '-' ? item.lote : (item.ubicacion !== '-' ? item.ubicacion : '—') }}
                    </td>
                    <td class="text-center">
                      <button 
                        v-if="isAdmin" 
                        class="btn btn-sm btn-primary btn-action-mini font-bold" 
                        @click="crearProductoDesdeBlock(item)"
                        title="Crear este producto en el catálogo con los datos de Block"
                      >
                        <i class="ph ph-plus"></i> Crear
                      </button>
                    </td>
                  </tr>
                  <tr v-if="filteredNoEncontrados.length === 0">
                    <td colspan="6" class="text-center text-muted p-4">
                      No hay productos que coincidan con el filtro.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

          </div>

          <div class="win-dialog-footer dialog-footer-padded flex-between-center">
            <button class="btn btn-secondary d-inline-flex items-center gap-1 text-sm" @click="exportarNoEncontradosExcel">
              <i class="ph ph-file-xls text-orange text-md"></i> Exportar a Excel
            </button>
            <button class="win-dialog-btn" @click="showModalNoEncontradosBlock = false">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Planilla de Stock para Impresión (Sólo visible al imprimir) -->
    <div id="print-stock-sheet" class="only-print-layout" v-if="!showModal">
      <div class="print-sheet-header">
        <h2>PLANILLA DE CONTROL DE STOCK</h2>
        <p>Fecha de Impresión: {{ new Date().toLocaleString('es-ES') }}</p>
      </div>
      <table class="print-sheet-table">
        <thead>
          <tr>
            <th class="col-codigo text-left">CÓDIGO</th>
            <th class="text-left">PRODUCTO</th>
            <th class="col-piezas text-center">PIEZAS</th>
            <th class="col-stock text-center">STOCK</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in filteredAndSortedProductos" :key="p.codigo">
            <td><strong>{{ p.codigo }}</strong></td>
            <td>{{ p.nombre }}</td>
            <td class="text-center">{{ p.cantidad_piezas }}</td>
            <td class="empty-stock-cell"></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { calcularPiezasProducto } from '../utils/calculoPiezas'

const authStore = useAuthStore()
const isAdmin = computed(() => authStore.user?.rol?.toLowerCase() === 'admin')
const isSucursal = computed(() => authStore.user?.rol?.toLowerCase() === 'sucursal')

const productos = ref([])
const sucursales = ref([])
const proveedores = ref([])
const filterProveedor = ref('')

const fetchSucursales = async () => {
  try {
    const res = await fetch('/api/sucursales')
    if (res.ok) {
      sucursales.value = await res.json()
    }
  } catch (error) {
    console.error('Error fetching sucursales:', error)
  }
}

const fetchProveedores = async () => {
  try {
    const res = await fetch('/api/proveedores')
    if (res.ok) {
      proveedores.value = await res.json()
    }
  } catch (error) {
    console.error('Error fetching proveedores:', error)
  }
}

const formatDateTime = (dateVal) => {
  if (!dateVal) return '-'
  try {
    const d = new Date(dateVal)
    if (isNaN(d.getTime())) return '-'
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const year = d.getFullYear()
    const hours = String(d.getHours()).padStart(2, '0')
    const minutes = String(d.getMinutes()).padStart(2, '0')
    return `${day}/${month}/${year} ${hours}:${minutes}`
  } catch (e) {
    return '-'
  }
}
const loading = ref(true)
const saving = ref(false)
const showModal = ref(false)
const isEditing = ref(false)
const itemToDelete = ref(null)
const uploading = ref(false)
const uploadingStock = ref(false)
const syncingBlock = ref(false)
const fileInput = ref(null)
const stockFileInput = ref(null)

// Estados para Cambiar Código de Producto
const showModalCambiarCodigo = ref(false)
const nuevoCodigoInput = ref('')
const cambiandoCodigo = ref(false)

const openModalCambiarCodigo = () => {
  nuevoCodigoInput.value = ''
  showModalCambiarCodigo.value = true
}

const closeModalCambiarCodigo = () => {
  showModalCambiarCodigo.value = false
  nuevoCodigoInput.value = ''
}

const confirmarCambioCodigo = async () => {
  const nuevo = String(nuevoCodigoInput.value || '').trim()
  const actual = String(form.value.codigo || '').trim()
  if (!nuevo) {
    showAlert('Debes ingresar un nuevo código.', 'error')
    return
  }
  if (nuevo.toUpperCase() === actual.toUpperCase()) {
    showAlert('El nuevo código no puede ser igual al actual.', 'error')
    return
  }

  cambiandoCodigo.value = true
  try {
    const res = await fetch(`/api/productos/${encodeURIComponent(actual)}/cambiar-codigo`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nuevoCodigo: nuevo })
    })
    const data = await res.json()
    if (res.ok) {
      showAlert(data.mensaje || `Código cambiado a "${data.codigoNuevo}".`, 'success')
      form.value.codigo = data.codigoNuevo
      closeModalCambiarCodigo()
      await fetchProductos()
    } else {
      showAlert(data.error || 'Error al cambiar código del producto.', 'error')
    }
  } catch (err) {
    console.error('Error al cambiar código:', err)
    showAlert('Error de conexión al cambiar código.', 'error')
  } finally {
    cambiandoCodigo.value = false
  }
}

// Estados para Productos de BlockWMS no encontrados en la BBDD
const productosNoEncontradosBlock = ref([])
const showModalNoEncontradosBlock = ref(false)
const searchNoEncontradosQuery = ref('')

const filteredNoEncontrados = computed(() => {
  const q = searchNoEncontradosQuery.value.trim().toLowerCase()
  if (!q) return productosNoEncontradosBlock.value
  return productosNoEncontradosBlock.value.filter(p => {
    return (p.codigo && p.codigo.toLowerCase().includes(q)) ||
           (p.nombre && p.nombre.toLowerCase().includes(q)) ||
           (p.ean && p.ean.toLowerCase().includes(q))
  })
})

const totalKilosNoEncontrados = computed(() => {
  return productosNoEncontradosBlock.value.reduce((sum, p) => sum + (parseFloat(p.cantidad_fisica) || 0), 0)
})

const crearProductoDesdeBlock = (item) => {
  showModalNoEncontradosBlock.value = false
  openModal()
  form.value.codigo = String(item.codigo || '').trim()
  form.value.nombre = String(item.nombre || '').trim()
  form.value.stock = parseFloat(item.cantidad_fisica) || 0
  form.value.codigo_barra = item.ean && item.ean !== '-' ? String(item.ean).trim() : ''
}

const exportarNoEncontradosExcel = () => {
  if (productosNoEncontradosBlock.value.length === 0) return

  let csvContent = '\uFEFF' // BOM para Excel
  csvContent += 'Código Block;Descripción;Stock Físico Block;EAN / Código Barras;Lotes;Ubicaciones\n'

  productosNoEncontradosBlock.value.forEach(p => {
    const cod = p.codigo || ''
    const nom = p.nombre || ''
    const stk = p.cantidad_fisica || 0
    const ean = p.ean !== '-' ? p.ean : ''
    const lot = p.lote !== '-' ? p.lote : ''
    const ubi = p.ubicacion !== '-' ? p.ubicacion : ''
    csvContent += `"${cod}";"${nom}";"${stk}";"${ean}";"${lot}";"${ubi}"\n`
  })

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  const dateStr = new Date().toISOString().split('T')[0]
  link.setAttribute('download', `Productos_Block_No_Encontrados_${dateStr}.csv`)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  showAlert('Listado de productos no encontrados exportado correctamente', 'success')
}

const runStockSync = async () => {
  const savedSession = localStorage.getItem('wms_session')
  if (!savedSession) {
    showAlert('No hay una sesión activa de BlockWMS. Por favor inicie sesión en Configuración de BlockWMS antes de sincronizar stock.', 'warning')
    return
  }

  let headers = { 'Content-Type': 'application/json' }
  try {
    const sess = JSON.parse(savedSession)
    if (sess && sess.sessionId) {
      headers['X-WMS-Session-Id'] = sess.sessionId
      headers['X-WMS-Site-Id'] = sess.siteId || '194326'
      headers['X-WMS-Host'] = sess.host || 'http://192.168.10.2'
    } else {
      showAlert('No hay una sesión activa de BlockWMS. Por favor inicie sesión en Configuración de BlockWMS.', 'warning')
      return
    }
  } catch (e) {
    showAlert('La sesión guardada de BlockWMS es inválida. Por favor vuelva a iniciar sesión en Configuración.', 'warning')
    return
  }

  syncingBlock.value = true
  showAlert('Iniciando sincronización de stock con BlockWMS...', 'info')
  try {
    const res = await fetch('/api/wms/sync-stock', { method: 'POST', headers })
    const data = await res.json()
    if (res.ok && data.ok) {
      const msg = data.message || data.mensaje || 'Sincronización de stock con BlockWMS completada exitosamente.'
      showAlert(msg, 'success')
      await fetchProductos()

      // Verificar y abrir modal si hay productos en Block que no están en la BBDD
      const missing = data.report?.noEncontrados || []
      productosNoEncontradosBlock.value = missing
      if (missing.length > 0) {
        searchNoEncontradosQuery.value = ''
        showModalNoEncontradosBlock.value = true
      }
    } else {
      throw new Error(data.error || 'Error en la sincronización con BlockWMS.')
    }
  } catch (err) {
    showAlert(`Error al sincronizar con BlockWMS: ${err.message}`, 'error')
  } finally {
    syncingBlock.value = false
  }
}

const alert = ref({
  show: false,
  message: '',
  type: 'success'
})

const searchQuery = ref('')
const showTodosProductos = ref(false)
const showSoloDestacados = ref(false)
const filterStatus = ref('todos')
const sortKey = ref('nombre')
const sortOrder = ref(1) // 1 = asc, -1 = desc

const getPiezasEstimadasNum = (p) => {
  if (!p) return 0
  return calcularPiezasProducto(p.stock, p)
}

const getPiezasEstimadas = (p) => {
  if (!p) return 0
  return calcularPiezasProducto(p.stock, p)
}

// Filtro y ordenación reactiva de productos
const filteredAndSortedProductos = computed(() => {
  let result = [...productos.value]

  // Filtro por proveedor
  if (filterProveedor.value) {
    const provId = parseInt(filterProveedor.value, 10)
    result = result.filter(p => p.proveedor_id === provId)
  }

  // Si la casilla "Mostrar desactivados" NO está marcada, mostrar solo productos activos
  if (!showTodosProductos.value) {
    result = result.filter(p => p.activo !== false)
  } else if (filterStatus.value === 'con_fraccionado') {
    result = result.filter(p => p.codigo_fraccionado && p.codigo_fraccionado.trim() !== '')
  }

  // Filtro de solo destacados
  if (showSoloDestacados.value) {
    result = result.filter(p => p.destacado === true || p.destacado === 1 || p.destacado === 'true' || p.destacado === '1')
  }

  // Búsqueda
  if (searchQuery.value.trim()) {
    const query = searchQuery.value.toLowerCase().trim()
    result = result.filter(p => {
      const codigoMatch = p.codigo ? p.codigo.toString().toLowerCase().includes(query) : false
      const nombreMatch = p.nombre ? p.nombre.toLowerCase().includes(query) : false
      const eanMatch = p.codigo_barra ? p.codigo_barra.toString().toLowerCase().includes(query) : false
      const provMatch = p.Proveedor?.nombre ? p.Proveedor.nombre.toLowerCase().includes(query) : false
      return codigoMatch || nombreMatch || eanMatch || provMatch
    })
  }

  // Ordenación
  if (sortKey.value) {
    result.sort((a, b) => {
      if (sortKey.value === 'piezas_est') {
        const pzA = getPiezasEstimadasNum(a)
        const pzB = getPiezasEstimadasNum(b)
        return (pzA - pzB) * sortOrder.value
      }

      if (sortKey.value === 'proveedor') {
        const nameA = a.Proveedor?.nombre || ''
        const nameB = b.Proveedor?.nombre || ''
        return nameA.localeCompare(nameB, undefined, { numeric: true, sensitivity: 'base' }) * sortOrder.value
      }

      let valA = a[sortKey.value]
      let valB = b[sortKey.value]

      if (sortKey.value === 'updated_at') {
        const timeA = valA ? new Date(valA).getTime() : 0
        const timeB = valB ? new Date(valB).getTime() : 0
        return (timeA - timeB) * sortOrder.value
      }

      if (sortKey.value === 'activo') {
        const statusA = a.activo !== false ? 1 : 0
        const statusB = b.activo !== false ? 1 : 0
        return (statusA - statusB) * sortOrder.value
      }

      // Valores por defecto
      if (valA === undefined || valA === null) valA = ''
      if (valB === undefined || valB === null) valB = ''

      // Verificamos si son numéricos
      const isNumeric = !isNaN(parseFloat(valA)) && isFinite(valA) && !isNaN(parseFloat(valB)) && isFinite(valB)

      if (isNumeric) {
        return (parseFloat(valA) - parseFloat(valB)) * sortOrder.value
      } else {
        return valA.toString().localeCompare(valB.toString(), undefined, { numeric: true, sensitivity: 'base' }) * sortOrder.value
      }
    })
  }

  return result
})

const sortBy = (key) => {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value * -1
  } else {
    sortKey.value = key
    sortOrder.value = 1
  }
}

const defaultForm = {
  codigo: '',
  nombre: '',
  stock: 0,
  kilos_calculado: 0,
  peso_pieza: 0,
  peso_fraccion: 0,
  peso_unidad: 1.000,
  tipo_calculo_piezas: 'normal',
  cantidad_piezas: 0,
  vencimientos: '',
  vencimientosList: [],
  kg_fraccionados: 0,
  kg_decomiso: 0,
  kg_recorte: 0,
  destacado: false,
  codigo_barra: '',
  pesable: true,
  activo: true,
  codigo_fraccionado: '',
  sucursalesHabilitadas: [],
  proveedor_id: null,
  peso_caja_vacia: 0
}

const isElaboracionPropia = computed(() => {
  if (!form.value.proveedor_id) return false
  const prov = proveedores.value.find(p => p.id === form.value.proveedor_id)
  return prov ? prov.nombre.toLowerCase().includes('elaboracion') : form.value.proveedor_id === 8
})

const form = ref({ ...defaultForm })
const fraccionadoSearchQuery = ref('')

const selectedFraccionadoProduct = computed(() => {
  if (!form.value.codigo_fraccionado) return null
  return productos.value.find(p => p.codigo === form.value.codigo_fraccionado) || null
})

const handleFraccionadoProductInput = () => {
  const code = fraccionadoSearchQuery.value.trim()
  const found = productos.value.find(p => p.codigo === code)
  if (found) {
    form.value.codigo_fraccionado = found.codigo
  } else {
    form.value.codigo_fraccionado = ''
  }
}

watch(() => form.value.tipo_calculo_piezas, (newVal) => {
  if (newVal === 'normal' || newVal === 'fraccionado') {
    form.value.pesable = true
  } else if (newVal === 'unidad') {
    form.value.pesable = false
  }
})

// reactive sum of pieces in the modal list
const formTotalPieces = computed(() => {
  if (!form.value.vencimientosList || !Array.isArray(form.value.vencimientosList)) return 0
  return form.value.vencimientosList.reduce((acc, curr) => acc + (parseInt(curr.piezas, 10) || 0), 0)
})

const agregarVencimientoRow = () => {
  if (!form.value.vencimientosList) {
    form.value.vencimientosList = []
  }
  form.value.vencimientosList.push({ vencimiento: '', piezas: 1 })
}

const eliminarVencimientoRow = (index) => {
  form.value.vencimientosList.splice(index, 1)
}

const showAlert = (msg, type = 'success') => {
  alert.value = { show: true, message: msg, type }
  setTimeout(() => { alert.value.show = false }, 3000)
}

const fetchProductos = async () => {
  loading.value = true
  try {
    const res = await fetch('/api/productos')
    if (res.ok) {
      productos.value = await res.json()
    } else {
      showAlert('Error al cargar productos', 'error')
    }
  } catch (error) {
    console.error('Error fetching productos:', error)
    showAlert('Error de conexión', 'error')
  } finally {
    loading.value = false
  }
}

const isViewingOnly = ref(false)

const openModal = async (producto = null) => {
  if (producto) {
    isViewingOnly.value = !isAdmin.value
    isEditing.value = true
    form.value = { 
      ...defaultForm,
      ...producto,
      destacado: Boolean(producto.destacado),
      proveedor_id: producto.proveedor_id || null,
      vencimientosList: producto.vencimientosList ? [...producto.vencimientosList] : [],
      sucursalesHabilitadas: []
    }
    fraccionadoSearchQuery.value = producto.codigo_fraccionado || ''
    
    try {
      const res = await fetch(`/api/productos/${producto.codigo}/sucursales`)
      if (res.ok) {
        form.value.sucursalesHabilitadas = await res.json()
      }
    } catch (e) {
      console.error('Error fetching enabled sucursales:', e)
    }
  } else {
    isViewingOnly.value = false
    isEditing.value = false
    form.value = { 
      ...defaultForm, 
      vencimientosList: [],
      sucursalesHabilitadas: sucursales.value.map(s => s.id)
    }
    fraccionadoSearchQuery.value = ''
  }
  showModal.value = true
  window.scrollTo(0, 0)
}

const closeModal = () => {
  showModal.value = false
  form.value = { ...defaultForm, vencimientosList: [], sucursalesHabilitadas: [] }
  fraccionadoSearchQuery.value = ''
  window.scrollTo(0, 0)
}

const saveProducto = async () => {
  saving.value = true
  
  // Set calculated pieces count
  form.value.cantidad_piezas = formTotalPieces.value
  
  const url = isEditing.value ? `/api/productos/${form.value.codigo}` : '/api/productos'
  const method = isEditing.value ? 'PUT' : 'POST'
  
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form.value)
    })
    
    if (res.ok) {
      showAlert(isEditing.value ? 'Producto actualizado' : 'Producto creado')
      closeModal()
      fetchProductos()
    } else {
      const errData = await res.json().catch(() => ({}))
      showAlert(errData.error || 'Error al guardar producto', 'error')
    }
  } catch (error) {
    console.error('Error saving:', error)
    showAlert('Error de conexión', 'error')
  } finally {
    saving.value = false
  }
}

const confirmDelete = (prod) => {
  itemToDelete.value = prod
}

const deleteProducto = async () => {
  if (!itemToDelete.value) return
  
  try {
    const res = await fetch(`/api/productos/${itemToDelete.value.codigo}`, {
      method: 'DELETE'
    })
    if (res.ok) {
      showAlert('Producto desactivado exitosamente')
      fetchProductos()
    } else {
      showAlert('Error al desactivar el producto', 'error')
    }
  } catch (error) {
    console.error('Error deleting:', error)
    showAlert('Error de conexión', 'error')
  } finally {
    itemToDelete.value = null
  }
}

const reactivarProducto = async (prod) => {
  try {
    const res = await fetch(`/api/productos/${prod.codigo}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...prod, activo: true })
    })
    if (res.ok) {
      showAlert('Producto reactivado exitosamente')
      fetchProductos()
    } else {
      showAlert('Error al reactivar el producto', 'error')
    }
  } catch (error) {
    console.error('Error reactivating:', error)
    showAlert('Error de conexión', 'error')
  }
}

const handleFormDeactivate = () => {
  closeModal()
  confirmDelete(form.value)
}

const handleFormReactivate = async () => {
  await reactivarProducto(form.value)
  closeModal()
}

// Estados y Métodos para Eliminación Definitiva
const showModalEliminarDefinitivo = ref(false)
const eliminandoDefinitivo = ref(false)

const openModalEliminarDefinitivo = () => {
  showModalEliminarDefinitivo.value = true
}

const confirmarEliminarDefinitivo = async () => {
  const cod = form.value.codigo
  if (!cod) return
  eliminandoDefinitivo.value = true
  try {
    const res = await fetch(`/api/productos/${encodeURIComponent(cod)}?permanente=true`, {
      method: 'DELETE'
    })
    const data = await res.json()
    if (res.ok) {
      showAlert(data.mensaje || 'Producto eliminado definitivamente del sistema.')
      showModalEliminarDefinitivo.value = false
      closeModal()
      await fetchProductos()
    } else {
      showAlert(data.error || 'Error al eliminar el producto.', 'error')
    }
  } catch (err) {
    console.error('Error al eliminar definitivamente:', err)
    showAlert('Error de conexión al eliminar producto.', 'error')
  } finally {
    eliminandoDefinitivo.value = false
  }
}

const triggerFileInput = () => {
  if (fileInput.value) {
    fileInput.value.click()
  }
}

const handleFileUpload = async (event) => {
  const file = event.target.files[0]
  if (!file) return

  uploading.value = true
  const formData = new FormData()
  formData.append("file", file)

  try {
    const res = await fetch("/api/productos/upload", {
      method: "POST",
      body: formData // No enviar headers como Content-Type, el navegador lo pone solo
    })
    
    const result = await res.json()
    if (res.ok) {
      showAlert(`Subida exitosa: ${result.mensaje || 'Productos cargados'}`)
      fetchProductos()
    } else {
      showAlert(`Error: ${result.error || 'No se pudo procesar el archivo'}`, 'error')
    }
  } catch (error) {
    console.error("Error subiendo el archivo:", error)
    showAlert('Error de conexión al subir archivo', 'error')
  } finally {
    uploading.value = false
    // Limpiar el input para permitir subir el mismo archivo de nuevo
    if (fileInput.value) {
      fileInput.value.value = ''
    }
  }
}

const triggerStockFileInput = () => {
  if (stockFileInput.value) {
    stockFileInput.value.click()
  }
}

const handleStockFileUpload = async (event) => {
  const file = event.target.files[0]
  if (!file) return

  uploadingStock.value = true
  const formData = new FormData()
  formData.append('file', file)

  try {
    const res = await fetch('/api/productos/cargar-stock', {
      method: 'POST',
      body: formData
    })

    const result = await res.json()
    if (res.ok) {
      showAlert(`${result.mensaje}`)
      fetchProductos()
    } else {
      showAlert(`Error: ${result.error || 'No se pudo procesar el archivo'}`, 'error')
    }
  } catch (error) {
    console.error('Error subiendo stock:', error)
    showAlert('Error de conexión al subir archivo de stock', 'error')
  } finally {
    uploadingStock.value = false
    if (stockFileInput.value) {
      stockFileInput.value.value = ''
    }
  }
}

const printStockSheet = () => {
  window.print()
}

const deactivatingInactivos = ref(false)

const desactivarInactivos = async () => {
  if (!confirm('¿Deseas evaluar el estado de todos los productos? Se desactivarán los productos sin movimientos en más de 30 días y se reactivarán los productos con movimientos recientes (<=30 días).')) {
    return
  }

  deactivatingInactivos.value = true
  try {
    const res = await fetch('/api/productos/desactivar-inactivos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
    const data = await res.json()
    if (res.ok) {
      showAlert(data.mensaje || 'Productos inactivos desactivados correctamente', 'success')
      await fetchProductos()
    } else {
      showAlert(data.error || 'Error al desactivar productos inactivos', 'error')
    }
  } catch (err) {
    console.error('Error al desactivar productos inactivos:', err)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    deactivatingInactivos.value = false
  }
}

const exportToExcel = () => {
  if (filteredAndSortedProductos.value.length === 0) return

  let csvContent = '\uFEFF' // BOM para Excel
  csvContent += 'Código;Producto;Piezas;Fecha de Vencimiento\n'

  filteredAndSortedProductos.value.forEach(p => {
    if (p.vencimientosList && p.vencimientosList.length > 0) {
      p.vencimientosList.forEach(v => {
        // Formatear fecha del vencimiento a DD/MM/YYYY
        const dateParts = v.vencimiento.split('-')
        const formattedDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}` : v.vencimiento
        csvContent += `"${p.codigo}";"${p.nombre}";"${parseInt(v.piezas, 10) || 0}";"${formattedDate}"\n`
      })
    } else {
      // Si el producto no tiene lotes de vencimiento registrados, lo exportamos con piezas = 0 y sin vencimiento
      csvContent += `"${p.codigo}";"${p.nombre}";"${parseInt(p.cantidad_piezas, 10) || 0}";"Sin vencimiento"\n`
    }
  })

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  
  const dateStr = new Date().toISOString().split('T')[0]
  link.setAttribute('download', `Vencimientos_Productos_${dateStr}.csv`)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  
  showAlert('Planilla de vencimientos exportada correctamente')
}

const sucursalNameById = (id) => {
  const found = sucursales.value.find(s => s.id === parseInt(id, 10))
  return found ? found.sucursal : ''
}

const exportTableToExcel = () => {
  if (filteredAndSortedProductos.value.length === 0) return

  let csvContent = '\uFEFF' // BOM para Excel
  
  if (!isSucursal.value) {
    csvContent += 'Código;Nombre;Proveedor;Stock;Unidad;Piezas Est.;Piezas;Última Modificación\n'
  } else {
    csvContent += 'Código;Nombre;Proveedor;Stock;Unidad;Piezas Est.;Piezas\n'
  }

  filteredAndSortedProductos.value.forEach(p => {
    const stockVal = p.stock || 0
    const unidad = p.tipo_calculo_piezas !== 'unidad' ? 'kg' : 'ud'
    const piezasEst = getPiezasEstimadas(p)
    const piezas = p.cantidad_piezas || 0
    const provNombre = p.Proveedor?.nombre || '-'
    
    if (!isSucursal.value) {
      csvContent += `"${p.codigo}";"${p.nombre}";"${provNombre}";"${stockVal}";"${unidad}";"${piezasEst}";"${piezas}";"${formatDateTime(p.updated_at)}"\n`
    } else {
      csvContent += `"${p.codigo}";"${p.nombre}";"${provNombre}";"${stockVal}";"${unidad}";"${piezasEst}";"${piezas}"\n`
    }
  })

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)
  link.setAttribute('href', url)
  
  let filterSuffix = ''
  if (filterProveedor.value) {
    const foundProv = proveedores.value.find(p => p.id === parseInt(filterProveedor.value, 10))
    if (foundProv) {
      filterSuffix = `_${foundProv.nombre.replace(/\s+/g, '_')}`
    }
  }
  
  const dateStr = new Date().toISOString().split('T')[0]
  link.setAttribute('download', `Catalogo_Productos${filterSuffix}_${dateStr}.csv`)
  link.style.visibility = 'hidden'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  
  showAlert('Tabla de productos exportada correctamente')
}

onMounted(() => {
  fetchProductos()
  fetchSucursales()
  fetchProveedores()
})
</script>

<style scoped>
/* Las clases de estilos globales de main.css se encargan del layout básico */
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

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.clickable-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.clickable-row:hover {
  background-color: rgba(37, 99, 235, 0.08) !important;
}

/* ---- MEDIA QUERIES PARA VISTA MÓVIL EN PRODUCTOS ---- */
@media (max-width: 768px) {
  .page-header {
    flex-direction: column !important;
    align-items: flex-start !important;
    gap: 0.75rem !important;
  }

  .page-title {
    font-size: 1.35rem !important;
  }

  .page-description {
    font-size: 0.9rem !important;
  }

  .header-actions {
    width: 100% !important;
    display: grid !important;
    grid-template-columns: repeat(2, 1fr) !important;
    gap: 0.4rem !important;
    margin-top: 0.5rem !important;
  }

  .header-actions .btn {
    width: 100% !important;
    justify-content: center !important;
    font-size: 0.82rem !important;
    padding: 0.45rem 0.4rem !important;
    text-align: center !important;
    white-space: nowrap !important;
  }

  /* Si hay un número impar de botones, el último ocupa ambas columnas */
  .header-actions .btn:last-child:nth-child(odd) {
    grid-column: span 2 !important;
  }

  .responsive-card-header {
    flex-direction: column !important;
    align-items: stretch !important;
    gap: 0.75rem !important;
  }

  .header-filter-bar {
    width: 100% !important;
    display: flex !important;
    flex-direction: column !important;
    gap: 0.5rem !important;
  }

  .header-filter-bar > div {
    width: 100% !important;
    height: 34px !important;
  }

  .header-filter-bar select,
  .header-filter-bar input[type="text"] {
    width: 100% !important;
    font-size: 0.88rem !important;
  }

  .header-filter-bar label {
    font-size: 0.88rem !important;
    margin-top: 0.25rem !important;
  }

  /* EN MÓVIL: MOSTRAR SOLO COLUMNAS 1 (CÓDIGO) Y 2 (NOMBRE) */
  .data-table th:nth-child(n+3),
  .data-table td:nth-child(n+3) {
    display: none !important;
  }

  .data-table th:nth-child(1),
  .data-table td:nth-child(1) {
    width: 30% !important;
    font-size: 0.95rem !important;
  }

  .data-table th:nth-child(2),
  .data-table td:nth-child(2) {
    width: 70% !important;
    font-size: 0.95rem !important;
    font-weight: 700 !important;
  }

  .data-table td {
    padding: 0.75rem 0.6rem !important;
    font-size: 0.95rem !important;
  }
}

.only-print-layout {
  display: none !important;
}

.print-sheet-header {
  text-align: center;
  margin-bottom: 2rem;
  border-bottom: 2px solid #000000;
  padding-bottom: 0.75rem;
}

.print-sheet-header h2 {
  font-size: 1.6rem;
  font-weight: 800;
  margin: 0 0 0.25rem 0;
  color: #000000;
  letter-spacing: 0.05em;
}

.print-sheet-header p {
  font-size: 0.85rem;
  margin: 0;
  color: #555555;
}

.print-sheet-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 1rem;
}

.print-sheet-table th {
  background-color: #f2f2f2 !important;
  color: #000000 !important;
  border: 1px solid #000000 !important;
  padding: 8px 10px !important;
  font-weight: bold;
  font-size: 0.85rem;
  text-transform: uppercase;
  text-shadow: none !important;
}

.print-sheet-table td {
  border: 1px solid #000000 !important;
  padding: 8px 10px !important;
  font-size: 0.85rem;
  background-color: transparent !important;
}

.empty-stock-cell {
  background-color: #ffffff !important;
  min-width: 150px;
}

.search-header-input {
  border: none;
  outline: none;
  font-size: 0.8rem;
  background: transparent;
  width: 150px;
  color: var(--text-primary);
}

.selected-product-badge {
  background-color: var(--accent-success-light);
  border: 1px solid var(--accent-success);
  color: var(--text-primary);
}

.btn-action-mini {
  padding: 1px 7px;
  font-size: 0.72rem;
  height: 21px;
}

.check-15 {
  width: 15px;
  height: 15px;
}

.product-checks-bar {
  border-top: 1px solid var(--bevel-dark);
  padding-top: 0.5rem;
}

.sucursales-list-container {
  flex-grow: 1;
  max-height: 460px;
  overflow-y: auto;
  border: 1px solid var(--bevel-dark);
  background: var(--bg-window);
  padding: 0.5rem;
}

.checkbox-input-accent {
  width: 16px;
  height: 16px;
  cursor: pointer;
  accent-color: #2563eb;
}

.text-uppercase {
  text-transform: uppercase;
}

.dialog-h-max {
  max-height: 90vh;
}

.w-280 {
  width: 280px;
}

.table-container-scrollable {
  max-height: 380px;
  overflow-y: auto;
  border: 1.5px solid var(--bevel-dark);
  background: var(--bg-window);
}

.sticky-thead {
  position: sticky;
  top: 0;
  background: var(--bg-secondary);
  z-index: 1;
}

.w-14 { width: 14%; }
.w-38 { width: 38%; }
.w-10 { width: 10%; }

.border-bottom-bevel {
  border-bottom: 1px solid var(--bevel-dark);
}

.col-codigo {
  width: 120px;
}
.col-piezas {
  width: 100px;
}
.col-stock {
  width: 150px;
}
</style>

<style>
/* ---- ESTILOS GLOBALES DE IMPRESIÓN (SIN SCOPE PARA OVERRIDE DE LAYOUTS PADRE) ---- */
@media print {
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  /* Anular scroll y alturas fijas en toda la jerarquía de layouts globales */
  html, body, #app, 
  .layout-wrapper, 
  .main-content, 
  .page-content,
  .page-container {
    height: auto !important;
    min-height: auto !important;
    overflow: visible !important;
    position: static !important;
    display: block !important;
  }
  
  /* Ocultar barra lateral, cabeceras, botones de acción y diálogos de toda la app */
  .sidebar,
  .sidebar-header,
  .sidebar-nav,
  .sidebar-footer,
  .close-btn,
  .user-profile,
  header,
  .page-header,
  .card,
  .tabs,
  .alert-box,
  .modal-overlay,
  .win-dialog-overlay {
    display: none !important;
    visibility: hidden !important;
  }

  .page-container {
    padding: 0 !important;
    margin: 0 !important;
    border: none !important;
    box-shadow: none !important;
    background: transparent !important;
  }
  
  /* Forzar visibilidad de la planilla de impresión */
  .only-print-layout {
    display: block !important;
    visibility: visible !important;
    width: 100% !important;
    position: static !important; /* Estático para fluir en múltiples páginas naturales */
    color: #000000 !important;
    background: #ffffff !important;
    padding: 10px 0 !important;
    z-index: 9999 !important;
  }

  /* Ocultar contenido interactivo de la página */
  .page-container > div:not(.only-print-layout) {
    display: none !important;
  }
}
</style>
