<template>
  <div class="page-container animate-fade">
    <!-- Header Principal -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">
          <i class="ph ph-calendar-plus" style="color: var(--accent-primary); margin-right: 0.35rem;"></i>
          Carga de Próximas Entregas
        </h2>
        <p class="page-description">
          Planificación de ingresos por proveedor. Define las fechas de entrega en las cabeceras e ingresa las cantidades por producto.
        </p>
      </div>
      <div style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap;">
        <router-link to="/proximas-entregas" class="btn btn-secondary">
          ← Volver a Próximas Entregas
        </router-link>
      </div>
    </div>

    <!-- Barra de Alertas -->
    <div v-if="alert.show" :class="['alert-box mb-3', alert.type]">
      <i :class="alert.type === 'danger' || alert.type === 'warning' ? 'ph ph-warning-circle' : 'ph ph-check-circle'" style="margin-right: 0.4rem;"></i>
      {{ alert.message }}
    </div>

    <!-- Selección de Proveedor -->
    <div class="card mb-3">
      <div class="card-body provider-banner">
        <div class="form-group mb-0 provider-group">
          <label class="form-label required-label">Proveedor</label>
          <select v-model="formCreate.id_proveedor" class="form-control provider-select" required>
            <option value="" disabled>-- Selecciona un Proveedor --</option>
            <option v-for="prov in proveedores" :key="prov.id" :value="prov.id">
              {{ prov.nombre }}
            </option>
          </select>
        </div>
        <div class="provider-hint">
          Asigna hasta 4 fechas en los encabezados de la tabla y las cantidades correspondientes para cada producto.
        </div>
      </div>
    </div>

    <!-- Tabla Matriz de 5 Columnas -->
    <div class="card mb-3">
      <div class="card-header matrix-header">
        <div class="matrix-title-wrap">
          <span class="card-title">Matriz de Productos y Fechas</span>
          <span class="matrix-count-badge">{{ formCreate.filas.length }} filas</span>
        </div>
        <div class="matrix-actions-wrap">
          <button type="button" class="btn btn-secondary btn-sm" @click="agregarFila">
            + Agregar Fila
          </button>
          <button type="button" class="btn btn-secondary btn-sm" @click="agregarVariasFilas(5)">
            + 5 Filas
          </button>
          <button type="button" class="btn btn-secondary btn-sm" @click="limpiarFilasVacias" title="Eliminar filas que no tengan código ni cantidad">
            Limpiar Vacías
          </button>
        </div>
      </div>

      <div class="table-container matrix-table-container">
        <table class="access-table matrix-table">
          <thead>
            <tr>
              <!-- Columna 1: Código -->
              <th class="th-codigo-col">
                <div class="th-main-title">Código</div>
                <div class="th-sub-title">Buscador Combobox</div>
              </th>

              <!-- Columnas 2 a 5: Fechas de Entrega -->
              <th v-for="(fecha, idx) in formCreate.fechas" :key="idx" class="th-date-col">
                <div class="th-date-box">
                  <div class="th-date-top">
                    <span class="th-date-name">Fecha Entrega {{ idx + 1 }}</span>
                    <span v-if="fecha" class="th-date-pill">{{ formatHeaderDateBadge(fecha) }}</span>
                  </div>
                  <input 
                    type="date" 
                    v-model="formCreate.fechas[idx]" 
                    class="form-control header-date-input" 
                    :title="`Seleccionar Fecha de Entrega ${idx + 1}`"
                  />
                </div>
              </th>

              <!-- Columna Acciones -->
              <th class="th-action-col text-center"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(fila, fIdx) in formCreate.filas" :key="fIdx" class="matrix-row">
              <!-- Buscador de Producto -->
              <td class="td-codigo-cell">
                <CustomCombobox 
                  v-model="fila.codigo" 
                  :items="productos" 
                  value-key="codigo" 
                  label-key="nombre" 
                  placeholder="Buscar por código o nombre..." 
                  input-class="form-control font-mono matrix-combobox-input" 
                  :input-style="{ width: '100%', fontSize: '0.85rem', height: '34px' }" 
                  @select="(prod) => onSelectFilaProducto(fila, prod)"
                />
                <div v-if="getProductoNombre(fila)" class="matrix-product-desc" :title="getProductoNombre(fila)">
                  {{ getProductoNombre(fila) }}
                </div>
              </td>

              <!-- Cantidades por fecha -->
              <td class="td-cant-cell">
                <input 
                  type="number" 
                  min="0" 
                  step="any" 
                  v-model.number="fila.cant1" 
                  class="form-control text-right font-bold matrix-cant-input" 
                  :placeholder="formCreate.fechas[0] ? '0' : '-'" 
                />
              </td>
              <td class="td-cant-cell">
                <input 
                  type="number" 
                  min="0" 
                  step="any" 
                  v-model.number="fila.cant2" 
                  class="form-control text-right font-bold matrix-cant-input" 
                  :placeholder="formCreate.fechas[1] ? '0' : '-'" 
                />
              </td>
              <td class="td-cant-cell">
                <input 
                  type="number" 
                  min="0" 
                  step="any" 
                  v-model.number="fila.cant3" 
                  class="form-control text-right font-bold matrix-cant-input" 
                  :placeholder="formCreate.fechas[2] ? '0' : '-'" 
                />
              </td>
              <td class="td-cant-cell">
                <input 
                  type="number" 
                  min="0" 
                  step="any" 
                  v-model.number="fila.cant4" 
                  class="form-control text-right font-bold matrix-cant-input" 
                  :placeholder="formCreate.fechas[3] ? '0' : '-'" 
                />
              </td>

              <!-- Eliminar fila -->
              <td class="td-action-cell text-center">
                <button 
                  type="button" 
                  @click="eliminarFila(fIdx)" 
                  class="btn-row-del" 
                  title="Quitar fila"
                >
                  ✕
                </button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="matrix-footer-row">
              <td class="td-codigo-cell font-bold">
                Totales ({{ totalProductos }} prods)
              </td>
              <td class="text-right font-bold" style="color: var(--accent-info);">
                {{ totalCajasCol(0) > 0 ? totalCajasCol(0) : '-' }}
              </td>
              <td class="text-right font-bold" style="color: var(--accent-info);">
                {{ totalCajasCol(1) > 0 ? totalCajasCol(1) : '-' }}
              </td>
              <td class="text-right font-bold" style="color: var(--accent-info);">
                {{ totalCajasCol(2) > 0 ? totalCajasCol(2) : '-' }}
              </td>
              <td class="text-right font-bold" style="color: var(--accent-info);">
                {{ totalCajasCol(3) > 0 ? totalCajasCol(3) : '-' }}
              </td>
              <td class="text-center font-bold" style="color: var(--accent-primary);">
                {{ totalCajasGeneral }}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- Observaciones generales -->
    <div class="card mb-3">
      <div class="card-body">
        <div class="form-group mb-0">
          <label class="form-label">Observaciones de la Entrega (Opcional)</label>
          <input 
            type="text" 
            v-model="formCreate.observaciones" 
            class="form-control" 
            placeholder="Notas generales, aviso, número de remito o chofer..."
          />
        </div>
      </div>
    </div>

    <!-- Barra de Acciones Inferior -->
    <div class="actions-footer-bar">
      <div class="footer-summary-badge">
        Total Cajas a Guardar: <strong>{{ totalCajasGeneral }}</strong>
      </div>
      <div style="display: flex; gap: 0.75rem; align-items: center;">
        <router-link to="/proximas-entregas" class="btn btn-secondary">
          Cancelar
        </router-link>
        <button 
          type="button" 
          class="btn btn-primary" 
          :disabled="saving" 
          @click="guardarEntregas"
        >
          <span v-if="saving"><i class="ph ph-spinner animate-spin"></i> Guardando...</span>
          <span v-else>Guardar Próximas Entregas ({{ totalCajasGeneral }} cjs)</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CustomCombobox from '../components/common/CustomCombobox.vue'

