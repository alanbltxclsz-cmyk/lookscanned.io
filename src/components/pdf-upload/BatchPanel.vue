<template>
  <n-card size="small" class="queue">
    <div class="toolbar">
      <strong
        >{{ zh ? '批量扫描' : 'Batch scan' }} · {{ files.length }}
        {{ zh ? '份 PDF' : 'PDFs' }}</strong
      >
      <n-button size="small" :disabled="busy" @click="emit('close')">{{
        zh ? '退出批量' : 'Exit batch'
      }}</n-button>
    </div>
    <div class="list">
      <div v-for="(file, i) in files" :key="i" class="row" :class="{ selected: file === current }">
        <span>{{ i + 1 }}</span>
        <n-button
          text
          :disabled="busy"
          @click="emit('preview', file)"
          :title="file.webkitRelativePath || file.name"
          ><span class="filename">{{ file.name }}</span></n-button
        >
        <span :class="statuses[i]">{{ labels[statuses[i] || 'waiting'] }}</span>
      </div>
    </div>
    <small>{{
      zh
        ? '点击文件名预览。所有文件共用扫描设置。重新导入会替换列表，调整参数后需重新生成。'
        : 'Click a name to preview. Settings apply to all files. A new import replaces this list.'
    }}</small>
    <n-progress v-if="running" type="line" :percentage="percent" />
    <div v-if="running" role="status">{{ status }}</div>
    <div v-if="failed" class="failed">
      {{
        zh
          ? '失败 ' + failed + ' 份，请检查文件是否损坏或加密。'
          : failed + ' failed. Check for damaged or encrypted files.'
      }}
    </div>
    <div class="actions">
      <n-button v-if="running" :disabled="stop" @click="stop = true">{{
        zh ? '停止处理' : 'Stop'
      }}</n-button>
      <template v-else>
        <n-button v-if="done < files.length" type="primary" :disabled="busy" @click="run">{{
          failed ? (zh ? '重试未完成项' : 'Retry unfinished') : zh ? '批量生成' : 'Scan all'
        }}</n-button>
        <n-button v-if="done" type="primary" :disabled="busy" @click="download"
          >{{ zh ? '下载 ZIP' : 'Download ZIP' }} ({{ done }})</n-button
        >
      </template>
    </div>
  </n-card>
</template>
<script setup lang="ts">
import { computed, ref, watch, onScopeDispose } from 'vue'
import { NButton, NCard, NProgress, useMessage } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { PDF } from '@/utils/pdf-renderer/pdfjs'
import { buildPDF } from '@/utils/pdf-builder/pdf-lib'
import type { ScanRenderer } from '@/utils/scan-renderer'
const props = defineProps<{
  files: File[]
  current?: File
  scanner: ScanRenderer
  scale: number
  loading: boolean
}>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'preview', file: File): void
  (e: 'busy', value: boolean): void
}>()
const zh = useI18n().locale.value.startsWith('zh')
const message = useMessage()
const labels = {
  waiting: zh ? '待处理' : 'Waiting',
  running: zh ? '处理中' : 'Scanning',
  done: zh ? '完成' : 'Done',
  failed: zh ? '失败' : 'Failed'
}
const statuses = ref<(keyof typeof labels)[]>([])
const results = new Map<number, Blob>()
const running = ref(false),
  stop = ref(false),
  percent = ref(0),
  status = ref('')
const busy = computed(() => running.value || props.loading)
const done = computed(() => statuses.value.filter((s) => s === 'done').length)
const failed = computed(() => statuses.value.filter((s) => s === 'failed').length)
let generation = 0
function clear() {
  generation++
  results.clear()
  statuses.value = []
}
watch([() => props.files, () => props.scanner, () => props.scale], clear)
onScopeDispose(clear)
async function run() {
  if (busy.value) return
  const id = generation
  running.value = true
  emit('busy', true)
  stop.value = false
  percent.value = 0
  const { files, scanner, scale } = props
  try {
    for (let i = 0; i < files.length; i++) {
      if (stop.value || id !== generation) break
      if (results.has(i)) continue
      const file = files[i]
      status.value = i + 1 + ' / ' + files.length + ' · ' + file.name
      statuses.value[i] = 'running'
      const pdf = new PDF(file)
      try {
        const count = await pdf.getNumPages()
        const images = []
        for (let n = 1; n <= count; n++) {
          if (id !== generation || stop.value) break
          status.value = i + 1 + ' / ' + files.length + ' · ' + file.name + ' · ' + n + '/' + count
          const page = await pdf.renderPage(n, scale)
          const { blob } = await scanner.renderPage(page.blob)
          images.push({ blob, width: page.width, height: page.height, ppi: scale * 72 })
          percent.value = Math.floor((100 * (i + n / count)) / files.length)
        }
        if (id !== generation) return
        if (stop.value) {
          statuses.value[i] = 'waiting'
          break
        }
        const output = await buildPDF(images)
        if (id !== generation) return
        results.set(i, output)
        statuses.value[i] = 'done'
      } catch {
        if (id === generation) statuses.value[i] = 'failed'
      } finally {
        pdf.destroy()
      }
    }
  } finally {
    running.value = false
    emit('busy', false)
  }
}
async function download() {
  if (busy.value) return
  running.value = true
  emit('busy', true)
  stop.value = false
  status.value = zh ? '正在打包…' : 'Preparing ZIP…'
  percent.value = 0
  try {
    const { zipSync } = await import('fflate')
    const entries: Record<string, Uint8Array> = {}
    const used = new Set<string>()
    let bytes = 0
    for (let i = 0; i < props.files.length; i++) {
      const blob = results.get(i)
      if (!blob) continue
      if (stop.value) return
      const base = props.files[i].name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_')
      let name = base + '-scan.pdf',
        suffix = 2
      while (used.has(name.toLowerCase())) name = base + '-scan (' + suffix++ + ').pdf'
      used.add(name.toLowerCase())
      bytes += blob.size
      if (bytes > 0x7fffffff || used.size >= 65535) throw Error('Archive too large')
      entries[name] = new Uint8Array(await blob.arrayBuffer())
      percent.value = Math.floor((100 * used.size) / results.size)
    }
    if (stop.value) return
    const url = URL.createObjectURL(
      new Blob([zipSync(entries, { level: 0 })], { type: 'application/zip' })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'LookScanned-' + used.size + '.zip'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch {
    message.error(zh ? '打包失败，请分成较小的批次。' : 'ZIP failed. Try smaller batches.')
  } finally {
    running.value = false
    emit('busy', false)
  }
}
</script>
<style scoped>
.queue {
  margin-bottom: 18px;
  overflow-wrap: anywhere;
}
.toolbar,
.actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: space-between;
}
.actions {
  margin-top: 12px;
  justify-content: flex-end;
}
.list {
  max-height: 176px;
  overflow: auto;
  margin: 12px 0;
}
.row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: center;
  padding: 7px 10px;
  border-bottom: 1px solid #8882;
  gap: 8px;
}
.row .n-button {
  justify-content: flex-start;
  overflow: hidden;
}
.filename {
  white-space: nowrap;
}
.selected {
  background: #10b98118;
}
.failed {
  color: #d64b49;
}
.done,
.running {
  color: #139c72;
}
small {
  opacity: 0.8;
}
</style>
