<template>
  <span class="state" :class="`state--${info.type}`">{{ info.label }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { statusInfo } from '@/types'

const props = defineProps<{ value: any; override?: string }>()
const info = computed(() => props.override ? statusInfo(props.override) : statusInfo(props.value))
</script>
