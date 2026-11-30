<template>
  <div class="custom-combobox-wrapper" ref="wrapperRef">
    <div class="custom-combobox-input-group">
      <input 
        ref="inputRef"
        :type="type"
        :class="['custom-combobox-input', inputClass]"
        :style="inputStyle"
        :placeholder="placeholder"
        :disabled="disabled"
        :required="required"
        :value="modelValue"
        autocomplete="off"
        spellcheck="false"
        @input="onInput"
        @focus="onFocus"
        @keydown="onKeyDown"
      />
      <button 
        v-if="showChevron"
        type="button" 
        tabindex="-1"
        class="custom-combobox-chevron-btn" 
        :disabled="disabled"
        @click.stop="toggleDropdown"
      >
        <i class="ph ph-caret-down" :class="{ 'rotate-180': isOpen }"></i>
      </button>
    </div>

    <!-- Dropdown flotante con Teleport para evitar overflow de tablas o cards -->
    <Teleport to="body">
      <transition name="combobox-fade">
        <div 
          v-if="isOpen && (filteredItems.length > 0 || noResultsText || items.length === 0)" 
          ref="dropdownRef"
          class="custom-combobox-dropdown"
          :class="'placement-' + dropdownCoords.placement"
          :style="computedDropdownStyle"
        >
          <div v-if="filteredItems.length > 0" class="custom-combobox-list" role="listbox">
            <div
              v-for="(item, index) in filteredItems"
              :key="getItemKey(item, index)"
              :ref="el => setItemRef(el, index)"
              class="custom-combobox-item"
              :class="{ 
                'is-highlighted': index === highlightedIndex,
                'is-selected': isItemSelected(item)
              }"
              @mouseenter="highlightedIndex = index"
              @mousedown.prevent="selectItem(item)"
            >
              <!-- Columna Código -->
              <span class="custom-combobox-item-code">
                {{ getItemValue(item) }}
              </span>

              <!-- Columna Nombre / Descripción -->
              <span class="custom-combobox-item-label" :title="getItemLabel(item)">
                {{ getItemLabel(item) }}
              </span>

              <!-- Badge EAN si existe -->
              <span v-if="item.codigo_barra" class="text-xs text-muted font-mono" style="margin-left: 8px; opacity: 0.8; white-space: nowrap;">
                EAN: {{ item.codigo_barra }}
              </span>
            </div>
          </div>

          <div v-else-if="items.length === 0" class="custom-combobox-empty">
            <i class="ph ph-spinner spinner me-1"></i>
            Cargando catálogo de productos...
          </div>

          <div v-else class="custom-combobox-empty">
            <i class="ph ph-warning-circle me-1"></i>
            {{ noResultsText || 'Sin coincidencias' }}
          </div>
        </div>
      </transition>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  modelValue: {
    type: [String, Number],
    default: ''
  },
  items: {
    type: Array,
    default: () => []
  },
  valueKey: {
    type: String,
    default: 'codigo'
  },
  labelKey: {
    type: String,
    default: 'nombre'
  },
  placeholder: {
    type: String,
    default: 'Código o nombre...'
  },
  type: {
    type: String,
    default: 'text'
  },
  inputClass: {
    type: [String, Object, Array],
    default: ''
  },
  inputStyle: {
    type: [String, Object],
    default: () => ({})
  },
  dropdownStyle: {
    type: [String, Object],
    default: () => ({})
  },
  disabled: {
    type: Boolean,
    default: false
  },
  required: {
    type: Boolean,
    default: false
  },
  showChevron: {
    type: Boolean,
    default: true
  },
  maxItems: {
    type: Number,
    default: 60
  },
  noResultsText: {
    type: String,
    default: 'No se encontraron productos'
  },
  filterKeys: {
    type: Array,
    default: null
  }
})

const emit = defineEmits(['update:modelValue', 'change', 'select', 'input', 'enter', 'focus', 'blur'])

const wrapperRef = ref(null)
const inputRef = ref(null)
const dropdownRef = ref(null)
const itemRefs = ref([])
const isOpen = ref(false)
const highlightedIndex = ref(-1)

const dropdownCoords = ref({
  top: 0,
  bottom: 0,
  left: 0,
  width: 0,
  placement: 'bottom'
})

const updateDropdownPosition = () => {
  if (!wrapperRef.value) return
  const rect = wrapperRef.value.getBoundingClientRect()
  if (rect.width === 0 && rect.height === 0) return

  const spaceBelow = window.innerHeight - rect.bottom
  const spaceAbove = rect.top
  const estimatedDropdownHeight = 240

  // Si no cabe abajo (< 230px) y arriba hay más espacio, abrir hacia arriba (auto-flip)
  const placement = (spaceBelow < estimatedDropdownHeight && spaceAbove > spaceBelow) ? 'top' : 'bottom'

  const minW = Math.max(rect.width, 280)
  const maxW = Math.min(540, window.innerWidth - 16)
  const finalWidth = Math.max(rect.width, Math.min(minW, maxW))

  let left = rect.left
  if (left + finalWidth > window.innerWidth - 8) {
    left = Math.max(8, window.innerWidth - finalWidth - 8)
  }

  dropdownCoords.value = {
    top: rect.bottom + 4,
    bottom: window.innerHeight - rect.top + 4,
    left,
    width: finalWidth,
    placement
  }
}

