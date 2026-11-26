<template>
  <div class="page-container animate-fade">
    <!-- Header de la Página -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">Configuración de Permisos y Roles</h2>
        <p class="page-description">Selecciona un rol y administra el acceso a cada vista del sistema mediante la lista de verificación.</p>
      </div>
      <div class="header-actions" style="margin-top: 0.5rem; display: flex; gap: 0.5rem; align-items: center;">
        <button class="btn btn-primary" @click="savePermisos" :disabled="saving">
          <i class="ph ph-spinner spinner" v-if="saving"></i>
          <i class="ph ph-floppy-disk" v-else></i>
          Guardar Configuración
        </button>
      </div>
    </div>

    <!-- Alertas -->
    <div v-if="alert.show" :class="['alert-box mb-4', alert.type]">
      <i class="ph ph-check-circle" v-if="alert.type === 'success'"></i>
      <i class="ph ph-warning-circle" v-else-if="alert.type === 'warning'"></i>
      <i class="ph ph-x-circle" v-else></i>
      <span>{{ alert.message }}</span>
    </div>

    <!-- PANEL PRINCIPAL -->
    <div class="card" style="border: 1.5px solid var(--bevel-dark); background: var(--bg-window); box-shadow: var(--shadow-sm);">
      
      <!-- BARRA DE CONTROL: SELECTOR DE ROL, ACCIONES Y BUSCADOR -->
      <div class="permisos-control-bar">
        
        <!-- SELECTOR DE ROL -->
        <div class="role-selector-wrapper">
          <label for="role-select" class="role-selector-label">
            <i class="ph ph-shield-check" style="font-size: 1.25rem; color: var(--accent-primary);"></i>
            <span>Rol a Configurar:</span>
          </label>
          <div class="select-container">
            <select 
              id="role-select" 
              v-model="activeRole" 
              class="win-input role-select"
            >
              <option v-for="role in rolesList" :key="role.value" :value="role.value">
                {{ role.label }}
              </option>
            </select>
          </div>
        </div>

        <!-- BUSCADOR RÁPIDO DE VISTAS -->
        <div class="search-wrapper">
          <div class="search-box">
            <i class="ph ph-magnifying-glass search-icon"></i>
            <input 
              type="text" 
              v-model="searchQuery" 
              placeholder="Buscar por nombre o ruta..." 
              class="win-input search-input"
            />
            <button 
              v-if="searchQuery" 
              class="clear-search-btn" 
              @click="searchQuery = ''"
              title="Limpiar búsqueda"
            >
              ✕
            </button>
          </div>
        </div>

        <!-- BOTONES DE ACCIÓN MASIVA -->
        <div class="actions-wrapper">
          <button 
            type="button" 
            class="btn btn-sm" 
            @click="enableAllForActiveRole"
            title="Habilitar todas las vistas para este rol"
          >
           Habilitar Todas
          </button>
          <button 
            type="button" 
            class="btn btn-sm" 
            @click="disableAllForActiveRole"
            title="Bloquear todas las vistas para este rol"
          >
          Bloquear Todas
          </button>
        </div>

      </div>

      <!-- BANNER INFORMATIVO PARA ADMIN -->
      <div v-if="activeRole === 'Admin'" class="admin-notice-banner">
        <i class="ph ph-info" style="font-size: 1.15rem; color: #38bdf8; flex-shrink: 0;"></i>
        <span>
          <strong>Nota:</strong> El rol <strong>Administrador</strong> tiene acceso irrestricto a todos los módulos y vistas de la plataforma de forma automática por directiva de seguridad.
        </span>
      </div>

      <!-- RESUMEN DE ESTADO -->
      <div class="stats-summary-bar">
        <div class="summary-left">
          <span class="summary-role-tag">
            Rol: <strong>{{ rolesList.find(r => r.value === activeRole)?.label || activeRole }}</strong>
          </span>
          <span class="summary-count">
            Vistas Habilitadas: <strong style="color: #4ade80;">{{ enabledCount }}</strong> de <strong>{{ vistasList.length }}</strong>
          </span>
        </div>
        <div v-if="searchQuery" class="summary-filter-tag">
          Mostrando {{ filteredVistas.length }} resultados
        </div>
      </div>

      <!-- TABLA DE VISTAS (Check list) -->
      <div class="table-responsive">
        <table class="permisos-table">
          <thead>
            <tr>
              <th style="width: 45%; text-align: left;">Nombre de la Vista</th>
              <th style="width: 35%; text-align: left;">Ruta</th>
              <th style="width: 20%; text-align: center;">
                <div class="th-checklist-header">
                  <input 
                    type="checkbox" 
                    id="master-check"
                    class="checklist-checkbox"
                    :checked="isAllActiveRoleChecked" 
                    :indeterminate.prop="isSomeActiveRoleChecked && !isAllActiveRoleChecked"
                    @change="toggleMasterCheck"
                    title="Alternar selección para todas las vistas visibles"
                  />
                  <label for="master-check" style="cursor: pointer; user-select: none;">Habilitada</label>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr 
              v-for="item in filteredVistas" 
              :key="item.path"
              :class="{ 'row-enabled': getPermissionState(activeRole, item.path) }"
              @click="togglePermission(activeRole, item.path)"
              class="permiso-row"
            >
              <!-- Nombre de la Vista -->
              <td class="col-nombre">
                <div class="vista-nombre-wrapper">
                  <span class="">{{ item.category }}</span>=>
                  <span class="vista-nombre">{{ item.name }} </span>
                </div>
              </td>

              <!-- Ruta -->
              <td class="col-ruta">
                <code class="">/{{ item.path }}</code>
              </td>

              <!-- Habilitada (Check list) -->
              <td class="col-habilitada" @click.stop>
                <label class="checklist-label">
                  <input 
                    type="checkbox" 
                    class="checklist-checkbox"
                    :checked="getPermissionState(activeRole, item.path)" 
                    @change="togglePermission(activeRole, item.path)"
                  />
                  <span 
                    :class="['badge-status-pill', getPermissionState(activeRole, item.path) ? 'status-pill-ok' : 'status-pill-no']"
                  >
                    {{ getPermissionState(activeRole, item.path) ? 'Habilitada' : 'Bloqueada' }}
                  </span>
                </label>
              </td>
            </tr>

            <!-- Estado Vacío -->
            <tr v-if="filteredVistas.length === 0">
              <td colspan="3" class="empty-results-cell">
                <i class="ph ph-magnifying-glass" style="font-size: 1.8rem; color: var(--text-muted); margin-bottom: 0.5rem; display: block;"></i>
                No se encontraron vistas que coincidan con "<strong>{{ searchQuery }}</strong>"
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- FOOTER DE ACCIONES INFERIOR -->
      <div class="card-bottom-bar">
        <span class="last-status-text">
          Recuerda pulsar <strong>"Guardar Configuración"</strong> para persistir y aplicar los cambios.
        </span>
        <button class="btn btn-primary" @click="savePermisos" :disabled="saving">
          <i class="ph ph-spinner spinner" v-if="saving"></i>
          <i class="ph ph-floppy-disk" v-else></i>
          Guardar Configuración
        </button>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

