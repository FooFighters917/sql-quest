<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { SQLite, sql } from '@codemirror/lang-sql'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, placeholder as placeholderExtension } from '@codemirror/view'
import { basicSetup } from 'codemirror'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  placeholder: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue', 'run'])

const host = ref(null)
const editableCompartment = new Compartment()

let view = null

const editorTheme = EditorView.theme({
  '&': {
    color: 'var(--color-text)',
    backgroundColor: 'transparent',
    fontSize: '0.875rem',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: "'Cascadia Code', 'Fira Code', Consolas, monospace",
    lineHeight: '1.65',
  },
  '.cm-content': {
    padding: '0.6rem 0',
    caretColor: 'hsla(160, 100%, 30%, 1)',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'var(--color-border-hover)',
  },
  '.cm-activeLine': {
    backgroundColor: 'hsla(160, 100%, 37%, 0.06)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'hsla(160, 100%, 37%, 0.22) !important',
  },
  '.cm-tooltip': {
    border: '1px solid var(--color-border-hover)',
    borderRadius: '8px',
    backgroundColor: 'var(--color-background)',
    color: 'var(--color-text)',
  },
  '.cm-tooltip-autocomplete ul li[aria-selected]': {
    backgroundColor: 'hsla(160, 100%, 37%, 0.18)',
    color: 'var(--color-heading)',
  },
})

function buildExtensions(disabled) {
  return [
    basicSetup,
    sql({ dialect: SQLite, upperCaseKeywords: true }),
    editorTheme,
    EditorView.lineWrapping,
    placeholderExtension(props.placeholder),
    keymap.of([
      {
        key: 'Mod-Enter',
        preventDefault: true,
        run: () => {
          emit('run')
          return true
        },
      },
    ]),
    editableCompartment.of(EditorState.readOnly.of(disabled)),
    EditorView.updateListener.of((update) => {
      if (!update.docChanged) return
      emit('update:modelValue', update.state.doc.toString())
    }),
  ]
}

watch(
  () => props.modelValue,
  (value) => {
    if (!view) return
    const current = view.state.doc.toString()
    if (current === value) return
    view.dispatch({
      changes: { from: 0, to: current.length, insert: value || '' },
    })
  },
)

watch(
  () => props.disabled,
  (disabled) => {
    if (!view) return
    view.dispatch({
      effects: editableCompartment.reconfigure(EditorState.readOnly.of(disabled)),
    })
  },
)

onMounted(() => {
  view = new EditorView({
    state: EditorState.create({
      doc: props.modelValue,
      extensions: buildExtensions(props.disabled),
    }),
    parent: host.value,
  })
})

onBeforeUnmount(() => {
  if (view) view.destroy()
  view = null
})

function focus() {
  view?.focus()
}

defineExpose({ focus })
</script>

<template>
  <div ref="host" class="sql-editor" :class="{ 'is-disabled': disabled }"></div>
</template>

<style scoped>
.sql-editor {
  min-height: 15rem;
  max-height: 30rem;
  overflow: auto;
  border: 1px solid var(--color-border-hover);
  border-radius: 10px;
  background: var(--color-background-soft);
}

.sql-editor :deep(.cm-editor) {
  min-height: 15rem;
}

.sql-editor.is-disabled {
  opacity: 0.6;
}
</style>
