/* ==========================================================
   소식 페이지 만들기 (통인익스프레스 강남 포장이사 안내 페이지)
   실행: homepage 폴더에서  node build_site.js
   결과: dist 폴더 (Netlify가 이 폴더를 공개합니다)

   하는 일
   1. content/posts 의 .md 글을 읽어 소식 목록(news.html)과 글 페이지(news/글이름.html)를 만듭니다.
      draft: true 인 글은 만들지 않습니다.
   2. 지금 있는 페이지·이미지·robots.txt·sitemap.xml·admin 을 dist 로 복사합니다. (원본은 건드리지 않음)
      복사할 때만 상단 메뉴·휴대폰 메뉴·푸터 사이트맵에 '소식' 링크를 넣습니다.
   3. sitemap.xml 에 첫 페이지, 소식 목록, 모든 글 주소를 넣습니다.

   티스토리 최신 글: 아래 TISTORY_URL 에 블로그 주소를 넣으면 소식 페이지와 첫 페이지 소식 코너에 나와요.
   (티스토리는 2024년 2월 글쓰기 API를 종료해서, 홈페이지 → 티스토리 자동 발행은 할 수 없어요. 읽어 오기만 됩니다.)

   공개 주소 바꾸는 곳: 아래 SITE_URL 한 곳만 바꾸면 됩니다.
   (Netlify에서 빌드하면 Netlify가 알려 주는 주소(URL)를 자동으로 씁니다.)
   ========================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

/* ---- 여기만 바꾸면 됩니다 ---- */
const SITE_URL = (process.env.SITE_URL || process.env.URL || '').replace(/\/+$/, ''); // 예) 'https://tongin-gangnam.netlify.app'
const SITE_NAME = '통인익스프레스 강남 포장이사 안내';
const PUBLISHER = '통인익스프레스';
const NOINDEX = false; // 사내 매뉴얼·교육 페이지라면 true (검색 제외 + sitemap 만들지 않음)
// 티스토리 블로그 주소 (블로그를 만든 뒤 채우면 소식 페이지와 첫 페이지 소식 코너에 최신 글이 나와요)
const TISTORY_URL = (process.env.TISTORY_URL || '').replace(/\/+$/, ''); // 예) 'https://tongin-gangnam.tistory.com'
const TISTORY_COUNT = 4; // 보여 줄 최신 글 수
/* ------------------------------ */

const ROOT = __dirname;
const POSTS_DIR = path.join(ROOT, 'content', 'posts');
const DIST = path.join(ROOT, 'dist');
const SKIP = new Set(['dist', 'content', 'node_modules', '.git', '.github', 'build_site.js', 'netlify.toml', 'news.css.map']);

