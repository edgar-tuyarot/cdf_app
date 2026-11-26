<template>
  <div class="mobile-audit-container">

    <!-- FASE 1: INGRESO DEL NOMBRE DEL RESPONSABLE -->
    <main v-if="fase === 'inicio'" class="mobile-body">
      <section class="card-mobile setup-card">
        <h2 class="setup-title">Control de Stock</h2>
        <p class="setup-desc">
          Ingresa el nombre del responsable para comenzar el control de existencia.
        </p>

        <form @submit.prevent="iniciarRelevamiento" class="setup-form">
          <!-- SI ES USUARIO SUCURSAL (O TIENE SUCURSAL ASIGNADA EN LOCAL): TOMA EL DATO DIRECTO -->
          <div v-if="isSucursalUser || idSucursalSeleccionada" class="branch-static-banner">
            <span class="branch-badge-label">SUCURSAL</span>
            <span class="branch-badge-name">{{ nombreSucursalFija }}</span>
          </div>

          <!-- FALLBACK SÓLO SI EL USUARIO NO TIENE SUCURSAL ASIGNADA (ADMIN) -->
          <div v-else class="form-group-mobile">
            <label for="sucursalSelect" class="form-label-mobile">Sucursal:</label>
            <select 
              id="sucursalSelect" 
              v-model="idSucursalSeleccionada" 
              class="form-control-mobile"
              required
              :disabled="cargandoSucursales"
            >
              <option value="" disabled>-- Selecciona una sucursal --</option>
              <option v-for="suc in listaSucursales" :key="suc.id" :value="suc.id">
                {{ suc.sucursal }} {{ suc.numero ? `(#${suc.numero})` : '' }}
              </option>
            </select>
          </div>

          <!-- NOMBRE DE QUIEN REALIZA EL CONTROL -->
          <div class="form-group-mobile">
            <label for="responsableInput" class="form-label-mobile">
              Nombre de quien realiza el control:
            </label>
            <input 
              id="responsableInput"
              type="text" 
              v-model="nombreResponsable" 
              placeholder="Ingresa tu nombre..."
              class="form-control-mobile" 
              required
              autofocus
              maxlength="100"
            />
          </div>

          <!-- BOTÓN COMENZAR -->
          <button 
            type="submit" 
            class="btn-primary-mobile btn-full"
            :disabled="!idSucursalSeleccionada || !nombreResponsable.trim() || cargandoProductos"
          >
            <span>{{ cargandoProductos ? 'Cargando productos...' : 'Comenzar' }}</span>
          </button>
        </form>
      </section>
    </main>

    <!-- FASE 2: TABLA DE PRODUCTOS (NOMBRE | SI | NO | OTROS) + FINALIZAR -->
    <main v-else class="mobile-body-clean">
      
      <!-- MINI BARRA SUPERIOR CON SUCURSAL -->
      <div class="top-nav-clean">
        <span class="sucursal-title-clean">{{ nombreSucursalFija }}</span>
        <button v-if="!isSucursalUser" class="btn-cambiar-clean" @click="confirmarCambioSucursal">
          Cambiar
        </button>
      </div>

      <!-- TABLA DE CONTROL: NOMBRE | SI | NO | OTROS -->
      <div class="mobile-table-wrap">
        <table class="mobile-stock-table">
          <thead>
            <tr>
              <th class="col-nombre">Nombre</th>
              <th class="col-opt">Si</th>
              <th class="col-opt">No</th>
              <th class="col-otros">Otros</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="prod in productos" :key="prod.codigo">
              <td class="td-nombre">
                <div class="prod-title">{{ prod.nombre }}</div>
                <div v-if="prod.otros" class="prod-otros-preview" @click="abrirModalOtros(prod)">
                  Nota: {{ prod.otros }}
                </div>
              </td>
              <td class="td-opt">
                <button
                  type="button"
                  class="btn-choice btn-si"
                  :class="{ active: prod.si_o_no === 'Si' }"
                  @click="prod.si_o_no = prod.si_o_no === 'Si' ? '' : 'Si'"
                >
                  Si
                </button>
              </td>
              <td class="td-opt">
                <button
                  type="button"
                  class="btn-choice btn-no"
                  :class="{ active: prod.si_o_no === 'No' }"
                  @click="prod.si_o_no = prod.si_o_no === 'No' ? '' : 'No'"
                >
                  No
                </button>
              </td>
              <td class="td-otros">
                <button
                  type="button"
                  class="btn-otros"
                  :class="{ 'has-note': Boolean(prod.otros) }"
                  @click="abrirModalOtros(prod)"
                >
                  {{ prod.otros ? 'Editar' : 'Otros' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- BARRA INFERIOR CON EL BOTÓN FINALIZAR -->
      <div class="sticky-bottom-bar">
        <button 
          class="btn-finalizar-mobile" 
          @click="finalizarControl"
          :disabled="guardando"
        >
          <span>{{ guardando ? 'Guardando...' : 'Finalizar' }}</span>
        </button>
      </div>

    </main>

    <!-- MODAL PARA DESCRIPCIÓN DEL MOTIVO ("OTROS") -->
    <div v-if="modalOtrosAbierto" class="modal-backdrop-mobile" @click.self="cerrarModalOtros">
      <div class="modal-box-mobile">
        <div class="modal-header-mobile">
          <h3 class="modal-title-mobile">Motivo / Observación</h3>
          <button type="button" class="modal-close-btn" @click="cerrarModalOtros">✕</button>
        </div>
        <div class="modal-body-mobile">
          <p class="modal-prod-name">{{ productoModalActual?.nombre }}</p>
          <label class="modal-label">Descripción del motivo:</label>
          <textarea
            v-model="textoOtrosTemporal"
            class="modal-textarea"
            rows="4"
            placeholder="Escribe el motivo u observación en texto plano..."
            autofocus
          ></textarea>
        </div>
        <div class="modal-footer-mobile">
          <button type="button" class="btn-modal-cancel" @click="cerrarModalOtros">
            Cancelar
          </button>
          <button type="button" class="btn-modal-save" @click="guardarMotivoOtros">
            Guardar
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useAuthStore } from '../stores/auth';

const authStore = useAuthStore();

// Estados
const fase = ref('inicio'); // 'inicio' | 'relevamiento'
const listaSucursales = ref([]);
const cargandoSucursales = ref(false);
const idSucursalSeleccionada = ref('');
const nombreResponsable = ref('');
const sucursalActual = ref(null);
const productos = ref([]);
const cargandoProductos = ref(false);
const guardando = ref(false);

// Estado Modal Otros
const modalOtrosAbierto = ref(false);
const productoModalActual = ref(null);
const textoOtrosTemporal = ref('');

// Determinar si el usuario logueado es de tipo sucursal o tiene sucursal asignada en local
const isSucursalUser = computed(() => {
  if (authStore.user?.rol?.toLowerCase() === 'sucursal') return true;
  if (authStore.user?.id_sucursal) return true;
  try {
    const raw = localStorage.getItem('user');
    if (raw) {
      const u = JSON.parse(raw);
      if (u.rol?.toLowerCase() === 'sucursal' || u.id_sucursal) return true;
    }
  } catch (e) {}
  return false;
});

// Obtener ID de sucursal almacenado en sesión local
const obtenerIdSucursalAlmacenado = () => {
  if (authStore.user?.id_sucursal) return parseInt(authStore.user.id_sucursal, 10);
  try {
    const raw = localStorage.getItem('user');
    if (raw) {
      const u = JSON.parse(raw);
      if (u.id_sucursal) return parseInt(u.id_sucursal, 10);
    }
  } catch (e) {}
  return null;
};

// Nombre de la sucursal para mostrar
const nombreSucursalFija = computed(() => {
  if (sucursalActual.value?.sucursal) return sucursalActual.value.sucursal;
  if (idSucursalSeleccionada.value) {
    const s = listaSucursales.value.find(item => item.id === Number(idSucursalSeleccionada.value));
    if (s) return s.sucursal;
  }
  return authStore.user?.usuario || authStore.user?.nombre_completo || 'Sucursal';
});

onMounted(async () => {
  await cargarSucursales();

  const sucId = obtenerIdSucursalAlmacenado();
  if (sucId) {
    idSucursalSeleccionada.value = sucId;
    const matching = listaSucursales.value.find(s => s.id === sucId);
    if (matching) {
      sucursalActual.value = matching;
    }
  }

  nombreResponsable.value = '';
});

const cargarSucursales = async () => {
  cargandoSucursales.value = true;
  try {
    const res = await fetch('/api/sucursales');
    if (res.ok) {
      listaSucursales.value = await res.json();
    }
  } catch (error) {
    console.error('Error al cargar sucursales:', error);
  } finally {
    cargandoSucursales.value = false;
  }
};

const iniciarRelevamiento = async () => {
  if (!idSucursalSeleccionada.value) return;
  cargandoProductos.value = true;
  try {
    const res = await fetch(`/api/relevamiento-stock/productos/${idSucursalSeleccionada.value}`);
    if (!res.ok) throw new Error('Error al cargar productos de la sucursal');
    
    const data = await res.json();
    sucursalActual.value = data.sucursal;

    // Filtrar productos cuyas primeras 4 letras sean "yogu"
    const listaFiltrada = (data.productos || []).filter(
      p => !String(p.nombre || '').trim().toLowerCase().startsWith('yogu')
    );

    if (listaFiltrada.length === 0) {
      alert('La sucursal no posee productos habilitados.');
      cargandoProductos.value = false;
      return;
    }

    productos.value = listaFiltrada.map(p => ({
      codigo: p.codigo,
      nombre: p.nombre,
      si_o_no: '',
      otros: ''
    }));

    fase.value = 'relevamiento';
  } catch (error) {
    console.error('Error al iniciar relevamiento:', error);
    alert('Ocurrió un error al cargar los productos.');
  } finally {
    cargandoProductos.value = false;
  }
};

const abrirModalOtros = (prod) => {
  productoModalActual.value = prod;
  textoOtrosTemporal.value = prod.otros || '';
  modalOtrosAbierto.value = true;
};

const cerrarModalOtros = () => {
  modalOtrosAbierto.value = false;
  productoModalActual.value = null;
  textoOtrosTemporal.value = '';
};

const guardarMotivoOtros = () => {
  if (productoModalActual.value) {
    productoModalActual.value.otros = textoOtrosTemporal.value.trim();
  }
  cerrarModalOtros();
};

const confirmarCambioSucursal = () => {
  if (confirm('¿Deseas salir del control de esta sucursal?')) {
    fase.value = 'inicio';
    productos.value = [];
  }
};

const finalizarControl = async () => {
  if (!confirm('¿Deseas finalizar y guardar el control de stock?')) return;
  
  guardando.value = true;
  try {
    const payload = {
      id_sucursal: idSucursalSeleccionada.value,
      responsable: nombreResponsable.value.trim(),
      items: productos.value.map(p => ({
        codigo_producto: p.codigo,
        producto: p.nombre,
        si_o_no: p.si_o_no,
        tiene_stock: p.si_o_no === 'Si' ? true : p.si_o_no === 'No' ? false : null,
        otros: p.otros || ''
      }))
    };

    const res = await fetch('/api/relevamiento-stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Error al guardar el control');
    }

    alert('¡Control de Stock finalizado y guardado con éxito!');
    fase.value = 'inicio';
    productos.value = [];
    nombreResponsable.value = '';
  } catch (error) {
    console.error('Error al guardar control:', error);
    alert(error.message || 'Error al guardar el control de stock.');
  } finally {
    guardando.value = false;
  }
};
</script>

