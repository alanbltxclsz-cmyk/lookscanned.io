import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { useMessage } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import PDFURL from '@/assets/examples/pdfs/test.pdf'
import { PDF } from '@/utils/pdf-renderer/pdfjs'

export function usePDFInput() {
  const { t } = useI18n()
  const message = useMessage()
  const current = shallowRef<{ file: File; renderer: PDF }>()
  const loading = ref(false)
  let request = 0

  // Validate before replacing a working preview. Only the latest selection may win.
  async function selectPDF(file: File, silent = false) {
    const id = ++request
    loading.value = true
    const renderer = new PDF(file)
    try {
      await renderer.getNumPages()
      if (id !== request) return
      current.value?.renderer.destroy()
      current.value = { file, renderer }
      return true
    } catch {
      if (!silent && id === request) message.error(t('settings.pdfInvalid'))
    } finally {
      if (current.value?.renderer !== renderer) renderer.destroy()
      if (id === request) loading.value = false
    }
  }

  const batch = shallowRef<File[]>([])
  const importing = ref(false)
  async function selectFiles(files: File[]) {
    importing.value = true
    try {
      if (files.length === 1) {
        if (await selectPDF(files[0])) batch.value = []
        return
      }
      batch.value = files
      for (const f of files) {
        if (await selectPDF(f, true)) return
      }
      message.warning(t('settings.pdfInvalid'))
    } finally {
      importing.value = false
    }
  }
  async function loadExample() {
    try {
      const response = await fetch(PDFURL)
      if (!response.ok) return
      const blob = await response.blob()
      if (request === 0) await selectPDF(new File([blob], 'example.pdf'))
    } catch {
      // The example is optional. Local files can still be opened when offline.
    }
  }

  void loadExample()
  onScopeDispose(() => {
    request++
    current.value?.renderer.destroy()
  })

  return {
    pdf: computed(() => current.value?.file),
    pdfRenderer: computed(() => current.value?.renderer),
    selectPDF,
    selectFiles,
    batch,
    loading: computed(() => loading.value || importing.value)
  }
}
