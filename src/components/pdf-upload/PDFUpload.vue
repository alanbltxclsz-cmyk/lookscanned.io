<template>
  <n-card size="small">
    <n-space vertical>
      <n-button block dashed type="primary" :disabled="busy" @click="picker?.click()">
        <template #icon
          ><n-icon><FolderOpen16Regular /></n-icon
        ></template>
        {{ t('settings.pdfSelectLabel') }}
      </n-button>
      <n-button block text :disabled="busy" @click="folder?.click()">{{
        t('settings.folder')
      }}</n-button>
    </n-space>
    <input
      hidden
      ref="picker"
      type="file"
      multiple
      accept=".pdf,application/pdf"
      @change="picked"
    />
    <input hidden ref="folder" type="file" multiple webkitdirectory @change="picked" />
  </n-card>
  <teleport to="body">
    <div v-if="dragging" class="pdf-drop" role="status">
      <div class="drop-message">
        <n-icon size="60"><FolderOpen16Regular /></n-icon>
        <strong>{{ t('settings.pdfDrop') }}</strong>
        <span>{{ t('settings.dropHint') }}</span>
      </div>
    </div>
  </teleport>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue'
import { NButton, NIcon, NCard, NSpace, useMessage } from 'naive-ui'
import { FolderOpen16Regular } from '@vicons/fluent'
import { useEventListener } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
const message = useMessage()
const props = defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ (e: 'select', files: File[]): void }>()
const picker = ref<HTMLInputElement>()
const folder = ref<HTMLInputElement>()
const reading = ref(false)
const busy = computed(() => props.disabled || reading.value)
function select(files: File[]) {
  const pdfs = files.filter(
    (f) => !f.name.startsWith('._') && (/\.pdf$/i.test(f.name) || f.type === 'application/pdf')
  )
  if (!pdfs.length) message.warning(t('settings.pdfInvalid'))
  else if (!props.disabled) emit('select', pdfs)
}
function picked(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files?.length) select(Array.from(input.files))
  input.value = ''
}

const dragging = ref(false)
let depth = 0
function reset() {
  depth = 0
  dragging.value = false
}
function drag(e: DragEvent) {
  const dt = e.dataTransfer
  if (!dt?.types.includes('Files')) return
  e.preventDefault()
  if (e.type === 'dragenter') depth++
  dt.dropEffect = busy.value ? 'none' : 'copy'
  dragging.value = !busy.value
}
useEventListener(window, 'dragenter', drag)
useEventListener(window, 'dragover', drag)
useEventListener(window, 'dragleave', () => {
  if (--depth <= 0) reset()
})
useEventListener(window, 'dragend', reset)
useEventListener(window, 'blur', reset)

async function collect(entry: FileSystemEntry, files: File[]) {
  if (entry.isFile) {
    if (/\.pdf$/i.test(entry.name))
      files.push(
        await new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail))
      )
    return
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  for (;;) {
    const entries = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail))
    if (!entries.length) break
    for (const child of entries) await collect(child, files)
  }
}
useEventListener(window, 'drop', async (e) => {
  reset()
  const dt = e.dataTransfer
  if (!dt || (!dt.types.includes('Files') && !dt.files.length)) return
  e.preventDefault()
  if (busy.value) return
  reading.value = true
  try {
    const files = Array.from(dt.files)
    const entries = Array.from(dt.items || [])
      .filter((i) => i.kind === 'file')
      .map((i) => ({ entry: i.webkitGetAsEntry?.(), file: i.getAsFile() }))
    if (!entries.some((i) => i.entry?.isDirectory)) {
      select(files)
      return
    }
    const result: File[] = []
    for (const { entry, file } of entries) {
      if (entry?.isDirectory) await collect(entry, result)
      else if (file) result.push(file)
    }
    select(result)
  } catch {
    message.error(t('settings.pdfInvalid'))
  } finally {
    reading.value = false
  }
})
</script>

<style scoped>
.pdf-drop {
  position: fixed;
  inset: 0;
  z-index: 5000;
  display: grid;
  place-items: center;
  pointer-events: none;
  background: rgba(10, 115, 87, 0.19);
  backdrop-filter: blur(6px);
  border: 4px dashed #10ad83;
}
.drop-message {
  box-sizing: border-box;
  width: min(560px, 90vw);
  padding: clamp(30px, 6vw, 64px) 20px;
  display: grid;
  justify-items: center;
  gap: 14px;
  border-radius: 26px;
  background: white;
  color: #087955;
  box-shadow: 0 18px 72px #002f3633;
  text-align: center;
}
strong {
  font-size: clamp(21px, 3vw, 30px);
}
span {
  color: #516562;
  font-size: 15px;
}
@media (prefers-color-scheme: dark) {
  .pdf-drop {
    background: #0b1117cc;
    border-color: #34d399;
  }
  .drop-message {
    background: #152321;
    color: #6ee7b7;
    border: 2px dashed #34d399;
  }
  span {
    color: #c1d4d0;
  }
}
</style>