const route = useRoute()
const router = useRouter()

const proveedores = ref([])
const productos = ref([])
const saving = ref(false)

const alert = ref({ show: false, message: '', type: 'success' })
const showAlert = (message, type = 'success') => {
  alert.value = { show: true, message, type }
  setTimeout(() => { alert.value.show = false }, 4500)
}

const getTodayStr = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const crearFilaVacia = () => ({
  codigo: '',
  producto: null,
  cant1: '',
  cant2: '',
  cant3: '',
  cant4: ''
})

const formCreate = ref({
  id_proveedor: '',
  fechas: ['', '', '', ''],
  observaciones: '',
  filas: [
    crearFilaVacia(),
    crearFilaVacia(),
    crearFilaVacia(),
    crearFilaVacia(),
    crearFilaVacia()
  ]
})

const formatHeaderDateBadge = (dateStr) => {
  if (!dateStr) return ''
  const partes = String(dateStr).split('-')
  if (partes.length < 3) return dateStr
  const [, m, d] = partes
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  const mesIndex = parseInt(m, 10) - 1
  return `${parseInt(d, 10)}-${meses[mesIndex] || m}`
}

const agregarFila = () => {
  formCreate.value.filas.push(crearFilaVacia())
}

const agregarVariasFilas = (cant = 5) => {
  for (let i = 0; i < cant; i++) {
    formCreate.value.filas.push(crearFilaVacia())
  }
}