const computedDropdownStyle = computed(() => {
  const base = {
    position: 'fixed',
    left: `${dropdownCoords.value.left}px`,
    width: `${dropdownCoords.value.width}px`,
    maxWidth: '540px',
    zIndex: 99999
  }

  if (dropdownCoords.value.placement === 'bottom') {
    base.top = `${dropdownCoords.value.top}px`
    base.bottom = 'auto'
    const avail = Math.max(140, Math.min(260, window.innerHeight - dropdownCoords.value.top - 12))
    base.maxHeight = `${avail}px`
  } else {
    base.bottom = `${dropdownCoords.value.bottom}px`
    base.top = 'auto'
    const avail = Math.max(140, Math.min(260, dropdownCoords.value.bottom - 12))
    base.maxHeight = `${avail}px`
  }

  return {
    ...base,
    ...props.dropdownStyle
  }
})

const setItemRef = (el, index) => {
  if (el) itemRefs.value[index] = el
}

// Obtener valor (ej: código)
const getItemValue = (item) => {
  if (!item) return ''
  if (typeof item === 'object') {
    return item[props.valueKey] !== undefined ? String(item[props.valueKey]) : (item.value || '')
  }
  return String(item)
}

// Obtener etiqueta (ej: nombre)
const getItemLabel = (item) => {
  if (!item) return ''
  if (typeof item === 'object') {
    return item[props.labelKey] !== undefined ? String(item[props.labelKey]) : (item.label || item.nombre || item.name || '')
  }
  return String(item)
}

const getItemKey = (item, index) => {
  const val = getItemValue(item)
  return val ? `item-${val}-${index}` : `item-${index}`
}

const isItemSelected = (item) => {
  if (!props.modelValue && props.modelValue !== 0) return false
  return String(getItemValue(item)).toLowerCase() === String(props.modelValue).toLowerCase()
}

// Filtrado rápido por código o nombre
const filteredItems = computed(() => {
  if (!Array.isArray(props.items)) return []
  const q = String(props.modelValue || '').trim().toLowerCase()
  
  if (!q) {
    return props.items.slice(0, props.maxItems)
  }

  const results = []
  for (let i = 0; i < props.items.length; i++) {
    const item = props.items[i]
    const val = getItemValue(item).toLowerCase()
    const lbl = getItemLabel(item).toLowerCase()
    const ean = item && item.codigo_barra ? String(item.codigo_barra).toLowerCase() : ''

    if (val.includes(q) || lbl.includes(q) || (ean && ean.includes(q))) {
      results.push(item)
      if (results.length >= props.maxItems) break
    }
  }
  return results
})

const openDropdown = () => {
  if (props.disabled) return
  updateDropdownPosition()
  isOpen.value = true
  highlightedIndex.value = -1
  nextTick(() => {
    updateDropdownPosition()
  })
}

const closeDropdown = () => {
  isOpen.value = false
  highlightedIndex.value = -1
}

const toggleDropdown = () => {
  if (props.disabled) return
  if (isOpen.value) {
    closeDropdown()
  } else {
    openDropdown()
    inputRef.value?.focus()
  }
}

const onInput = (event) => {
  const val = event.target.value
  emit('update:modelValue', val)
  emit('input', event)
  if (!isOpen.value) {
    openDropdown()
  } else {
    updateDropdownPosition()
  }
  highlightedIndex.value = 0
}

const onFocus = (event) => {
  emit('focus', event)
  openDropdown()
}

const selectItem = (item) => {
  const val = getItemValue(item)
  emit('update:modelValue', val)
  emit('select', item)
  emit('change', item)
  closeDropdown()
  nextTick(() => {
    inputRef.value?.focus()
  })
}

