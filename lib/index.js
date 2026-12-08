// dsh-plugin-cadpop · cadpop.com 只读入口与帮助中心工具
import { defineTool } from '@deepseek-ai/dsh-tools'
import {
  DEFAULT_BASE, normalizeBase, buildHelpUrl, extractTitle, parseTemplates, parseCatalog,
} from './core.js'

export const name = 'dsh-plugin-cadpop'
export const inject = ['tools']

const text = (value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
const headers = { 'user-agent': 'dsh-plugin-cadpop/0.1', accept: 'text/html' }

export function apply(ctx, config = {}) {
  const base = normalizeBase(config.baseUrl)

  async function fetchPage(path, signal) {
    const url = base + path
    const r = await fetch(url, { headers, signal, redirect: 'follow' })
    const html = await r.text()
    return { status: r.status, ok: r.ok, url: r.url || url, title: extractTitle(html), html }
  }

  ctx.tools.register(defineTool({
    name: 'cadpop_templates',
    description: '当你想从现成参数化模板开始画法兰、支架、外壳或齿轮时，用它列出模板和帮助页，选一个再进编辑器改参数。',
    parameters: {},
    output: { schema: { type: 'json' }, render: (_a, v) => text(v) },
    isConcurrencySafe: () => true,
    async execute(_args, exec) {
      const page = await fetchPage('/tpl/', exec.signal)
      let templates = parseCatalog(page.html)
      if (!templates.length) {
        const help = await fetchPage('/help/templates/', exec.signal)
        templates = parseTemplates(help.html).map((name) => ({ slug: '', name }))
      }
      return { status: page.status, ok: page.ok, url: page.url, count: templates.length, templates }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'cadpop_help',
    description: '当用户问 CADPOP 怎么用（模板、保存、导出）时，用它打开对应帮助主题。',
    parameters: {
      topic: { type: 'string', required: true, description: '帮助主题 slug，如 templates' },
    },
    output: { schema: { type: 'json' }, render: (_a, v) => text(v) },
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const url = buildHelpUrl(base, args.topic)
      const r = await fetch(url, { headers, signal: exec.signal, redirect: 'follow' })
      const html = await r.text()
      return { status: r.status, ok: r.ok, url: r.url || url, title: extractTitle(html) }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'cadpop_dfm',
    description: '当你有一张 DXF/STEP 想先判断能不能做、大概什么价时，用它打开 DFM 入口上传图纸；价格以页面结果为准，AI 不承诺报价。',
    parameters: {},
    output: { schema: { type: 'json' }, render: (_a, v) => text(v) },
    isConcurrencySafe: () => true,
    async execute() {
      return { url: base + '/dfm/', note: '上传 DXF/STEP 获取可制造性检查与报价；价格以页面结果为准，不由 AI 承诺。' }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'cadpop_app',
    description: '当你要打开、轻量修改或导出 DXF/DWG 图纸时，用它进入在线编辑器；适合临时改图，不替代完整 CAD。',
    parameters: {},
    output: { schema: { type: 'json' }, render: (_a, v) => text(v) },
    isConcurrencySafe: () => true,
    async execute() {
      return { url: base + '/app/', note: '在编辑器里可打开 DXF/DWG、改图、导出；与对话式生成共用同一套模板概念。' }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'cadpop_tools',
    description: '当你需要 DWG 转 DXF、DXF 转 PDF、BOM 导出等图纸工具时，用它打开工具集合页。',
    parameters: {},
    output: { schema: { type: 'json' }, render: (_a, v) => text(v) },
    isConcurrencySafe: () => true,
    async execute(_args, exec) {
      const page = await fetchPage('/tools/', exec.signal)
      return { status: page.status, ok: page.ok, url: page.url, title: page.title }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'cadpop_format',
    description: '当你要了解或校验 CADPOP 自有文件格式 .cprt/.cdrw，或需要 schema 与示例文件时，用它取规范页、schema 列表与零依赖校验库的位置。',
    parameters: {},
    output: { schema: { type: 'json' }, render: (_a, v) => text(v) },
    isConcurrencySafe: () => true,
    async execute() {
      return {
        spec: base + '/format/',
        schemas: ['_defs-v1.json', 'manifest-v1.json', 'geometry-v1.json', 'process-v1.json', 'semantic-v1.json', 'manufacturing.json'].map((n) => base + '/format/schemas/' + n),
        examples: [base + '/format/download/example-box.cprt', base + '/format/download/example-part.cprt'],
        library: base + '/format/download/cadpop-format.js',
        checks: ['L1 字段契约', 'L2 引用完整性', 'L3 工程约束（板厚/孔径/蚀纹斜度/拔模/壁厚比/圆角）', 'L4 AI 溯源（confidence + requires_review）'],
        note: '规范页与 schema 可直接下载；示例 .cprt 用库 read/validate 即可自检。',
      }
    },
  }))
}
