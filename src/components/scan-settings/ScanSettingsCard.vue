<template>
  <n-card
    :segmented="{
      content: true,
      footer: 'soft'
    }"
  >
    <n-collapse :default-expanded-names="['Settings']">
      <template #header-extra>
        <n-icon><ChevronDown12Regular /></n-icon>
      </template>
      <template #arrow>
        <n-icon style="margin-right: 2px">
          <AreaCustom />
        </n-icon>
      </template>
      <n-collapse-item :title="t('settings.settings')" name="Settings">
        <!-- Scan Settings -->
        <n-space :size="40" style="margin-bottom: 10px">
          <ColorspaceSetting v-model:colorspace="config.colorspace" />
          <BorderSetting v-model:border="config.border" />
        </n-space>

        <RotateSetting v-model:rotate="config.rotate" />
        <RotateVarianceSetting v-model:rotate_var="config.rotate_var" />
        <BrightnessSetting v-model:brightness="config.brightness" />
        <YellowishSetting v-model:yellowish="config.yellowish" />
        <ContrastSetting v-model:contrast="config.contrast" />
        <BlurSetting v-model:blur="config.blur" />
        <NoiseSetting v-model:noise="config.noise" />
        <ScaleSetting v-model:scale="config.scale" />
      </n-collapse-item>
    </n-collapse>
  </n-card>
</template>

<script lang="ts" setup>
import { onMounted, watch } from 'vue'
import { NCard, NSpace, NCollapse, NCollapseItem, NIcon } from 'naive-ui'
import { AreaCustom } from '@vicons/carbon'
import { ChevronDown12Regular } from '@vicons/fluent'

import BorderSetting from './settings/BorderSetting.vue'
import RotateSetting from './settings/RotateSetting.vue'
import RotateVarianceSetting from './settings/RotateVarianceSetting.vue'
import ColorspaceSetting from './settings/ColorspaceSetting.vue'
import BlurSetting from './settings/BlurSetting.vue'
import NoiseSetting from './settings/NoiseSetting.vue'
import ScaleSetting from './settings/ScaleSetting.vue'
import BrightnessSetting from './settings/BrightnessSetting.vue'
import YellowishSetting from './settings/YellowishSetting.vue'
import ContrastSetting from './settings/ContrastSetting.vue'

import type { ScanConfig } from '@/utils/scan-renderer'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'

const { t } = useI18n()

const props = defineProps<{
  config: ScanConfig
}>()

const emit = defineEmits<{
  (e: 'update:config', config: ScanConfig): void
}>()

const config = useVModel(props, 'config', emit)

const STORAGE_KEY = 'lookscanned_custom_config'

// 角度、模糊和噪点每次打开时归零。
function persistentSettings(settings: Partial<ScanConfig>) {
  const copy = { ...settings }
  delete copy.rotate
  delete copy.rotate_var
  delete copy.blur
  delete copy.noise
  return copy
}

onMounted(() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = persistentSettings(JSON.parse(saved))
      // 旧版滑块的上限是 2，Canvas 的 sepia 效果在 1 已饱和。
      const restored = { ...config.value, ...parsed }
      restored.yellowish = Math.max(0, Math.min(1, Number(restored.yellowish) || 0))
      config.value = restored
    }
  } catch {
    // 本地存储不可用或旧配置损坏时，保留默认参数。
  }
})

watch(
  config,
  (newVal) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistentSettings(newVal)))
    } catch {
      // 浏览器禁止存储时，当前页面仍可使用这些设置。
    }
  },
  { deep: true }
)
</script>