/* ---------- 티스토리 최신 글 가져오기 (블로그의 RSS 주소: 블로그주소/rss) ---------- */
// 빌드할 때 한 번 가져와 content/tistory.json 에 저장해 두고, 다음에 못 가져오면 저장해 둔 것을 씀
function loadTistory() {
  if (!TISTORY_URL) return [];
  const cache = path.join(ROOT, 'content', 'tistory.json');
  try {
    const script = `fetch(${JSON.stringify(TISTORY_URL + '/rss')},{signal:AbortSignal.timeout(10000)}).then(r=>{if(!r.ok)throw new Error(r.status);return r.text()}).then(t=>process.stdout.write(t)).catch(e=>{process.stderr.write(String(e));process.exit(1)})`;
    const xml = require('child_process').execFileSync(process.execPath, ['-e', script], { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] });
    const pick = (block, tag) => {
      const m = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
      return m ? m[1].trim() : '';
    };
    const items = (xml.match(/<item>[\s\S]*?<\/item>/g) || []).slice(0, TISTORY_COUNT).map(b => {
      const d = new Date(pick(b, 'pubDate'));
      return {
        title: pick(b, 'title'),
        link: pick(b, 'link'),
        date: isNaN(d) ? '' : d.toISOString().slice(0, 10),
        summary: pick(b, 'description').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
      };
    }).filter(i => i.title && /^https?:\/\//.test(i.link));
    fs.mkdirSync(path.dirname(cache), { recursive: true });
    fs.writeFileSync(cache, JSON.stringify(items, null, 2));
    console.log(`  티스토리 최신 글 ${items.length}개를 가져왔어요.`);
    return items;
  } catch (e) {
    console.log('  티스토리 글을 가져오지 못했어요. 저장해 둔 목록을 씁니다.');
    try { return JSON.parse(fs.readFileSync(cache, 'utf8')); } catch (_) { return []; }
  }
}
const tistory = loadTistory();
function tistoryBlock(prefixForHeading) {
  if (!tistory.length) return '';
  return `
      <div class="tistory">
        <div class="tistory-head">
          <h${prefixForHeading} class="tistory-title">티스토리 블로그 최신 글</h${prefixForHeading}>
          <a class="tistory-all" href="${esc(TISTORY_URL)}" target="_blank" rel="noopener">블로그 바로가기 →</a>
        </div>
        <ul class="tistory-list">${tistory.map(i => `
          <li><a href="${esc(i.link)}" target="_blank" rel="noopener"><span class="tistory-item-title">${esc(i.title)}</span>${i.date ? `<time datetime="${i.date}">${fmtDate(i.date)}</time>` : ''}</a></li>`).join('')}
        </ul>
      </div>`;
}

/* ---------- 작은 도구들 ---------- */
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = p => (SITE_URL ? SITE_URL : '') + '/' + p.replace(/^\/+/, '');
const absOrNull = p => (SITE_URL ? SITE_URL + '/' + p.replace(/^\/+/, '') : null);
function rmrf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }
function copyDir(src, dst, filter) {
  fs.mkdirSync(dst, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    if (filter && !filter(name)) continue;
    const s = path.join(src, name), d = path.join(dst, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}
function fmtDate(d) {
  const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}년 ${parseInt(m[2], 10)}월 ${parseInt(m[3], 10)}일` : '';
}
function isoDay(d) { const m = String(d || '').match(/^\d{4}-\d{2}-\d{2}/); return m ? m[0] : ''; }

/* ---------- 글 맨 위 정보(front matter) 읽기 ---------- */
function parseFrontMatter(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
    else if (v === 'true') v = true;
    else if (v === 'false') v = false;
    data[kv[1]] = v;
  }
  return { data, body: m[2] };
}

/* ---------- 마크다운 → HTML (필요한 만큼만) ---------- */
function inline(s) {
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img src="${fixSrc(src)}" alt="${alt}" loading="lazy">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
    const ext = /^https?:/.test(href);
    return `<a href="${href}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  });
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}
let currentPrefix = '';
function fixSrc(src) {
  if (/^(https?:|data:)/.test(src)) return src;
  return currentPrefix + src.replace(/^\/+/, '');
}
// 글쓰기방 글의 메모 줄([이미지 N: …], [확인 필요: …], [여기에 입력: …], [내 경험 입력: …])은 화면에 보이지 않게 숨김
const NOTE_RE = /^\[(이미지\s*\d+|확인 필요|여기에 입력|내 경험 입력)\s*:.*\]\s*$/;
function markdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (NOTE_RE.test(line.trim())) { out.push(`<!-- 메모(화면에 안 보임): ${esc(line.trim()).replace(/--/g, '—')} -->`); i++; continue; }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      const lv = Math.min(4, Math.max(2, m[1].length)); // 글 안 제목은 h2부터 (h1은 글 제목 하나)
      out.push(`<h${lv}>${inline(m[2])}</h${lv}>`); i++; continue;
    }
    if (/^(-{3,}|\*{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      out.push(`<blockquote><p>${inline(buf.join(' '))}</p></blockquote>`); continue;
    }
    if (/^\s*[-*·]\s+/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*[-*·]\s+/.test(lines[i])) { buf.push(`<li>${inline(lines[i].replace(/^\s*[-*·]\s+/, ''))}</li>`); i++; }
      out.push(`<ul>${buf.join('')}</ul>`); continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { buf.push(`<li>${inline(lines[i].replace(/^\s*\d+[.)]\s+/, ''))}</li>`); i++; }
      out.push(`<ol>${buf.join('')}</ol>`); continue;
    }
    if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const head = cells(line); i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    // 문단: 다음 빈 줄까지 (네이버식 "■ 소제목" 줄은 소제목으로)
    if ((m = line.match(/^■\s*(.*)$/))) { out.push(`<h2>${inline(m[1])}</h2>`); i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|>|\s*[-*·]\s|\s*\d+[.)]\s|\||■|-{3,}\s*$)/.test(lines[i]) && !NOTE_RE.test(lines[i].trim())) { buf.push(lines[i]); i++; }
    if (!buf.length) { buf.push(lines[i]); i++; }
    out.push(`<p>${buf.map(inline).join('<br>')}</p>`);
  }
  return out.join('\n');
}