const eliminarFila = (index) => {
  formCreate.value.filas.splice(index, 1)
  if (formCreate.value.filas.length === 0) {
    agregarFila()
  }
}

const limpiarFilasVacias = () => {
  formCreate.value.filas = formCreate.value.filas.filter(f => {
    return f.codigo || f.cant1 || f.cant2 || f.cant3 || f.cant4
  })
  if (formCreate.value.filas.length === 0) {
    agregarFila()
  }
}

const onSelectFilaProducto = (fila, prod) => {
  if (prod) {
    fila.codigo = prod.codigo
    fila.producto = prod
  }
}

const getProductoNombre = (fila) => {
  if (fila.producto?.nombre) return fila.producto.nombre
  if (!fila.codigo) return ''
  const p = productos.value.find(prod => String(prod.codigo).toLowerCase() === String(fila.codigo).toLowerCase())
  return p ? p.nombre : ''
}

const totalCajasCol = (colIndex) => {
  const prop = `cant${colIndex + 1}`
  return formCreate.value.filas.reduce((acc, f) => {
    const val = parseFloat(f[prop]) || 0
    return acc + (val > 0 ? val : 0)
  }, 0)
}

const totalCajasGeneral = computed(() => {
  return totalCajasCol(0) + totalCajasCol(1) + totalCajasCol(2) + totalCajasCol(3)
})

const totalProductos = computed(() => {
  return formCreate.value.filas.filter(f => Boolean(f.codigo?.trim())).length
})

const loadMaestros = async () => {
  try {
    const [resProv, resProd] = await Promise.all([
      fetch('/api/proveedores'),
      fetch('/api/productos')
    ])
    if (resProv.ok) {
      const dataProv = await resProv.json()
      proveedores.value = dataProv.sort((a, b) => a.nombre.localeCompare(b.nombre))
    }
    if (resProd.ok) {
      const dataProd = await resProd.json()
      productos.value = dataProd
    }
  } catch (err) {
    console.error('Error al cargar datos maestros:', err)
  }
}

const guardarEntregas = async () => {
  if (!formCreate.value.id_proveedor) {
    showAlert('Debes seleccionar un proveedor', 'warning')
    return
  }

  const fechasDefinidas = formCreate.value.fechas.map(f => f ? String(f).trim() : '')
  if (fechasDefinidas.every(f => !f)) {
    showAlert('Debes definir al menos una fecha de entrega en las cabeceras', 'warning')
    return
  }

  for (let i = 0; i < 4; i++) {
    const prop = `cant${i + 1}`
    const tieneCantSinFecha = formCreate.value.filas.some(f => {
      const cant = parseFloat(f[prop]) || 0
      return cant > 0 && !fechasDefinidas[i]
    })
    if (tieneCantSinFecha) {
      showAlert(`Hay productos con cantidades en la columna Fecha Entrega ${i + 1}, pero no definiste la fecha en su cabecera`, 'warning')
      return
    }
  }

  const registrosParaGuardar = []
  for (const fila of formCreate.value.filas) {
    const codigo = fila.codigo ? String(fila.codigo).trim() : ''
    if (!codigo) continue

    const cants = [
      parseFloat(fila.cant1) || 0,
      parseFloat(fila.cant2) || 0,
      parseFloat(fila.cant3) || 0,
      parseFloat(fila.cant4) || 0
    ]

    for (let i = 0; i < 4; i++) {
      const fecha = fechasDefinidas[i]
      const cant = cants[i]
      if (fecha && cant > 0) {
        registrosParaGuardar.push({
          id_proveedor: formCreate.value.id_proveedor,
          fecha: fecha,
          codigo_producto: codigo,
          cajas: cant,
          observaciones: formCreate.value.observaciones ? String(formCreate.value.observaciones).trim() : null,
          estado: 'Pendiente'
        })
      }
    }
  }

  if (registrosParaGuardar.length === 0) {
    showAlert('Debes cargar al menos un producto con cantidad mayor a 0 en una fecha válida', 'warning')
    return
  }

  saving.value = true
  try {
    const res = await fetch('/api/proximos-ingresos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registrosParaGuardar)
    })

    if (!res.ok) {
      const errData = await res.json()
      throw new Error(errData.error || 'Error al guardar entregas')
    }

    showAlert(`¡Se registraron ${registrosParaGuardar.length} entregas con éxito! Redirigiendo...`, 'success')
    setTimeout(() => {
      router.push('/proximas-entregas')
    }, 1200)
  } catch (err) {
    showAlert(err.message || 'Error al registrar los próximos ingresos', 'danger')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await loadMaestros()

  const qFecha = route.query.fecha
  const qProv = route.query.id_proveedor

  if (qFecha) {
    formCreate.value.fechas[0] = String(qFecha)
  } else {
    formCreate.value.fechas[0] = getTodayStr()
  }

  if (qProv) {
    formCreate.value.id_proveedor = Number(qProv)
  }
})
</script>

