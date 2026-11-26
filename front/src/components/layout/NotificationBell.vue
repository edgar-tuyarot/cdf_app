<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useAuthStore } from '../../stores/auth'

const authStore = useAuthStore()
const isOpen = ref(false)
const notificaciones = ref([])
const unreadCount = ref(0)
const loading = ref(false)
const bellContainer = ref(null)

let pollTimer = null

const fetchNotificaciones = async () => {
  try {
    loading.value = true
    const rol = authStore.user?.rol ? encodeURIComponent(authStore.user.rol) : ''
    const res = await fetch(`/api/notificaciones?limit=40&rol=${rol}`)
    if (res.ok) {
      const data = await res.json()
      if (data && data.success) {
        notificaciones.value = data.notificaciones || []
        unreadCount.value = data.unreadCount || 0
      }
    }
  } catch (err) {
    console.error('Error al cargar notificaciones:', err)
  } finally {
    loading.value = false
  }
}

const toggleDropdown = () => {
  isOpen.value = !isOpen.value
  if (isOpen.value) {
    fetchNotificaciones()
  }
}

const marcarLeida = async (id, event) => {
  if (event) event.stopPropagation()
  try {
    const res = await fetch(`/api/notificaciones/${id}/leida`, {
      method: 'PUT'
    })
    if (res.ok) {
      const idx = notificaciones.value.findIndex(n => n.id === id)
      if (idx !== -1 && !notificaciones.value[idx].leida) {
        notificaciones.value[idx].leida = true
        unreadCount.value = Math.max(0, unreadCount.value - 1)
      }
    }
  } catch (err) {
    console.error('Error al marcar leída:', err)
  }
}

const marcarTodasLeidas = async () => {
  try {
    const res = await fetch('/api/notificaciones/marcar-todas', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rol: authStore.user?.rol || '' })
    })
    if (res.ok) {
      notificaciones.value.forEach(n => { n.leida = true })
      unreadCount.value = 0
    }
  } catch (err) {
    console.error('Error al marcar todas leídas:', err)
  }
}

const eliminarNotificacion = async (id, event) => {
  if (event) event.stopPropagation()
  try {
    const res = await fetch(`/api/notificaciones/${id}`, {
      method: 'DELETE'
    })
    if (res.ok) {
      const idx = notificaciones.value.findIndex(n => n.id === id)
      if (idx !== -1) {
        if (!notificaciones.value[idx].leida) {
          unreadCount.value = Math.max(0, unreadCount.value - 1)
        }
        notificaciones.value.splice(idx, 1)
      }
    }
  } catch (err) {
    console.error('Error al eliminar notificación:', err)
  }
}

const handleClickOutside = (event) => {
  if (bellContainer.value && !bellContainer.value.contains(event.target)) {
    isOpen.value = false
  }
}

const handleVisibilityChange = () => {
  if (document.visibilityState === 'visible') {
    fetchNotificaciones()
  }
}

// Formatear fecha para visualización limpia
const formatFecha = (fechaStr) => {
  if (!fechaStr) return ''
  // Si viene en formato YYYY-MM-DD
  const parts = String(fechaStr).split('T')[0].split('-')
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  return fechaStr
}

// Re-consultar si cambia la sesión o el rol
watch(() => authStore.user?.rol, () => {
  fetchNotificaciones()
})

onMounted(() => {
  fetchNotificaciones()
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  pollTimer = setInterval(fetchNotificaciones, 60000) // Polling inteligente cada 60s
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<template>
  <div class="notif-wrapper" ref="bellContainer">
    <!-- Botón Campana -->
    <button 
      type="button" 
      class="bell-btn" 
      :class="{ 'is-open': isOpen, 'has-unread': unreadCount > 0 }"
      @click="toggleDropdown" 
      title="Notificaciones"
      aria-label="Notificaciones"
    >
      <!-- Ícono SVG Campana visible y nítido -->
      <svg class="bell-svg" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
      </svg>
    </button>

    <!-- Badge contador circular flotante -->
    <span v-if="unreadCount > 0" class="bell-counter-bubble" @click="toggleDropdown" title="Notificaciones pendientes">
      {{ unreadCount > 99 ? '99+' : unreadCount }}
    </span>

    <!-- Panel Desplegable de Notificaciones -->
    <transition name="dropdown-fade">
      <div v-show="isOpen" class="notif-dropdown">
        <!-- Header del Dropdown -->
        <div class="notif-header">
          <div class="notif-title-group">
            <span class="notif-title">Notificaciones</span>
            <span v-if="unreadCount > 0" class="notif-unread-pill">
              {{ unreadCount }} nuevas
            </span>
          </div>
          <div class="notif-header-actions">
            <button 
              type="button" 
              class="notif-action-btn"
              :disabled="unreadCount === 0" 
              @click="marcarTodasLeidas"
              title="Marcar todas como leídas"
            >
              Marcar leídas
            </button>
          </div>
        </div>

        <!-- Cuerpo / Lista de Notificaciones -->
        <div class="notif-body">
          <div v-if="loading && notificaciones.length === 0" class="notif-empty">
            Cargando notificaciones...
          </div>

          <div v-else-if="notificaciones.length === 0" class="notif-empty">
            No hay notificaciones registradas.
          </div>

          <div 
            v-for="item in notificaciones" 
            :key="item.id" 
            class="notif-item"
            :class="{ 'is-unread': !item.leida }"
            @click="!item.leida ? marcarLeida(item.id) : null"
          >
            <div class="notif-item-top">
              <div class="notif-meta">
                <span v-if="!item.leida" class="notif-dot" title="No leída"></span>
                <span class="notif-datetime">
                  {{ formatFecha(item.fecha) }} • {{ item.hora }}
                </span>
                <span v-if="item.origen" class="notif-source-tag">
                  {{ item.origen }}
                </span>
                <span v-if="item.rol" class="notif-role-tag" :title="'Para rol: ' + item.rol">
                  Para: {{ item.rol }}
                </span>
              </div>
              <button 
                type="button" 
                class="notif-del-btn" 
                @click="eliminarNotificacion(item.id, $event)" 
                title="Eliminar notificación"
              >
                ✕
              </button>
            </div>

            <div class="notif-message">
              {{ item.mensaje }}
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="notif-footer" v-if="notificaciones.length > 0">
          <span>{{ notificaciones.length }} notificación(es)</span>
          <button 
            type="button" 
            class="notif-refresh-btn" 
            @click="fetchNotificaciones" 
            :disabled="loading"
          >
            {{ loading ? 'Actualizando...' : 'Actualizar' }}
          </button>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.notif-wrapper {
  position: relative;
  display: inline-flex;
  align-items: center;
}

/* Botón Campana */
.bell-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--border-radius-md, 4px);
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border-subtle, rgba(255, 255, 255, 0.15));
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.15s ease;
  padding: 0;
}

