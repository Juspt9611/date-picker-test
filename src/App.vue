<script setup lang="ts">
import { ref } from 'vue';
import DatePicker from '@/components/DatePicker.vue';

const date = ref<string | null>(null);
</script>

<template>
  <main class="demo">
    <h1 class="demo__title">Headless Date Picker</h1>

    <section class="demo__section">
      <label class="demo__label" for="demo-picker">Select a date</label>
      <DatePicker id="demo-picker" v-model="date" locale="es-MX" />
      <p class="demo__output">
        Selected: <code>{{ date ?? 'none' }}</code>
      </p>
    </section>
  </main>
</template>

<style scoped>
.demo {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4rem 1rem;
  min-height: 100vh;
}

.demo__title {
  font-size: 1.5rem;
  font-weight: 700;
  margin-bottom: 2.5rem;
  color: var(--color-heading);
}

.demo__section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  max-width: 22rem;
}

.demo__label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-text);
}

.demo__output {
  font-size: 0.875rem;
  color: var(--color-text);
  opacity: 0.7;
}

.demo__output code {
  font-family: monospace;
  background: var(--color-background-mute);
  padding: 0.125rem 0.375rem;
  border-radius: 0.25rem;
}
</style>
