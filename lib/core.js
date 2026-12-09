// dsh-plugin-cadpop · 纯函数：帮助路径、HTML 标题与模板清单解析
export const DEFAULT_BASE = 'https://www.cadpop.com'

export function normalizeBase(base) {
  const b = (base || DEFAULT_BASE).trim().replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(b)) throw new Error('baseUrl 必须以 http(s):// 开头')
  return b
}

export function slugify(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

export function buildHelpUrl(base, topic) {
  const slug = slugify(topic)
  if (!slug) throw new Error('topic 不能为空')
  return normalizeBase(base) + '/help/' + slug + '/'
}

export function extractTitle(html) {
  const m = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (!m) return ''
  return decodeEntities(m[1]).replace(/\s+/g, ' ').trim().slice(0, 200)
}

export function decodeEntities(s) {
  return String(s)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
}

/** 从 help/templates 页面提取模板清单（<li> 文本） */
export function parseTemplates(html) {
  const out = []
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi
  let m
  while ((m = re.exec(String(html || ''))) !== null) {
    const t = decodeEntities(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
    if (!t || t.length > 120) continue
    if (!/[（(]/.test(t)) continue
    out.push(t)
    if (out.length >= 30) break
  }
  return [...new Set(out)]
}


/** 从 /tpl/ 目录页提取模板（slug + 名称） */
export function parseCatalog(html) {
  const out = []
  const re = /<a[^>]+href="\/tpl\/([a-z0-9-]+)"[^>]*>([\s\S]*?)<\/a>/gi
  let m
  while ((m = re.exec(String(html || ''))) !== null) {
    const slug = m[1]
    const block = m[2]
    const h = block.match(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i)
    const p = block.match(/<p[^>]*>([\s\S]*?)<\/p>/i)
    const clean = (x) => decodeEntities(String(x || '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
    const name = clean(h ? h[1] : block)
    const desc = clean(p ? p[1] : '')
    if (!slug || !name) continue
    if (!out.some((x) => x.slug === slug)) out.push({ slug, name: name.slice(0, 80), desc: desc.slice(0, 160) })
    if (out.length >= 50) break
  }
  return out
}

