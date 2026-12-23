import assert from 'node:assert/strict';
import { readFile, access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { seoPages } from '../src/seoData.js';
import { siteConfig } from '../src/siteConfig.js';

const base = process.argv[2] || '';
const output = process.argv[3];
const failures = [];
const pages = [];
const assets = new Set();
const titles = new Set(), descriptions = new Set();
const check = (ok, message) => { if (!ok) failures.push(message); };
const attr = (tag, key) => tag.match(new RegExp('(?:^|\\s)' + key + '="([^"]*)"'))?.[1];
const metadata = (html, key) => attr((html.match(/<meta\b[^>]*>/g) || []).find(tag => attr(tag, 'name') === key || attr(tag, 'property') === key) || '', 'content');

async function load(route, expected = 200) {
  if (base) {
    const response = await fetch(new URL(route, base));
    check(response.status === expected, `${route}: HTTP ${response.status}, expected ${expected}`);
    return response.text();
  }
  const target = route === '/' ? '/index.html' : route.endsWith('.xml') || route.endsWith('.txt') ? route : route + '.html';
  return readFile(path.resolve('dist', '.' + target), 'utf8');
}

for (let offset = 0; offset < seoPages.length; offset += 5) {
  await Promise.all(seoPages.slice(offset, offset + 5).map(async page => {
    const html = await load(page.path, page.path === '/404' ? 404 : 200);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = metadata(html, 'description');
    check(title && !titles.has(title), `${page.path}: missing/duplicate title`); titles.add(title);
    check(description && !descriptions.has(description), `${page.path}: missing/duplicate description`); descriptions.add(description);
    check((html.match(/<h1(?:\s|>)/g) || []).length === 1, `${page.path}: expected one H1`);
    check(metadata(html, 'og:image')?.startsWith(siteConfig.siteUrl), `${page.path}: missing social image`);
    assets.add(metadata(html, 'og:image'));
    const imageTags = html.match(/<img\b[^>]*>/g) || [];
    for (const img of imageTags) {
      check(attr(img, 'alt') !== undefined, `${page.path}: missing alt text on ${attr(img, 'src')}`);
      if (attr(img, 'src')?.startsWith('/')) assets.add(attr(img, 'src'));
    }
    for (const tag of html.match(/<link\b[^>]*>/g) || []) {
      if (['icon', 'apple-touch-icon'].includes(attr(tag, 'rel'))) assets.add(attr(tag, 'href'));
    }
    check(/class="[^"]*\bfloating-book-circle\b/.test(html), `${page.path}: missing fixed booking CTA`);
    check(html.includes('rm-google-tag-bootstrap') && html.includes('AW-18148785181'), `${page.path}: missing Google measurement tag`);
    check(html.includes('Cookie Settings'), `${page.path}: cookie preferences cannot be reopened`);
    check(html.includes('875 3rd Avenue') && html.includes(siteConfig.phone) && html.includes('mailto:' + siteConfig.email), `${page.path}: missing business contact details`);
    pages.push({path:page.path, title, description, images:imageTags.length, ogImage:metadata(html,'og:image')});
  }));
}
const sitemap = await load('/sitemap.xml');
check((sitemap.match(/<loc>/g) || []).length === seoPages.filter(page => !page.noindex).length, 'sitemap does not include every indexable page');
check(!sitemap.includes('/404'), '404 is in sitemap');
for (const page of seoPages.filter(page => !page.noindex)) check(sitemap.includes(siteConfig.siteUrl + page.path + '</loc>'), 'sitemap missing ' + page.path);
const robots = await load('/robots.txt');
check(robots.includes('Allow: /') && robots.includes('Sitemap: ' + siteConfig.siteUrl + '/sitemap.xml'), 'robots.txt is incorrect');
if (base) {
  const missing = await load('/rm-foundations-missing-page', 404);
  check(missing.includes('Page Not Found') && metadata(missing, 'robots')?.includes('noindex'), 'unknown route does not return a branded noindex 404');
}
for (let offset = 0; offset < assets.size; offset += 8) {
  await Promise.all([...assets].slice(offset, offset + 8).map(async asset => {
    if (!asset) return;
    const url = new URL(asset, siteConfig.siteUrl);
    if (base) {
      const response = await fetch(new URL(url.pathname, base), {method:'HEAD'});
      check(response.status === 200 && response.headers.get('content-type')?.startsWith('image/'), `image unavailable: ${url.pathname} (${response.status})`);
    } else {
      try { await access(path.resolve('dist', '.' + decodeURIComponent(url.pathname))); }
      catch { check(false, 'missing asset: ' + url.pathname); }
    }
  }));
}
const result = {checkedAt:new Date().toISOString(), base:base || 'local production build', pages:pages.sort((a,b)=>a.path.localeCompare(b.path)), imageAssets:assets.size, failures};
if (output) { await mkdir(path.dirname(output), {recursive:true}); await writeFile(output, JSON.stringify(result,null,2)); }
console.log(JSON.stringify({pages:pages.length,imageAssets:assets.size,failures},null,2));
assert.equal(failures.length,0,'Foundation audit failed');
