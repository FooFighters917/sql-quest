import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wasmPath = path.join(rootDir, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
const outputPath = path.join(rootDir, 'src', 'engine', 'sql-wasm-base64.js')

const wasmBinary = await readFile(wasmPath)
const base64 = wasmBinary.toString('base64')

const content = [
  '// 本文件由 scripts/build-wasm-base64.mjs 生成，请勿手动修改。',
  '',
  'export const SQL_WASM_BASE64 =',
  `  '${base64}'`,
  '',
].join('\n')

await mkdir(path.dirname(outputPath), { recursive: true })
await writeFile(outputPath, content, 'utf8')

console.log(`[wasm-inline] ${wasmBinary.length} bytes -> ${path.relative(rootDir, outputPath)}`)
