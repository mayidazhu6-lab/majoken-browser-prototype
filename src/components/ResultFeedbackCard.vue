<script setup lang="ts">
import type { ResultFeedback } from "../ui/resultFeedback";

defineProps<{ feedback: ResultFeedback; dismissible?: boolean }>();
defineEmits<{ dismiss: [] }>();
const signed = (delta: number) => (delta > 0 ? `+${delta}` : `${delta}`);
</script>
<template>
  <section
    :key="feedback.id"
    class="panel result-feedback"
    role="status"
    aria-live="polite"
    aria-label="結果フィードバック"
  >
    <div class="result-feedback-head">
      <h3>{{ feedback.title }}</h3>
      <button
        v-if="dismissible"
        type="button"
        class="result-feedback-close"
        @click="$emit('dismiss')"
      >
        結果カードを閉じる
      </button>
    </div>
    <p class="result-feedback-label">何が起こったか</p>
    <ul class="result-feedback-happened">
      <li v-for="(line, i) in feedback.happened" :key="i">{{ line }}</li>
    </ul>
    <p class="result-feedback-label">あなたの状態の変化</p>
    <ul class="result-feedback-changes">
      <li
        v-for="(change, i) in feedback.changes"
        :key="i"
        :class="`tone-${change.tone}`"
      >
        <span>{{ change.label }}</span>
        <strong v-if="change.delta">{{ signed(change.delta) }}</strong>
      </li>
    </ul>
    <p class="result-feedback-next">
      <span class="result-feedback-label">次にすること</span>
      {{ feedback.next }}
    </p>
  </section>
</template>
<style scoped>
.result-feedback {
  animation: result-feedback-in 0.35s ease-out;
  border: 2px solid var(--gold);
}
@keyframes result-feedback-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .result-feedback {
    animation: none;
  }
}
.result-feedback-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.result-feedback-head h3 {
  margin: 0;
}
.result-feedback-close {
  min-height: 44px;
  flex: none;
}
.result-feedback-label {
  margin: 12px 0 4px;
  font-size: 13px;
  font-weight: 700;
  color: var(--muted);
}
.result-feedback-happened {
  margin: 0;
  padding-left: 1.2em;
}
.result-feedback-changes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.result-feedback-changes li {
  display: inline-flex;
  gap: 6px;
  align-items: baseline;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--border);
}
.result-feedback-changes .tone-good strong {
  color: var(--mint);
}
.result-feedback-changes .tone-bad strong {
  color: var(--pink);
}
.result-feedback-changes .tone-neutral strong {
  color: var(--muted);
}
.result-feedback-next {
  margin: 12px 0 0;
  font-weight: 700;
}
.result-feedback-next .result-feedback-label {
  display: block;
  margin: 0 0 4px;
}
</style>