// Manejo de teclado: Flechas, Enter, Escape, Tab
const onKeyDown = (event) => {
  if (props.disabled) return

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      if (!isOpen.value) {
        openDropdown()
        highlightedIndex.value = 0
      } else if (filteredItems.value.length > 0) {
        highlightedIndex.value = (highlightedIndex.value + 1) % filteredItems.value.length
        scrollToHighlighted()
      }
      break

    case 'ArrowUp':
      event.preventDefault()
      if (!isOpen.value) {
        openDropdown()
        highlightedIndex.value = filteredItems.value.length - 1
      } else if (filteredItems.value.length > 0) {
        highlightedIndex.value = (highlightedIndex.value - 1 + filteredItems.value.length) % filteredItems.value.length
        scrollToHighlighted()
      }
      break

    case 'Enter':
      if (isOpen.value && highlightedIndex.value >= 0 && highlightedIndex.value < filteredItems.value.length) {
        event.preventDefault()
        selectItem(filteredItems.value[highlightedIndex.value])
        emit('enter', event)
      } else {
        closeDropdown()
        emit('enter', event)
      }
      break

    case 'Escape':
      if (isOpen.value) {
        event.preventDefault()
        closeDropdown()
      }
      break

    case 'Tab':
      closeDropdown()
      break
  }
}

const scrollToHighlighted = () => {
  nextTick(() => {
    const el = itemRefs.value[highlightedIndex.value]
    if (el && dropdownRef.value) {
      el.scrollIntoView({ block: 'nearest' })
    }
  })
}

// Detectar clic fuera del componente (considerando el Teleport fuera del wrapper)
const handleClickOutside = (event) => {
  const isInsideWrapper = wrapperRef.value && wrapperRef.value.contains(event.target)
  const isInsideDropdown = dropdownRef.value && dropdownRef.value.contains(event.target)
  if (!isInsideWrapper && !isInsideDropdown) {
    if (isOpen.value) {
      closeDropdown()
      emit('blur')
    }
  }
}

// Reposicionar dinámicamente al hacer scroll o resize de ventana
const handleWindowEvents = (e) => {
  if (!isOpen.value) return
  if (dropdownRef.value && dropdownRef.value.contains(e.target)) return
  updateDropdownPosition()
}

onMounted(() => {
  document.addEventListener('pointerdown', handleClickOutside)
  window.addEventListener('resize', handleWindowEvents)
  window.addEventListener('scroll', handleWindowEvents, true)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleClickOutside)
  window.removeEventListener('resize', handleWindowEvents)
  window.removeEventListener('scroll', handleWindowEvents, true)
})

defineExpose({
  focus: () => inputRef.value?.focus(),
  select: () => inputRef.value?.select(),
  inputRef
})
</script>

<style scoped>
.custom-combobox-wrapper {
  position: relative;
  width: 100%;
  display: inline-block;
}

.custom-combobox-input-group {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.custom-combobox-input {
  width: 100%;
  box-sizing: border-box;
}

.custom-combobox-chevron-btn {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px 4px;
  color: var(--text-muted, #94a3b8);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  transition: color 0.15s ease, transform 0.15s ease;
  z-index: 2;
}

.custom-combobox-chevron-btn:hover {
  color: var(--color-primary, #0284c7);
}

.custom-combobox-chevron-btn i.rotate-180 {
  transform: rotate(180deg);
}

/* Menú flotante estilo tabla moderna desacoplado con Teleport */
.custom-combobox-dropdown {
  background: var(--bg-card, #1e293b);
  border: 1.5px solid var(--border-color, #334155);
  border-radius: 8px;
  box-shadow: 0 12px 32px -4px rgba(0, 0, 0, 0.75), 0 8px 16px -6px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  box-sizing: border-box;
}

.custom-combobox-list {
  max-height: 240px;
  overflow-y: auto;
  padding: 4px 0;
}

/* Scrollbar fino y elegante */
.custom-combobox-list::-webkit-scrollbar {
  width: 6px;
}
.custom-combobox-list::-webkit-scrollbar-track {
  background: rgba(0, 0, 0, 0.1);
}
.custom-combobox-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 4px;
}

.custom-combobox-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 12px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.12s ease;
  user-select: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.custom-combobox-item:last-child {
  border-bottom: none;
}

.custom-combobox-item.is-highlighted {
  background: rgba(2, 132, 199, 0.22);
}

.custom-combobox-item.is-selected {
  background: rgba(2, 132, 199, 0.35);
}

/* Columna Código */
.custom-combobox-item-code {
  font-family: 'Consolas', monospace;
  font-weight: 900;
  font-size: 12.5px;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  padding: 2px 7px;
  border-radius: 4px;
  min-width: 58px;
  text-align: center;
  flex-shrink: 0;
}

/* Columna Nombre */
.custom-combobox-item-label {
  color: var(--text-primary, #f8fafc);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.custom-combobox-empty {
  padding: 12px;
  font-size: 13px;
  color: var(--text-muted, #94a3b8);
  text-align: center;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Transiciones suaves hacia abajo o hacia arriba */
.combobox-fade-enter-active,
.combobox-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.custom-combobox-dropdown.placement-bottom.combobox-fade-enter-from,
.custom-combobox-dropdown.placement-bottom.combobox-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.custom-combobox-dropdown.placement-top.combobox-fade-enter-from,
.custom-combobox-dropdown.placement-top.combobox-fade-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