/* ---------- 지금 웹페이지에서 머리(메뉴)·꼬리(푸터) 가져오기 ---------- */
const indexSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
function addNewsLink(html) {
  if (html.includes('@@NEWS@@') || /href="[^"]*news\.html"/.test(html)) return html;
  html = html.replace(/(<nav class="nav"[\s\S]*?)(<a class="btn)/, '$1<a href="@@NEWS@@">소식</a>\n      $2');
  html = html.replace(/(<nav class="mobile-menu"[\s\S]*?)(\s*<\/ul>)/, '$1\n      <li><a href="@@NEWS@@">소식</a></li>$2');
  html = html.replace(/(<ul class="foot-links foot-links--2col">[\s\S]*?)(\s*<\/ul>)/, '$1\n          <li><a href="@@NEWS@@">소식</a></li>$2');
  return html;
}
const indexWithNews = addNewsLink(indexSrc);
const top = indexWithNews.slice(indexWithNews.indexOf('<body>') + 6, indexWithNews.indexOf('<main id="main">'));
const bottomRaw = indexWithNews.slice(indexWithNews.indexOf('</main>') + 7, indexWithNews.indexOf('</body>'));
const bottom = bottomRaw.replace(/<script[^>]*><\/script>\s*/g, '');

function chrome(part, prefix) {
  return part
    .replace(/(<a\b[^>]*?\shref=")#/g, `$1${prefix}index.html#`)
    .replace(`href="${prefix}index.html#main"`, 'href="#main"')
    .replace(/(\ssrc=")images\//g, `$1${prefix}images/`)
    .replace(/(<a\b[^>]*?\shref=")news\.html"/g, `$1${prefix}news.html"`)
    .replace(/@@NEWS@@/g, `${prefix}news.html`);
}

/* 만든 페이지를 dist 와 homepage 폴더(원본) 두 곳에 저장 — 원본 index.html 에서도 소식 링크가 작동하도록 */
function writeOut(rel, html) {
  for (const base of [DIST, ROOT]) {
    const file = path.join(base, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
  }
}

function head({ title, description, canonicalPath, prefix, ogType, image, jsonld }) {
  const canonical = SITE_URL ? abs(canonicalPath) : '/' + canonicalPath;
  const ogImage = image ? absOrNull(image.replace(/^\/+/, '')) : null;
  return `<!doctype html>
<html lang="ko" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${NOINDEX ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${ogType}">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">\n` : ''}<meta name="theme-color" content="#ffffff">
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="${prefix}style.css">
<link rel="stylesheet" href="${prefix}news.css">
<script>document.documentElement.classList.remove('no-js');</script>
${jsonld ? `<script type="application/ld+json">\n${JSON.stringify(jsonld, null, 2).replace(/</g, '\\u003c')}\n</script>\n` : ''}</head>
<body class="subpage">`;
}
function foot(prefix) {
  return `<script src="${prefix}script.js" defer></script>\n</body>\n</html>\n`;
}

/* ---------- 글 읽기 ---------- */
const posts = [];
if (fs.existsSync(POSTS_DIR)) {
  for (const file of fs.readdirSync(POSTS_DIR)) {
    if (!file.endsWith('.md')) continue;
    const { data, body } = parseFrontMatter(fs.readFileSync(path.join(POSTS_DIR, file), 'utf8'));
    if (data.draft === true || data.draft === 'true') { console.log('  임시저장(안 보임):', file); continue; }
    if (!data.title) { console.log('  제목(title)이 없어 건너뜀:', file); continue; }
    const slug = file.replace(/\.md$/, '').trim().replace(/\s+/g, '-');
    posts.push({ slug, file, title: String(data.title), date: String(data.date || ''), category: String(data.category || ''),
      summary: String(data.summary || ''), image: String(data.image || '').trim(), body });
  }
}
posts.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));

/* ---------- dist 새로 만들기 + 복사 ---------- */
rmrf(DIST);
copyDir(ROOT, DIST, name => !SKIP.has(name));
/* 첫 페이지(dist/index.html)에 '소식' 코너 넣기: 최신 글 3개 (자주 묻는 질문 바로 앞) */
function homeNewsCorner() {
  if (!posts.length) return '';
  return `  <!-- ===================== 소식 코너 (build_site.js가 자동으로 넣음) ===================== -->
  <section class="section" id="news" aria-labelledby="news-title">
    <div class="container">
      <div class="head news-head">
        <p class="over">소식</p>
        <h2 class="h2" id="news-title">강남 포장이사 <span class="em">소식</span></h2>
        <p class="lead">이사 준비 정보와 안내를 모아 두었어요.</p>
      </div>
      <ul class="news-grid">${posts.slice(0, 3).map(p => newsCard(p, '')).join('')}
      </ul>
      <p class="news-more"><a class="btn btn-ghost" href="news.html">소식 전체 보기</a></p>${tistoryBlock(3)}
    </div>
  </section>

`;
}
let homeHtml = indexWithNews.replace(/@@NEWS@@/g, 'news.html');
if (!homeHtml.includes('href="news.css"')) {
  homeHtml = homeHtml.replace('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="news.css">');
}
const CORNER_RE = /(<!-- 소식 코너 시작[^>]*-->)[\s\S]*?(\s*<!-- 소식 코너 끝 -->)/;
if (CORNER_RE.test(homeHtml)) {
  // 원본 index.html 의 표시 사이를 최신 글로 채우고, 원본에도 저장
  homeHtml = homeHtml.replace(CORNER_RE, (_, a, b) => a + '\n' + homeNewsCorner().replace(/\s+$/, '') + b);
  if (homeHtml !== indexSrc) fs.writeFileSync(path.join(ROOT, 'index.html'), homeHtml);
} else {
  homeHtml = homeHtml.replace(/(  <!-- =+ 자주 묻는 질문 =+ -->)/, homeNewsCorner() + '$1');
}
fs.writeFileSync(path.join(DIST, 'index.html'), homeHtml);
rmrf(path.join(ROOT, 'news')); // 지운 글이 원본 폴더에 남지 않도록

/* ---------- 글 카드 이미지 ---------- */
function cardMedia(p, prefix) {
  if (p.image) {
    const src = /^https?:/.test(p.image) ? p.image : prefix + p.image.replace(/^\/+/, '');
    return `<div class="news-thumb"><img src="${esc(src)}" alt="" loading="lazy" onerror="this.parentElement.classList.add('is-empty')"><span class="news-ph" aria-hidden="true">통인익스프레스</span></div>`;
  }
  return `<div class="news-thumb is-empty"><span class="news-ph" aria-hidden="true">통인익스프레스</span></div>`;
}

/* ---------- 글 카드 하나 ---------- */
function newsCard(p, prefix, headingTag) {
  const h = headingTag || 'h3';
  return `
        <li>
          <a class="news-card" href="${prefix}news/${encodeURIComponent(p.slug)}.html">
            ${cardMedia(p, prefix)}
            <div class="news-card__body">
              <p class="news-meta">${p.category ? `<span class="news-cat">${esc(p.category)}</span>` : ''}${p.date ? `<time datetime="${isoDay(p.date)}">${fmtDate(p.date)}</time>` : ''}</p>
              <${h} class="news-card__title">${esc(p.title)}</${h}>
              ${p.summary ? `<p class="news-card__sum">${esc(p.summary)}</p>` : ''}
            </div>
          </a>
        </li>`;
}

/* ---------- 소식 목록 (news.html) ---------- */
{
  const prefix = '';
  const cards = posts.map(p => newsCard(p, prefix, 'h2')).join('');
  const html = head({
    title: `소식 | ${SITE_NAME}`,
    description: '통인익스프레스 강남 포장이사 안내 페이지의 소식과 이사 준비 정보를 모았습니다.',
    canonicalPath: 'news.html', prefix, ogType: 'website', image: '', jsonld: null
  }) + chrome(top, prefix) + `
<main id="main" class="page">
  <section class="page-top">
    <div class="container">
      <nav class="crumbs" aria-label="현재 위치"><a href="index.html">홈</a><span aria-hidden="true">›</span><span aria-current="page">소식</span></nav>
      <p class="over">소식</p>
      <h1 class="page-title">강남 포장이사 소식</h1>
      <p class="lead">이사 준비 정보와 안내를 모아 두었어요.</p>
    </div>
  </section>
  <section class="section news-list-section">
    <div class="container">
      ${posts.length ? `<ul class="news-grid">${cards}\n      </ul>` : '<p class="news-empty">아직 올라온 소식이 없어요.</p>'}${tistoryBlock(2)}
    </div>
  </section>
</main>
` + chrome(bottom, prefix) + foot(prefix);
  writeOut('news.html', html);
}

/* ---------- 글 페이지 (news/글이름.html) ---------- */
fs.mkdirSync(path.join(DIST, 'news'), { recursive: true });
for (const p of posts) {
  const prefix = '../';
  currentPrefix = prefix;
  const pagePath = `news/${encodeURIComponent(p.slug)}.html`;
  const jsonld = { '@context': 'https://schema.org', '@type': 'Article', headline: p.title };
  if (isoDay(p.date)) jsonld.datePublished = p.date;
  if (p.summary) jsonld.description = p.summary;
  if (p.image) jsonld.image = /^https?:/.test(p.image) ? p.image : abs(p.image.replace(/^\/+/, ''));
  jsonld.publisher = { '@type': 'Organization', name: PUBLISHER };
  const heroImg = p.image ? `<figure class="post-cover"><img src="${esc(/^https?:/.test(p.image) ? p.image : prefix + p.image.replace(/^\/+/, ''))}" alt="${esc(p.title)} 대표 이미지"></figure>` : '';
  const html = head({
    title: `${p.title} | ${SITE_NAME}`,
    description: p.summary || p.title,
    canonicalPath: pagePath, prefix, ogType: 'article', image: p.image, jsonld
  }) + chrome(top, prefix) + `
<main id="main" class="page">
  <article class="post">
    <header class="page-top">
      <div class="container post-container">
        <nav class="crumbs" aria-label="현재 위치"><a href="${prefix}index.html">홈</a><span aria-hidden="true">›</span><a href="${prefix}news.html">소식</a><span aria-hidden="true">›</span><span aria-current="page">${esc(p.title)}</span></nav>
        <p class="news-meta">${p.category ? `<span class="news-cat">${esc(p.category)}</span>` : ''}${p.date ? `<time datetime="${isoDay(p.date)}">${fmtDate(p.date)}</time>` : ''}</p>
        <h1 class="page-title">${esc(p.title)}</h1>
        ${p.summary && !p.body.replace(/^\s+/, '').startsWith(p.summary.slice(0, 20)) ? `<p class="lead">${esc(p.summary)}</p>` : ''}
      </div>
    </header>
    <div class="container post-container">
      ${heroImg}
      <div class="post-body">
${markdown(p.body)}
      </div>
      <footer class="post-foot">
        <p class="post-foot__title">강남 가족 포장이사, 견적이 궁금하다면</p>
        <div class="post-foot__btns">
          <a class="btn btn-primary" href="${prefix}index.html#request">견적 문의하기</a>
          <a class="btn btn-ghost" href="tel:18990123">전화 상담 1899-0123</a>
        </div>
        <p class="post-foot__links"><a href="${prefix}news.html">← 소식 목록</a><a href="${prefix}index.html">강남 포장이사 안내 첫 화면으로</a></p>
      </footer>
    </div>
  </article>
</main>
` + chrome(bottom, prefix) + foot(prefix);
  writeOut(path.join('news', `${p.slug}.html`), html);
}

/* ---------- robots.txt · sitemap.xml ---------- */
if (NOINDEX) {
  fs.writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  rmrf(path.join(DIST, 'sitemap.xml'));
} else {
  const base = SITE_URL || '[배포 후 입력]';
  const urls = [
    { loc: `${base}/`, lastmod: '' },
    { loc: `${base}/news.html`, lastmod: posts[0] ? isoDay(posts[0].date) : '' },
    ...posts.map(p => ({ loc: `${base}/news/${encodeURIComponent(p.slug)}.html`, lastmod: isoDay(p.date) }))
  ];
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'),
`<?xml version="1.0" encoding="UTF-8"?>
${SITE_URL ? '' : '<!-- [배포 후 입력] build_site.js 맨 위 SITE_URL을 채우면 아래 주소가 자동으로 바뀝니다. -->\n'}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url>\n    <loc>${esc(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n  </url>`).join('\n')}
</urlset>
`);
  fs.writeFileSync(path.join(DIST, 'robots.txt'),
`User-agent: *
Allow: /
# 글쓰기(관리자) 화면은 검색에 나오지 않게
Disallow: /admin/

Sitemap: ${base}/sitemap.xml
`);
}

/* ---------- rss.xml (네이버 서치어드바이저 RSS 제출용) ---------- */
// 공개 주소를 알 때만 만듦. 글 본문의 숨긴 메모(<!-- -->)는 넣지 않음
rmrf(path.join(DIST, 'rss.xml'));
if (SITE_URL && !NOINDEX) {
  const cdata = h => '<![CDATA[' + h.replace(/]]>/g, ']]]]><![CDATA[>') + ']]>';
  const rssDate = d => (isoDay(d) ? new Date(isoDay(d) + 'T00:00:00Z').toUTCString().replace('00:00:00 GMT', '09:00:00 +0900') : '');
  currentPrefix = SITE_URL + '/';
  const items = posts.slice(0, 50).map(p => {
    const link = esc(abs('news/' + encodeURIComponent(p.slug) + '.html'));
    const html = markdown(p.body).replace(/<!--[\s\S]*?-->\n?/g, '').replace(/href="\/(?!\/)/g, 'href="' + SITE_URL + '/');
    return '    <item>\n      <title>' + esc(p.title) + '</title>\n      <link>' + link + '</link>\n      <guid isPermaLink="true">' + link + '</guid>\n' +
      (rssDate(p.date) ? '      <pubDate>' + rssDate(p.date) + '</pubDate>\n' : '') +
      '      <description>' + cdata(html) + '</description>\n    </item>';
  });
  fs.writeFileSync(path.join(DIST, 'rss.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>' + esc(SITE_NAME) + '</title>\n    <link>' + esc(SITE_URL) + '/</link>\n' +
    '    <atom:link href="' + esc(abs('rss.xml')) + '" rel="self" type="application/rss+xml"/>\n    <description>' + esc(PUBLISHER + ' 강남 포장이사 소식') + '</description>\n    <language>ko</language>\n' +
    items.join('\n') + '\n  </channel>\n</rss>\n');
}

console.log(`완료: 소식 글 ${posts.length}개 → dist/news.html, dist/news/*.html`);
if (!SITE_URL) console.log('알림: 공개 주소(SITE_URL)가 아직 없어 sitemap·robots에 [배포 후 입력]이 들어갔어요.');