<style scoped>
.mobile-audit-container {
  max-width: 680px;
  margin: 0 auto;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-primary, #0b0f17);
  color: var(--text-primary, #f8fafc);
}

.mobile-body {
  padding: 20px 14px;
  flex: 1;
}

.mobile-body-clean {
  padding: 6px 4px 80px 4px;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
}

/* MINI HEADER */
.top-nav-clean {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 4px 8px 4px;
}

.sucursal-title-clean {
  font-size: 14px;
  font-weight: 700;
  color: var(--text-primary);
}

.btn-cambiar-clean {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

/* TARJETA CONFIGURACIÓN INICIAL */
.setup-card {
  background: var(--bg-secondary, #131c2e);
  border: 1px solid var(--border-color, #222f44);
  padding: 22px 18px;
  text-align: center;
  margin-top: 8px;
}

.setup-title {
  font-size: 20px;
  font-weight: 700;
  margin: 0 0 6px 0;
  color: var(--text-primary);
}

.setup-desc {
  font-size: 13px;
  color: var(--text-muted, #94a3b8);
  margin: 0 0 18px 0;
}

.setup-form {
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* BANNER FIJO DE SUCURSAL */
.branch-static-banner {
  background: var(--bg-primary);
  border: 1px solid var(--border-color);
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.branch-badge-label {
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
}

.branch-badge-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary);
}

.form-group-mobile {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.form-label-mobile {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.form-control-mobile {
  background: var(--bg-primary, #0b0f17);
  border: 1px solid var(--border-color, #222f44);
  color: #fff;
  padding: 10px 12px;
  font-size: 14px;
  width: 100%;
  box-sizing: border-box;
  min-height: 42px;
}

.form-control-mobile:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.btn-primary-mobile {
  background: var(--accent-primary, #0284c7);
  color: #fff;
  border: none;
  padding: 12px 18px;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  min-height: 44px;
  margin-top: 4px;
}

.btn-primary-mobile:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-full {
  width: 100%;
}

/* TABLA DE PRODUCTOS: NOMBRE | SI | NO | OTROS (SIN SCROLL HORIZONTAL) */
.mobile-table-wrap {
  border: 1px solid var(--border-color);
  background: var(--bg-secondary);
  width: 100%;
  overflow-x: hidden;
}

.mobile-stock-table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}

.mobile-stock-table th {
  background: var(--table-header-bg);
  color: var(--table-header-color);
  font-size: 11px !important;
  font-weight: 700 !important;
  text-transform: uppercase;
  padding: 6px 2px !important;
  border-bottom: 1px solid var(--border-color) !important;
  text-align: center !important;
}

.mobile-stock-table th.col-nombre {
  text-align: left !important;
  padding-left: 6px !important;
  width: auto;
}

.col-opt {
  width: 38px !important;
}

.col-otros {
  width: 50px !important;
}

.mobile-stock-table td {
  padding: 5px 2px !important;
  border-bottom: 1px solid var(--border-color) !important;
  vertical-align: middle;
}

.td-nombre {
  padding-left: 6px !important;
  padding-right: 4px !important;
  white-space: normal !important;
  word-break: break-word;
}

.prod-title {
  font-size: 12px !important;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.2;
  white-space: normal !important;
}

.prod-otros-preview {
  font-size: 10px !important;
  color: var(--text-muted);
  margin-top: 2px;
  font-style: italic;
  white-space: normal !important;
  word-break: break-word;
}

.td-opt,
.td-otros {
  text-align: center !important;
  white-space: nowrap !important;
}

.btn-choice {
  width: 32px !important;
  height: 28px !important;
  border: 1px solid var(--border-color);
  background: var(--bg-primary);
  color: var(--text-muted);
  font-size: 11px !important;
  font-weight: 700 !important;
  cursor: pointer;
  padding: 0 !important;
  margin: 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-choice.btn-si.active {
  background: rgba(34, 197, 94, 0.18);
  border-color: var(--success, #22c55e);
  color: var(--success, #22c55e);
}

.btn-choice.btn-no.active {
  background: rgba(239, 68, 68, 0.18);
  border-color: var(--danger, #ef4444);
  color: var(--danger, #ef4444);
}

.btn-otros {
  width: 44px !important;
  height: 28px !important;
  padding: 0 2px !important;
  border: 1px solid var(--border-color);
  background: var(--bg-primary);
  color: var(--text-secondary);
  font-size: 10px !important;
  font-weight: 600 !important;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-otros.has-note {
  border-color: var(--accent-primary);
  color: var(--accent-primary);
}

/* BARRA INFERIOR STICKY CON BOTÓN FINALIZAR */
.sticky-bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--bg-secondary);
  border-top: 1px solid var(--border-color);
  padding: 8px 10px;
  max-width: 680px;
  margin: 0 auto;
  z-index: 40;
}

.btn-finalizar-mobile {
  width: 100%;
  background: var(--accent-primary, #0284c7);
  color: #fff;
  border: none;
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  min-height: 40px;
}

.btn-finalizar-mobile:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* MODAL OTROS */
.modal-backdrop-mobile {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 100;
}

.modal-box-mobile {
  width: 100%;
  max-width: 420px;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
}

.modal-header-mobile {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-color);
  background: var(--table-header-bg);
}

.modal-title-mobile {
  font-size: 14px;
  font-weight: 700;
  margin: 0;
  color: var(--text-primary);
}

.modal-close-btn {
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
}

.modal-body-mobile {
  padding: 14px;
}

.modal-prod-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0 0 10px 0;
}

.modal-label {
  display: block;
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 6px;
}

.modal-textarea {
  width: 100%;
  box-sizing: border-box;
  background: var(--bg-primary);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
  padding: 8px 10px;
  font-size: 13px;
  font-family: inherit;
  resize: vertical;
}

.modal-textarea:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.modal-footer-mobile {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--border-color);
}

.btn-modal-cancel {
  background: var(--bg-primary);
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn-modal-save {
  background: var(--accent-primary);
  border: 1px solid var(--accent-primary);
  color: #fff;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
</style>

