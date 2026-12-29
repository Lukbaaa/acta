<script setup lang="ts">
defineProps<{
  label: string
  modelValue: string | number | null | undefined
  kind?: "input" | "textarea" | "select"
  type?: string
  placeholder?: string
  options?: { value: string; label: string }[]
}>()
defineEmits<{ "update:modelValue": [value: string] }>()
</script>

<template>
  <label class="field">
    <span class="field-label">{{ label }}</span>
    <textarea
      v-if="kind === 'textarea'"
      class="textarea"
      :value="modelValue ?? ''"
      :placeholder="placeholder"
      @input="$emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    />
    <select
      v-else-if="kind === 'select'"
      class="select"
      :value="modelValue ?? ''"
      @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
    >
      <option v-for="option in options" :key="option.value" :value="option.value">
        {{ option.label }}
      </option>
    </select>
    <input
      v-else
      class="input"
      :type="type ?? 'text'"
      :value="modelValue ?? ''"
      :placeholder="placeholder"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
  </label>
</template>
