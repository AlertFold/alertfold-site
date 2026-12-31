// Generates plain Markdown copies of every docs page (e.g. /docs.md, /docs/sources.md)
// and dist/llms-full.txt so AI agents can read the documentation without parsing HTML.
import { glob, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://alertfold.com';
const DOCS_DIR = 'src/content/docs/docs';
const FIXED_ORDER = [
  '/docs',
  '/docs/concepts',
  '/docs/routes',
  '/docs/grouping',
  '/docs/messages',
  '/docs/settings',
  '/docs/page',
  '/docs/hardening',
  '/docs/watching',
  '/docs/backups',
  '/docs/problems',
];

function stripQuotes(value) {
  const trimmed = value.trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    try {
      if (trimmed.startsWith('"')) return JSON.parse(trimmed);
    } catch {
      // Fall back to slicing matching quotes.
    }
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatter(raw) {
  const normalized = raw.replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) {
    return { meta: { title: '', description: '', order: 999 }, body: raw };
  }
  const end = normalized.indexOf('\n---\n', 4);
  const endAtEof = end === -1 && normalized.endsWith('\n---') ? normalized.length - 4 : -1;
  const closeIdx = end !== -1 ? end : endAtEof;
  if (closeIdx === -1) {
    return { meta: { title: '', description: '', order: 999 }, body: raw };
  }
  const head = normalized.slice(4, closeIdx);
  const body = end !== -1 ? normalized.slice(end + 5) : '';

  let title = '';
  let description = '';
  let order = 999;
  let inSidebar = false;

  for (const line of head.split('\n')) {
    if (line.startsWith('title:')) {
      title = stripQuotes(line.slice('title:'.length));
      inSidebar = false;
    } else if (line.startsWith('description:')) {
      description = stripQuotes(line.slice('description:'.length));
      inSidebar = false;
    } else if (line.trim() === 'sidebar:') {
      inSidebar = true;
    } else if (inSidebar && (line.startsWith(' ') || line.startsWith('\t'))) {
      const trimmed = line.trim();
      if (trimmed.startsWith('order:')) {
        const parsed = Number(trimmed.slice('order:'.length).trim());
        if (Number.isInteger(parsed)) order = parsed;
      }
    } else if (line && !line.startsWith(' ') && !line.startsWith('\t')) {
      inSidebar = false;
    }
  }

  return { meta: { title, description, order }, body };
}

function routeFromFile(filePath) {
  const rel = path.relative(DOCS_DIR, filePath).split(path.sep).join('/');
  const withoutExt = rel.replace(/\.(md|mdx)$/, '');
  if (withoutExt === 'index') return '/docs';
  if (withoutExt.endsWith('/index')) return `/docs/${withoutExt.slice(0, -'/index'.length)}`;
  return `/docs/${withoutExt}`;
}

function groupRank(route) {
  if (route === '/docs' || route === '/docs/concepts') return 0;
  if (route.startsWith('/docs/sources')) return 1;
  if (route.startsWith('/docs/channels')) return 2;
  if (['/docs/routes', '/docs/grouping', '/docs/messages', '/docs/settings'].includes(route)) return 3;
  return 4;
}

function loadNaturesList(source) {
  const items = [];
  for (const match of source.matchAll(/\[\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/g)) {
    items.push(`- \`${match[1]}\`: ${match[2]} (e.g. ${match[3]})`);
  }
  if (items.length === 0) throw new Error('could not extract natures list from Natures.astro');
  return items.join('\n');
}

function isImportLine(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('import ') || !trimmed.includes(' from ')) return false;
  return trimmed.endsWith("';") || trimmed.endsWith('";') || trimmed.endsWith("'") || trimmed.endsWith('"');
}

function findClosingBackticks(line, startPos, tickLen) {
  let pos = startPos;
  while (pos < line.length) {
    const idx = line.indexOf('`', pos);
    if (idx === -1) return -1;
    let end = idx;
    while (end < line.length && line[end] === '`') end++;
    if (end - idx === tickLen) return end;
    pos = end;
  }
  return -1;
}

function stripHtmlComments(line, state) {
  let result = '';
  let pos = 0;
  while (pos < line.length) {
    if (state.inComment) {
      const endIdx = line.indexOf('-->', pos);
      if (endIdx === -1) return result;
      state.inComment = false;
      pos = endIdx + 3;
      continue;
    }

    const startIdx = line.indexOf('<!--', pos);
    const tickIdx = line.indexOf('`', pos);
    if (tickIdx !== -1 && (startIdx === -1 || tickIdx < startIdx)) {
      let tickEnd = tickIdx;
      while (tickEnd < line.length && line[tickEnd] === '`') tickEnd++;
      const closeEnd = findClosingBackticks(line, tickEnd, tickEnd - tickIdx);
      const copyEnd = closeEnd !== -1 ? closeEnd : tickEnd;
      result += line.slice(pos, copyEnd);
      pos = copyEnd;
      continue;
    }

    if (startIdx === -1) return result + line.slice(pos);
    result += line.slice(pos, startIdx);
    state.inComment = true;
    pos = startIdx + 4;
  }
  return result;
}

function toPlainMarkdown(body, naturesList) {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let fence = null;
  let aside = false;
  const commentState = { inComment: false };

  for (const line of lines) {
    let current = line;
    const wasInComment = commentState.inComment;
    if (wasInComment) {
      current = stripHtmlComments(current, commentState);
      if (!current.trim()) continue;
    }

    const fenceMatch = current.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!fence) fence = marker[0];
      else if (marker[0] === fence) fence = null;
      out.push(aside ? `> ${current}` : current);
      continue;
    }

    if (fence) {
      out.push(aside ? `> ${current}` : current);
      continue;
    }

    // Strip HTML comments (single-line and multi-line) and MDX component imports.
    const hadComment = wasInComment || current.includes('<!--');
    const withoutComment = current.includes('<!--') ? stripHtmlComments(current, commentState) : current;
    if (hadComment && !withoutComment.trim()) continue;
    if (isImportLine(withoutComment)) continue;

    if (withoutComment.trim() === '<Natures />') {
      out.push(naturesList);
      continue;
    }

    const openAside = withoutComment.match(/^:::(note|tip|caution|danger)(?:\[([^\]]+)\])?\s*$/);
    if (openAside) {
      const label = openAside[2] ?? (openAside[1].charAt(0).toUpperCase() + openAside[1].slice(1));
      out.push(`> **${label}**`);
      aside = true;
      continue;
    }
    if (aside && withoutComment.trim() === ':::') {
      aside = false;
      continue;
    }

    // Make root-relative Markdown links/images and HTML image src URLs absolute for standalone readers.
    const absolute = withoutComment
      .replace(/\]\(\/(docs(?:\/[^)\s]*)?)\)/g, `](${SITE}/$1)`)
      .replace(/\ssrc=(["'])\/(docs(?:\/[^"'\s]*)?)\1/g, (_, quote, target) => ` src=${quote}${SITE}/${target}${quote}`);
    out.push(aside ? (absolute ? `> ${absolute}` : '>') : absolute);
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const naturesSource = await readFile('src/components/docs/Natures.astro', 'utf8');
const naturesList = loadNaturesList(naturesSource);

const pages = [];
for await (const file of glob(`${DOCS_DIR}/**/*.{md,mdx}`)) {
  const raw = await readFile(file, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const route = routeFromFile(file);
  const content = toPlainMarkdown(body, naturesList);
  const header = [
    meta.title ? `# ${meta.title}` : '',
    meta.description ? `> ${meta.description}` : '',
    `URL: ${SITE}${route}`,
  ].filter(Boolean).join('\n\n');
  const markdown = `${header}\n\n${content}\n`;
  pages.push({ route, title: meta.title, description: meta.description, order: meta.order, markdown });
}

pages.sort((a, b) => {
  const groupDiff = groupRank(a.route) - groupRank(b.route);
  if (groupDiff !== 0) return groupDiff;
  const fixedA = FIXED_ORDER.indexOf(a.route);
  const fixedB = FIXED_ORDER.indexOf(b.route);
  if (fixedA !== -1 && fixedB !== -1) return fixedA - fixedB;
  if (a.order !== b.order) return a.order - b.order;
  return a.route.localeCompare(b.route);
});

for (const page of pages) {
  const outPath = path.join('dist', `${page.route.slice(1)}.md`);
  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, page.markdown);
}

const llmsIntro = (await readFile('public/llms.txt', 'utf8')).trimEnd();
const indexLines = pages.map((p) => `- [${p.title || p.route}](${SITE}${p.route}.md)${p.description ? `: ${p.description}` : ''}`);
const fullParts = [
  llmsIntro,
  `## Full documentation pages\n\n${indexLines.join('\n')}`,
  ...pages.map((p) => p.markdown.trimEnd()),
];
await writeFile('dist/llms-full.txt', `${fullParts.join('\n\n---\n\n')}\n`);

console.log(`llms: wrote ${pages.length} markdown page(s) and dist/llms-full.txt`);
