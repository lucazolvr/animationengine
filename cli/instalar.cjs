#!/usr/bin/env node
'use strict'
const { spawnSync } = require('node:child_process')
const { join } = require('node:path')
const args = process.argv.slice(2)
if (args.includes('--help') || args.includes('-h')) {
  console.log('animar-mascote [--project]\nInstala em ~/.agents/skills ou em ./.agents/skills com --project. Requer Python 3.10+ com venv e internet na primeira instalação.')
  process.exit(0)
}
if (args.length && !(args.length === 1 && args[0] === '--project')) {
  console.error('Opção desconhecida. Consulte --help.')
  process.exit(2)
}
const candidates = process.platform === 'win32'
  ? [['py','-3'],['python'],['python3']] : [['python3'],['python']]
for (const [exe,...options] of candidates) {
  const check = spawnSync(exe, [...options,'-I','-c','import sys, venv; sys.exit(sys.version_info < (3,10))'], {stdio:'ignore'})
  if (check.status !== 0) continue
  const run = spawnSync(exe, [...options,'-I',join(__dirname,'instalar.py'),...args], {stdio:'inherit'})
  if (run.error) console.error(run.error.message)
  process.exit(run.status ?? 1)
}
console.error('Instale Python 3.10 ou superior com venv e repita o comando.')
process.exit(1)
