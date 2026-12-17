<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { SQLite, sql } from '@codemirror/lang-sql'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, placeholder as placeholderExtension } from '@codemirror/view'
import { tags } from '@lezer/highlight'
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
  fill: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'run'])

const host = ref(null)
const editableCompartment = new Compartment()

let view = null

/** 语法高亮使用主题令牌，浅色与深色下自动跟随 */
const sqlHighlightStyle = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword], color: 'var(--syn-keyword)', fontWeight: '600' },
  { tag: [tags.typeName, tags.standard(tags.name)], color: 'var(--syn-type)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--syn-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syn-number)' },
  { tag: [tags.lineComment, tags.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [tags.operator, tags.punctuation, tags.paren, tags.squareBracket], color: 'var(--syn-operator)' },
  { tag: tags.name, color: 'var(--text-1)' },
])

const editorTheme = EditorView.theme({
  '&': {
    color: 'var(--text-1)',
    backgroundColor: 'transparent',
    fontSize: '13.5px',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.7',
  },
  '.cm-content': {
    padding: '12px 0',
    caretColor: 'var(--primary)',
  },
  '.cm-line': {
    padding: '0 14px',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    borderRight: '1px solid var(--border)',
    color: 'var(--text-3)',
    fontSize: '12px',
  },
  '.cm-activeLine': {
    backgroundColor: 'var(--bg-subtle)',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--text-2)',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'var(--bg-active) !important',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--primary)',
  },
  '.cm-matchingBracket': {
    backgroundColor: 'var(--bg-active)',
    outline: '1px solid var(--border-strong)',
  },
  '.cm-placeholder': {
    color: 'var(--text-3)',
  },
  '.cm-tooltip': {
    border: '1px solid var(--border)',
    borderRadius: '10px',
    backgroundColor: 'var(--bg-card)',
    color: 'var(--text-1)',
    boxShadow: 'var(--shadow-pop)',
    overflow: 'hidden',
  },
  '.cm-tooltip-autocomplete ul li[aria-selected]': {
    backgroundColor: 'var(--bg-hover)',
    color: 'var(--text-1)',
  },
})

function buildExtensions(disabled) {
  return [
    basicSetup,
    sql({ dialect: SQLite, upperCaseKeywords: true }),
    syntaxHighlighting(sqlHighlightStyle),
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
  <div ref="host" class="sql-editor" :class="{ 'is-disabled': disabled, 'is-fill': fill }"></div>
</template>

<style scoped>
.sql-editor {
  min-height: 13rem;
  max-height: 26rem;
  overflow: auto;
  border-radius: var(--radius-inner);
  background: var(--bg-subtle);
  transition:
    border-color var(--dur-fast) var(--ease),
    box-shadow var(--dur-fast) var(--ease),
    opacity var(--dur-fast) var(--ease);
}

.sql-editor:focus-within {
  box-shadow: var(--focus-ring);
}

.sql-editor :deep(.cm-editor) {
  min-height: 13rem;
}

.sql-editor.is-fill {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
  overflow: hidden;
}

.sql-editor.is-fill :deep(.cm-editor) {
  height: 100%;
  min-height: 0;
}

.sql-editor.is-disabled {
  opacity: 0.6;
}
</style>
