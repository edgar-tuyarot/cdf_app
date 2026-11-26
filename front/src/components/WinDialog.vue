<script setup>
import { ref, watch } from 'vue'
import { useWinDialog } from '../composables/useWinDialog'

const { isVisible, dialogTitle, dialogMessage, dialogType, dialogDetails, accept, cancel } = useWinDialog()

const showDetails = ref(false)
const copied = ref(false)

watch(isVisible, (newVal) => {
  if (!newVal) {
    showDetails.value = false
    copied.value = false
  }
})

const copyDetails = async () => {
  try {
    const info = [
      `Título: ${dialogTitle.value}`,
      `Mensaje: ${dialogMessage.value}`,
      dialogDetails.value ? `Detalles: ${JSON.stringify(dialogDetails.value, null, 2)}` : ''
    ].filter(Boolean).join('\n')

    await navigator.clipboard.writeText(info)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch (err) {
    console.error('Error al copiar al portapapeles:', err)
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="isVisible" class="win-dialog-overlay" @click.self="dialogType === 'confirm' ? cancel() : accept()">
      <div class="win-dialog" :class="dialogDetails ? 'dialog-md' : 'dialog-sm'">
        <!-- Title bar -->
        <div class="win-dialog-titlebar">
          <span class="win-dialog-titlebar-text">{{ dialogTitle }}</span>
          <button class="win-dialog-close" @click="dialogType === 'confirm' ? cancel() : accept()">X</button>
        </div>

        <!-- Body -->
        <div class="win-dialog-body d-flex flex-col gap-3">
          <div>
            <p class="win-dialog-msg m-0 win-dialog-msg-formatted">{{ dialogMessage }}</p>
          </div>

          <!-- Bloque de detalles técnicos colapsable -->
          <div v-if="dialogDetails" class="win-dialog-details-wrapper">
            <div class="flex-between-center">
              <button 
                type="button" 
                @click="showDetails = !showDetails" 
                class="btn-toggle-details"
              >
                {{ showDetails ? '▲ Ocultar detalles técnicos' : '▼ Ver detalles técnicos' }}
              </button>

              <button 
                type="button" 
                @click="copyDetails" 
                class="btn-copy-details" 
                title="Copiar reporte completo para soporte"
              >
                {{ copied ? '¡Copiado!' : 'Copiar detalle' }}
              </button>
            </div>

            <div v-if="showDetails" class="win-dialog-console">
              <div v-if="dialogDetails.status || dialogDetails.method">
                <strong class="console-label-req">Petición:</strong> {{ dialogDetails.method || 'GET' }} {{ dialogDetails.url || dialogDetails.path || '' }}
                <span v-if="dialogDetails.status"> | Status: <strong>{{ dialogDetails.status }}</strong></span>
              </div>
              <div v-if="dialogDetails.error" class="mt-1">
                <strong class="console-label-err">Error:</strong> {{ dialogDetails.error }}
              </div>
              <div v-if="dialogDetails.detalles" class="mt-1 console-muted">
                <strong class="console-label-warn">Detalles:</strong> {{ typeof dialogDetails.detalles === 'object' ? JSON.stringify(dialogDetails.detalles, null, 2) : dialogDetails.detalles }}
              </div>
              <div v-if="dialogDetails.stack" class="mt-1 console-stack">
                <strong class="console-label-warn">Stack:</strong> {{ dialogDetails.stack }}
              </div>
              <div v-if="!dialogDetails.status && !dialogDetails.error && !dialogDetails.stack" class="console-plain">
                {{ JSON.stringify(dialogDetails, null, 2) }}
              </div>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="win-dialog-footer">
          <template v-if="dialogType === 'confirm'">
            <button class="win-dialog-btn" @click="accept">Aceptar</button>
            <button class="win-dialog-btn" @click="cancel">Cancelar</button>
          </template>
          <template v-else>
            <button class="win-dialog-btn win-dialog-btn-ok" @click="accept">Aceptar</button>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.icon-dialog {
  font-size: 2rem;
}
.icon-dialog-success { color: #2e7d32; }
.icon-dialog-error   { color: #c62828; }
.icon-dialog-warning { color: #e65100; }
.icon-dialog-info    { color: #1565c0; }

.win-dialog-msg-formatted {
  white-space: pre-wrap;
  line-height: 1.4;
}

.win-dialog-details-wrapper {
  border-top: 1px dashed var(--bevel-dark);
  padding-top: 0.5rem;
  margin-top: 0.25rem;
}

.btn-toggle-details {
  background: none;
  border: none;
  color: var(--accent-info, #1565c0);
  cursor: pointer;
  font-size: 0.78rem;
  font-weight: bold;
  padding: 0;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.btn-copy-details {
  background: var(--bg-tertiary);
  border: 1px solid var(--bevel-dark);
  border-radius: 3px !important;
  cursor: pointer;
  font-size: 0.72rem;
  padding: 2px 6px;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--text-primary);
}

.win-dialog-console {
  margin-top: 0.5rem;
  background-color: #0f172a;
  color: #38bdf8;
  font-family: monospace;
  font-size: 0.75rem;
  padding: 0.6rem;
  border-radius: 4px;
  max-height: 180px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
}

.console-label-req { color: #f43f5e; }
.console-label-err { color: #f43f5e; }
.console-label-warn { color: #fbbf24; }
.console-muted { color: #94a3b8; }
.console-stack { color: #64748b; }
.console-plain { color: #cbd5e1; }
</style>
