import fs from 'node:fs'
import path from 'node:path'

const manifest = JSON.parse(fs.readFileSync('orca-plugin.json', 'utf8'))
const files = []

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue
    const full = path.join(dir, entry.name)
    if (entry.isSymbolicLink()) throw new Error(`symlink not allowed: ${full}`)
    if (entry.isDirectory()) walk(full)
    else files.push(full)
  }
}

walk('.')

const required = [
  manifest.main,
  ...manifest.contributes.panels.map((panel) => panel.entry),
  ...manifest.contributes.customEditors.map((editor) => editor.entry),
  ...manifest.contributes.newFiles
    .map((file) => file.template)
    .filter((template) => typeof template === 'string'),
]
for (const relative of required) {
  const full = path.resolve(relative)
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    throw new Error(`missing or empty entry: ${relative}`)
  }
}

if (files.length > 2000) throw new Error(`too many files: ${files.length}`)
const total = files.reduce((bytes, file) => bytes + fs.statSync(file).size, 0)
if (total > 50 * 1024 * 1024) throw new Error(`plugin too large: ${total} bytes`)
console.log(`plugin package: ${files.length} files, ${total} bytes`)
