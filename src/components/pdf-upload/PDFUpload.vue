<template>
  <n-card>
    <n-button text block :disabled="disabled" @click="onClick">
      <template #icon>
        <n-icon><FolderOpen16Regular /></n-icon>
      </template>
      {{ t('settings.pdfSelectLabel') }}
    </n-button>
  </n-card>

  <teleport to="body">
    <div v-if="dragging" class="pdf-drop" role="status">
      <n-card class="drop-message">
        <n-icon size="28"><FolderOpen16Regular /></n-icon>
        <div>{{ t('settings.pdfDrop') }}</div>
      </n-card>
    </div>
  </teleport>
</template>

<script lang="ts" setup>
import { ref } from 'vue'
import { NButton, NIcon, NCard, useMessage, useThemeVars } from 'naive-ui'
import { FolderOpen16Regular } from '@vicons/fluent'
import { useEventListener } from '@vueuse/core'
import { fileOpen } from 'browser-fs-access'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const message = useMessage()
const theme = useThemeVars()
const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ (e: 'update:pdf', file: File): void }>()

function selectFile(file: File) {
  if (!file.size || (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name))) {
    message.warning(t('settings.pdfInvalid'))
    return
  }
  emit('update:pdf', file)
}

async function onClick() {
  try {
    const file = await fileOpen({
      description: 'PDF Files',
      mimeTypes: ['application/pdf'],
      extensions: ['.pdf']
    })
    if (file && !props.disabled) selectFile(file)
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      message.error(t('settings.pdfInvalid'))
    }
  }
}

const dragging = ref(false)
let depth = 0

function resetDrag() {
  depth = 0
  dragging.value = false
}

// File contents are unavailable until drop. Leave text, links and internal drags alone.
function onDrag(event: DragEvent) {
  const transfer = event.dataTransfer
  if (!transfer?.types.includes('Files')) return
  event.preventDefault()
  if (event.type === 'dragenter') depth++
  transfer.dropEffect = props.disabled ? 'none' : 'copy'
  dragging.value = !props.disabled
}

useEventListener(window, 'dragenter', onDrag)
useEventListener(window, 'dragover', onDrag)
useEventListener(window, 'dragleave', () => {
  if (--depth <= 0) resetDrag()
})
useEventListener(window, 'dragend', resetDrag)
useEventListener(window, 'blur', resetDrag)
useEventListener(window, 'drop', (event) => {
  resetDrag()
  const transfer = event.dataTransfer
  if (!transfer || (!transfer.types.includes('Files') && !transfer.files.length)) return
  event.preventDefault()
  if (props.disabled) return
  if (transfer.files.length !== 1) {
    message.warning(t('settings.pdfSingle'))
    return
  }
  selectFile(transfer.files[0])
})
</script>

<style scoped>
.pdf-drop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: grid;
  place-items: center;
  background: rgba(0, 0, 0, 0.32);
  pointer-events: none;
}

.drop-message {
  width: min(22rem, 90vw);
  text-align: center;
  font-size: 1.1rem;
  border: 2px dashed v-bind('theme.primaryColor');
  color: v-bind('theme.primaryColor');
}
</style>