// Rol activo seleccionado en el dropdown
const activeRole = ref('Referente')
const loading = ref(true)
const saving = ref(false)
const searchQuery = ref('')

const alert = ref({
  show: false,
  message: '',
  type: 'success'
})

const showAlert = (message, type = 'success') => {
  alert.value = { show: true, message, type }
  setTimeout(() => {
    alert.value.show = false
  }, 4000)
}

// Lista de roles definidos en la plataforma
const rolesList = [
  { value: 'Referente', label: 'Referentes', icon: 'ph-user-gear' },
  { value: 'Preparador', label: 'Preparadores', icon: 'ph-package' },
  { value: 'Feteador', label: 'Feteadores', icon: 'ph-knife' },
  { value: 'Envasador', label: 'Envasadores', icon: 'ph-mailbox' },
  { value: 'Colaborador', label: 'Colaboradores', icon: 'ph-users-three' },
  { value: 'Usuario', label: 'Usuarios (General)', icon: 'ph-user' },
  { value: 'Sucursal', label: 'Sucursales (Clientes)', icon: 'ph-storefront' },
  { value: 'Admin', label: 'Administradores (Acceso Total)', icon: 'ph-shield-check' }
]

// Catálogo completo de vistas del sistema
const vistasList = [
  // Inventario
  { name: 'Productos', path: 'productos', category: 'Inventario' },
  { name: 'Control de Stock Móvil', path: 'control-stock-mobile', category: 'Inventario' },
  { name: 'Ajuste Directo Block', path: 'ajuste-directo-block', category: 'Inventario' },
  { name: 'Stock Sucursales WMS', path: 'wms-stock-ubicaciones', category: 'Inventario' },
  { name: 'Historial de Stock', path: 'movimientos-stock', category: 'Inventario' },
  { name: 'Vencimientos', path: 'vencimientos', category: 'Inventario' },

  // Ingresos y Salidas
  { name: 'Ingreso Mercadería', path: 'ingresos', category: 'Ingresos y Salidas' },
  { name: 'Próximas Entregas', path: 'proximas-entregas', category: 'Ingresos y Salidas' },
  { name: 'Ingresos Pendientes', path: 'wms-ordenes-ingreso-pendientes', category: 'Ingresos y Salidas' },
  { name: 'Ingresos Finalizados', path: 'ingresos-historial', category: 'Ingresos y Salidas' },
  { name: 'Egresos Finalizados', path: 'egresos-historial', category: 'Ingresos y Salidas' },

  // Producción
  { name: 'Procesos', path: 'procesos', category: 'Producción' },
  { name: 'Conversiones', path: 'conversiones', category: 'Producción' },
  { name: 'Recortes', path: 'recortes', category: 'Producción' },
  { name: 'Decomisos', path: 'decomisos', category: 'Producción' },

  // Pedidos
  { name: 'Hacer Pedido', path: 'crear-pedido-sucursal', category: 'Pedidos' },
  { name: 'Ver Pedidos (Pendientes / Históricos)', path: 'pedidos', category: 'Pedidos' },
  { name: 'Preparar Pedidos', path: 'preparar', category: 'Pedidos' },
  { name: 'Preparar por Producto', path: 'preparar-por-producto', category: 'Pedidos' },
  { name: 'Demanda Pendiente', path: 'demanda-pendiente', category: 'Pedidos' },
  { name: 'Logs de Preparaciones', path: 'logs-armado-pedidos', category: 'Pedidos' },

  // Reportes
  { name: 'Demanda Insatisfecha', path: 'reportes/demanda-insatisfecha', category: 'Reportes' },
  { name: 'Control de Existencias en Sucursales', path: 'control-stock-reporte', category: 'Reportes' },

  // Configuración y Sistema
  { name: 'Sucursales', path: 'sucursales', category: 'Configuración' },
  { name: 'Proveedores', path: 'proveedores', category: 'Configuración' },
  { name: 'Ubicaciones', path: 'ubicaciones', category: 'Configuración' },
  { name: 'Usuarios', path: 'usuarios', category: 'Configuración' },
  { name: 'Permisos de Roles', path: 'permisos', category: 'Configuración' },
  { name: 'Registros y Bitácora', path: 'registros', category: 'Configuración' },
  { name: 'Configuración Block WMS', path: 'block-config', category: 'Configuración' }
]

