<template>
  <n-form-item :show-feedback="false">
    <template #label>
      <span>{{ t('settings.yellowish') }}</span>
      <span class="amount">{{ asPercent(yellowish) }}</span>
    </template>
    <n-slider
      v-model:value="yellowish"
      :aria-label="t('settings.yellowish')"
      :min="0"
      :max="1"
      :step="0.01"
      :format-tooltip="asPercent"
    />
  </n-form-item>
</template>

<script lang="ts" setup>
import { NFormItem, NSlider } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useVModel } from '@vueuse/core'

const { t } = useI18n()
const props = defineProps<{ yellowish: number }>()
const emit = defineEmits<{
  (e: 'update:yellowish', value: number): void
}>()

const yellowish = useVModel(props, 'yellowish', emit)
const asPercent = (value: number) => `${Math.round(value * 100)}%`
</script>

<style scoped>
.amount {
  margin-inline-start: 0.6em;
  font-size: 0.9em;
  font-variant-numeric: tabular-nums;
  opacity: 0.8;
}
</style>