<style scoped>
.provider-banner {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1.5rem;
  padding: 1rem 1.25rem;
  background: var(--bg-secondary);
  flex-wrap: wrap;
}

.provider-group {
  flex: 1;
  max-width: 480px;
}

.provider-select {
  font-weight: 700;
  font-size: 0.95rem;
  background: var(--bg-window);
}

.provider-hint {
  font-size: 0.82rem;
  color: var(--text-muted);
  max-width: 420px;
  line-height: 1.4;
}

.matrix-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
}

.matrix-title-wrap {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.matrix-count-badge {
  font-size: 0.75rem;
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  padding: 0.15rem 0.5rem;
  border: 1px solid var(--bevel-dark);
}

.matrix-actions-wrap {
  display: flex;
  gap: 0.45rem;
  align-items: center;
  flex-wrap: wrap;
}

.matrix-table-container {
  overflow-x: auto;
  border-top: 1px solid var(--bevel-dark);
}

.matrix-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 780px;
}

.th-codigo-col {
  width: 38%;
  min-width: 270px;
  text-align: left;
}

.th-main-title {
  font-size: 0.85rem;
  font-weight: 800;
  color: var(--text-primary);
}

.th-sub-title {
  font-size: 0.7rem;
  color: var(--text-muted);
  font-weight: 500;
}

.th-date-col {
  width: 14%;
  min-width: 120px;
}

.th-date-box {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.th-date-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.3rem;
}

.th-date-name {
  font-size: 0.75rem;
  font-weight: 800;
  color: var(--text-secondary);
  text-transform: uppercase;
}

.th-date-pill {
  font-size: 0.7rem;
  font-weight: 800;
  font-family: monospace;
  background: var(--accent-primary-light);
  color: var(--accent-info);
  border: 1px solid var(--accent-info);
  padding: 0.05rem 0.35rem;
}

.header-date-input {
  height: 30px;
  padding: 0.2rem 0.4rem;
  font-size: 0.82rem;
  background: var(--bg-window);
  border: 1px solid var(--bevel-dark);
  color: var(--text-primary);
}

.th-action-col {
  width: 45px;
  min-width: 45px;
}

.matrix-row:hover {
  background: var(--table-hover-bg);
}

.td-codigo-cell {
  vertical-align: top;
  padding: 0.5rem 0.6rem;
}

.matrix-product-desc {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent-info);
  margin-top: 0.3rem;
  line-height: 1.25;
  white-space: normal;
  word-break: break-word;
}

.td-cant-cell {
  vertical-align: top;
  padding: 0.5rem 0.6rem;
}

.matrix-cant-input {
  height: 34px;
  font-size: 0.95rem;
  font-family: monospace;
}

.td-action-cell {
  vertical-align: middle;
  padding: 0.5rem;
}

.btn-row-del {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 1rem;
  font-weight: bold;
  padding: 0.25rem 0.5rem;
  transition: color 0.15s ease;
}

.btn-row-del:hover {
  color: var(--accent-danger);
}

.matrix-footer-row td {
  background: var(--table-header-bg);
  padding: 0.65rem 0.6rem;
  border-top: 2px solid var(--accent-primary);
  font-size: 0.9rem;
}

.actions-footer-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  padding: 1rem 1.25rem;
  background: var(--bg-secondary);
  border: 1.5px solid var(--bevel-dark);
  margin-top: 1rem;
}

.footer-summary-badge {
  font-size: 0.9rem;
  color: var(--text-secondary);
}

.footer-summary-badge strong {
  color: var(--text-primary);
  font-size: 1.05rem;
}

.required-label::after {
  content: ' *';
  color: var(--accent-danger);
}
</style>