.bell-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.3);
}

.bell-btn.is-open {
  background: var(--accent-primary, #0284c7);
  color: #ffffff;
  border-color: #38bdf8;
}

.bell-svg {
  flex-shrink: 0;
  display: block;
}

/* Badge contador circular flotante */
.bell-counter-bubble {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border-radius: 9999px !important;
  background: #ef4444 !important;
  color: #ffffff !important;
  font-size: 0.65rem !important;
  font-weight: 800 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  line-height: 1 !important;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.5) !important;
  border: 2px solid #0f172a !important;
  cursor: pointer;
  z-index: 10;
  user-select: none;
}

/* Dropdown */
.notif-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 360px;
  max-width: 90vw;
  background: #0f172a;
  border: 1.5px solid #334155;
  border-radius: 6px;
  box-shadow: 0 12px 30px -4px rgba(0, 0, 0, 0.7), 0 4px 6px -2px rgba(0, 0, 0, 0.4);
  z-index: 1300;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* Header */
.notif-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 0.85rem;
  background: #1e293b;
  border-bottom: 1px solid #334155;
}

.notif-title-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.notif-title {
  font-size: 0.85rem;
  font-weight: 800;
  color: #f8fafc;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.notif-unread-pill {
  font-size: 0.7rem;
  font-weight: 700;
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
  border: 1px solid rgba(239, 68, 68, 0.4);
  padding: 0.1rem 0.45rem;
  border-radius: 10px;
}

.notif-header-actions {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.notif-action-btn {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 0.25rem 0.55rem;
  border-radius: 4px;
  background: #334155;
  color: #cbd5e1;
  border: 1px solid #475569;
  cursor: pointer;
  transition: all 0.15s ease;
}

.notif-action-btn:hover:not(:disabled) {
  background: #475569;
  color: #ffffff;
}

.notif-action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* Body / List */
.notif-body {
  max-height: 380px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.notif-empty {
  padding: 2rem 1rem;
  text-align: center;
  color: #94a3b8;
  font-size: 0.82rem;
}

.notif-item {
  padding: 0.65rem 0.85rem;
  border-bottom: 1px solid #1e293b;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  transition: background 0.15s ease;
  background: #0f172a;
  cursor: pointer;
}

.notif-item:hover {
  background: #1e293b;
}

.notif-item.is-unread {
  background: rgba(30, 41, 59, 0.7);
  border-left: 3px solid #38bdf8;
}

.notif-item.is-unread:hover {
  background: #1e293b;
}

.notif-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.notif-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.72rem;
  color: #94a3b8;
}

.notif-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #38bdf8;
  flex-shrink: 0;
}

.notif-datetime {
  font-weight: 600;
  color: #94a3b8;
}

.notif-source-tag {
  font-size: 0.65rem;
  padding: 0.05rem 0.35rem;
  border-radius: 3px;
  background: #334155;
  color: #e2e8f0;
  text-transform: uppercase;
}

.notif-role-tag {
  font-size: 0.65rem;
  padding: 0.05rem 0.35rem;
  border-radius: 3px;
  background: rgba(56, 189, 248, 0.15);
  color: #7dd3fc;
  border: 1px solid rgba(56, 189, 248, 0.3);
  font-weight: 600;
}

.notif-del-btn {
  background: transparent;
  border: none;
  color: #64748b;
  font-size: 0.75rem;
  cursor: pointer;
  padding: 0.15rem 0.35rem;
  border-radius: 3px;
  transition: all 0.15s ease;
}

.notif-del-btn:hover {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
}

.notif-message {
  font-size: 0.8rem;
  line-height: 1.4;
  color: #cbd5e1;
  word-break: break-word;
}

.notif-item.is-unread .notif-message {
  color: #ffffff;
  font-weight: 600;
}

/* Footer */
.notif-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 0.85rem;
  background: #1e293b;
  border-top: 1px solid #334155;
  font-size: 0.72rem;
  color: #94a3b8;
}

.notif-refresh-btn {
  background: transparent;
  border: none;
  color: #38bdf8;
  font-weight: 700;
  cursor: pointer;
  font-size: 0.72rem;
  padding: 0;
}

.notif-refresh-btn:hover:not(:disabled) {
  text-decoration: underline;
}

.notif-refresh-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Transición */
.dropdown-fade-enter-active,
.dropdown-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.dropdown-fade-enter-from,
.dropdown-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