// Permisos en memoria
const dbPermisos = ref([])

// Cargar permisos desde base de datos
const fetchPermisos = async () => {
  loading.value = true
  try {
    const res = await fetch('/api/permisos')
    if (res.ok) {
      dbPermisos.value = await res.json()
    }
  } catch (error) {
    console.error('Error fetching permissions:', error)
    showAlert('Error al conectar con el servidor', 'error')
  } finally {
    loading.value = false
  }
}

// Obtener estado activo/inactivo para el switch/checkbox
const getPermissionState = (role, path) => {
  if (role.toLowerCase() === 'admin') return true
  const perm = dbPermisos.value.find(
    p => p.rol.toLowerCase() === role.toLowerCase() && p.vista.replace(/^\//, '').toLowerCase() === path.toLowerCase()
  )
  return perm ? !!perm.permitido : false
}

// Toggle local en memoria
const togglePermission = (role, path) => {
  if (role.toLowerCase() === 'admin') return // Admin siempre está habilitado
  const cleanPath = path.replace(/^\//, '').toLowerCase()
  const idx = dbPermisos.value.findIndex(
    p => p.rol.toLowerCase() === role.toLowerCase() && p.vista.replace(/^\//, '').toLowerCase() === cleanPath
  )

  if (idx !== -1) {
    dbPermisos.value[idx].permitido = !dbPermisos.value[idx].permitido
  } else {
    // Si no existía, lo agregamos como activo
    dbPermisos.value.push({
      rol: role,
      vista: path,
      permitido: true
    })
  }
}

// Filtro de búsqueda
const filteredVistas = computed(() => {
  if (!searchQuery.value.trim()) return vistasList
  const q = searchQuery.value.toLowerCase().trim()
  return vistasList.filter(v => 
    v.name.toLowerCase().includes(q) || 
    v.path.toLowerCase().includes(q) ||
    v.category.toLowerCase().includes(q)
  )
})

// Cantidad de vistas habilitadas para el rol activo
const enabledCount = computed(() => {
  if (activeRole.value.toLowerCase() === 'admin') return vistasList.length
  return vistasList.filter(v => getPermissionState(activeRole.value, v.path)).length
})

// Comprobaciones para checkbox maestro
const isAllActiveRoleChecked = computed(() => {
  if (filteredVistas.value.length === 0) return false
  return filteredVistas.value.every(v => getPermissionState(activeRole.value, v.path))
})

const isSomeActiveRoleChecked = computed(() => {
  return filteredVistas.value.some(v => getPermissionState(activeRole.value, v.path))
})

const toggleMasterCheck = () => {
  const targetState = !isAllActiveRoleChecked.value
  filteredVistas.value.forEach(item => {
    const idx = dbPermisos.value.findIndex(
      p => p.rol.toLowerCase() === activeRole.value.toLowerCase() && p.vista.replace(/^\//, '').toLowerCase() === item.path.toLowerCase()
    )
    if (idx !== -1) {
      dbPermisos.value[idx].permitido = targetState
    } else {
      dbPermisos.value.push({
        rol: activeRole.value,
        vista: item.path,
        permitido: targetState
      })
    }
  })
}

// Helpers de acciones masivas
const setAllRolePermissions = (role, state) => {
  vistasList.forEach(item => {
    const idx = dbPermisos.value.findIndex(
      p => p.rol.toLowerCase() === role.toLowerCase() && p.vista.replace(/^\//, '').toLowerCase() === item.path.toLowerCase()
    )
    if (idx !== -1) {
      dbPermisos.value[idx].permitido = state
    } else {
      dbPermisos.value.push({
        rol: role,
        vista: item.path,
        permitido: state
      })
    }
  })
}

const enableAllForActiveRole = () => {
  setAllRolePermissions(activeRole.value, true)
  showAlert(`Se habilitaron todas las vistas para el rol ${activeRole.value}`)
}

const disableAllForActiveRole = () => {
  setAllRolePermissions(activeRole.value, false)
  showAlert(`Se bloquearon todas las vistas para el rol ${activeRole.value}`, 'info')
}

// Guardar al servidor
const savePermisos = async () => {
  saving.value = true
  try {
    // Garantizar que todos los pares (rol, vista) estén explícitamente registrados en dbPermisos
    rolesList.forEach(roleObj => {
      const roleName = roleObj.value
      vistasList.forEach(item => {
        const idx = dbPermisos.value.findIndex(
          p => p.rol.toLowerCase() === roleName.toLowerCase() && p.vista.replace(/^\//, '').toLowerCase() === item.path.toLowerCase()
        )
        if (idx === -1) {
          dbPermisos.value.push({
            rol: roleName,
            vista: item.path,
            permitido: roleName.toLowerCase() === 'admin' ? true : false
          })
        }
      })
    })

    const res = await fetch('/api/permisos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ permisos: dbPermisos.value })
    })

    if (res.ok) {
      showAlert('Configuración de permisos guardada exitosamente')
      // Forzar recarga en el store global para actualizar el menú de inmediato
      await authStore.loadPermissions()
    } else {
      showAlert('Error al guardar la configuración de permisos', 'error')
    }
  } catch (error) {
    console.error('Error saving permissions:', error)
    showAlert('Error de conexión con el servidor', 'error')
  } finally {
    saving.value = false
  }
}

onMounted(fetchPermisos)
</script>

<style scoped>
.permisos-control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.15rem 1.25rem;
  background: var(--bg-secondary);
  border-bottom: 2px solid var(--bevel-dark);
  gap: 1rem;
  flex-wrap: wrap;
}

.role-selector-wrapper {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.role-selector-label {
  font-size: 0.88rem;
  font-weight: 800;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
}

.role-select {
  height: 38px;
  min-width: 220px;
  font-size: 0.92rem;
  font-weight: 700;
  padding: 0 0.85rem;
  border-radius: 4px;
  border: 1.5px solid var(--bevel-dark);
  background: var(--bg-window);
  color: var(--text-primary);
  cursor: pointer;
}
.role-select:focus {
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
}

.search-wrapper {
  flex: 1;
  max-width: 320px;
  min-width: 200px;
}

.search-box {
  display: flex;
  align-items: center;
  background: var(--bg-window);
  border: 1.5px solid var(--bevel-dark);
  border-radius: 4px;
  padding: 0 0.65rem;
  height: 38px;
  position: relative;
}
.search-icon {
  color: var(--text-secondary);
  font-size: 1rem;
  margin-right: 0.4rem;
}
.search-input {
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 0.85rem;
  width: 100%;
  outline: none;
}
.clear-search-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 2px;
  display: flex;
  align-items: center;
}
.clear-search-btn:hover {
  color: var(--text-primary);
}

.actions-wrapper {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.btn-action-enable {
  background: rgba(34, 197, 94, 0.15);
  color: #4ade80;
  border: 1px solid #16a34a;
  font-weight: 800;
  font-size: 0.78rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-action-enable:hover {
  background: rgba(34, 197, 94, 0.28);
}

.btn-action-disable {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid #ef4444;
  font-weight: 800;
  font-size: 0.78rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-action-disable:hover {
  background: rgba(239, 68, 68, 0.28);
}

.admin-notice-banner {
  padding: 0.65rem 1.25rem;
  background: rgba(56, 189, 248, 0.1);
  border-bottom: 1.5px solid rgba(56, 189, 248, 0.3);
  color: #bae6fd;
  font-size: 0.82rem;
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.stats-summary-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.65rem 1.25rem;
  background: var(--bg-window);
  border-bottom: 1.5px solid var(--bevel-dark);
  font-size: 0.82rem;
  color: var(--text-secondary);
  flex-wrap: wrap;
  gap: 0.5rem;
}

.summary-left {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.summary-role-tag {
  color: var(--text-primary);
}

.summary-filter-tag {
  font-size: 0.78rem;
  color: var(--accent-primary);
  font-weight: 700;
}

/* TABLA DE VISTAS */
.table-responsive {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.permisos-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.permisos-table th {
  background: var(--bg-secondary);
  color: var(--text-primary);
  padding: 0.75rem 1.25rem;
  font-weight: 800;
  text-transform: uppercase;
  font-size: 0.75rem;
  letter-spacing: 0.5px;
  border-bottom: 2px solid var(--bevel-dark);
}

.th-checklist-header {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: center;
}

.permisos-table td {
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--bevel-dark);
  vertical-align: middle;
}

.permiso-row {
  cursor: pointer;
  transition: background-color 0.15s ease;
}
.permiso-row:hover {
  background-color: rgba(56, 189, 248, 0.06);
}
.permiso-row.row-enabled {
  background-color: rgba(34, 197, 94, 0.02);
}
.permiso-row.row-enabled:hover {
  background-color: rgba(34, 197, 94, 0.08);
}

.vista-nombre-wrapper {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}
.vista-nombre {
  font-weight: 700;
  color: var(--text-primary);
  font-size: 0.9rem;
}
.vista-categoria-badge {
  font-size: 0.7rem;
  font-weight: 700;
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  border: 1px solid var(--bevel-dark);
  padding: 0.15rem 0.5rem;
  border-radius: 4px;
  text-transform: uppercase;
}

.vista-ruta-badge {
  font-family: monospace;
  font-size: 0.84rem;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.1);
  padding: 0.2rem 0.5rem;
  border-radius: 4px;
  border: 1px solid rgba(56, 189, 248, 0.25);
  font-weight: 700;
}

.col-habilitada {
  text-align: center;
}

.checklist-label {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  cursor: pointer;
  user-select: none;
}

.checklist-checkbox {
  width: 19px;
  height: 19px;
  cursor: pointer;
  accent-color: #0284c7;
  border-radius: 3px;
}

.badge-status-pill {
  font-size: 0.74rem;
  font-weight: 800;
  padding: 0.2rem 0.55rem;
  border-radius: 4px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}
.status-pill-ok {
  background: rgba(34, 197, 94, 0.15);
  color: #4ade80;
  border: 1px solid #16a34a;
}
.status-pill-no {
  background: rgba(239, 68, 68, 0.15);
  color: #f87171;
  border: 1px solid #ef4444;
}

.empty-results-cell {
  text-align: center;
  padding: 2.5rem 1rem;
  color: var(--text-secondary);
  font-size: 0.9rem;
}

/* Card Bottom Bar */
.card-bottom-bar {
  padding: 0.9rem 1.25rem;
  background: var(--bg-secondary);
  border-top: 1.5px solid var(--bevel-dark);
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.last-status-text {
  font-size: 0.8rem;
  color: var(--text-muted);
}
</style>
