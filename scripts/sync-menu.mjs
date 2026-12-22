#!/usr/bin/env node
/**
 * Fetches all available menu items from Sanity (or falls back to scripts/seed-menu.ndjson
 * when --seed is passed or PROJECT_ID is still unconfigured) and pre-renders them into
 * public/menu.html (Mobirise-styled HTML + Schema.org Menu JSON-LD) so search engines,
 * bots, and no-JS visitors can read the full menu immediately.
 *
 * Usage:
 *   node scripts/sync-menu.mjs           # fetch from Sanity production dataset
 *   node scripts/sync-menu.mjs --seed    # render from local scripts/seed-menu.ndjson
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MENU_PATH = path.join(ROOT, 'public', 'menu.html');
const SEED_PATH = path.join(ROOT, 'scripts', 'seed-menu.ndjson');
const SITEMAP_PATH = path.join(ROOT, 'public', 'sitemap.xml');

const PROJECT_ID = process.env.SANITY_PROJECT_ID || 'if5bi3k8';
const DATASET = process.env.SANITY_DATASET || 'production';
const QUERY = '*[_type == "menuItem" && isAvailable == true] | order(name asc){_id, name, price, category, description}';
const API_URL = `https://${PROJECT_ID}.api.sanity.io/v2021-10-21/data/query/${DATASET}?query=${encodeURIComponent(QUERY)}`;

const CATEGORIES = [
  ['deepfried', 'Deep Fried', ''],
  ['shellfish', 'Shell Fish', ''],
  ['chips', 'Chips', ''],
  ['desserts', 'Desserts', ''],
  ['freshfish', 'Fresh Fillets', ''],
  ['dinners', 'Dinners', 'Served with chips, coleslaw and tartare sauce'],
  ['burgers', 'Gourmet Burgers', 'Served with salad, onion and sauce to suit'],
  ['packs', 'Family Packs', ''],
];

const LABELS = Object.fromEntries(CATEGORIES.map(([slug, label]) => [slug, label]));
const SUBTITLES = Object.fromEntries(CATEGORIES.map(([slug, , sub]) => [slug, sub]));
const ORDER = Object.fromEntries(CATEGORIES.map(([slug], i) => [slug, i]));

function catLabel(slug) {
  if (!slug) return 'Other';
  if (LABELS[slug]) return LABELS[slug];
  return String(slug)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function replaceBlock(source, name, content) {
  const start = `<!-- ${name}:START -->`;
  const end = `<!-- ${name}:END -->`;
  const startIdx = source.indexOf(start);
  const endIdx = source.indexOf(end);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Missing markers ${start} ... ${end} in ${MENU_PATH}`);
  }
  return source.slice(0, startIdx + start.length) + '\n' + content + '\n' + source.slice(endIdx);
}

async function loadItems() {
  const useSeed = process.argv.includes('--seed');
  if (useSeed) {
    const lines = fs.readFileSync(SEED_PATH, 'utf8').split(/\r?\n/).filter(Boolean);
    return lines
      .map((line) => JSON.parse(line))
      .filter((item) => item.isAvailable !== false);
  }
  if (!PROJECT_ID || PROJECT_ID === 'YOUR_PROJECT_ID') {
    throw new Error('Set SANITY_PROJECT_ID (or update PROJECT_ID in scripts/sync-menu.mjs) first, or run with --seed.');
  }
  const res = await fetch(API_URL, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Sanity query failed: HTTP ${res.status}`);
  const data = await res.json();
  return Array.isArray(data.result) ? data.result : [];
}

async function main() {
  const items = await loadItems();
  if (!items.length) throw new Error('Returned 0 menu items; refusing to overwrite static menu.');

  const groups = new Map();
  for (const item of items) {
    const slug = item.category || 'other';
    if (!groups.has(slug)) groups.set(slug, []);
    groups.get(slug).push(item);
  }

  // Keep alphabetical order within each category, matching Sanity query order
  for (const list of groups.values()) {
    list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }

  const slugs = [...groups.keys()].sort((a, b) => {
    const ia = a in ORDER ? ORDER[a] : 999;
    const ib = b in ORDER ? ORDER[b] : 999;
    if (ia !== ib) return ia - ib;
    return catLabel(a).localeCompare(catLabel(b));
  });

  // 1. Category chips HTML
  const catsHtml = slugs
    .map((slug) => `      <a href="#cat-${escHtml(slug)}">${escHtml(catLabel(slug))}</a>`)
    .join('\n');

  // 2. Semantic Mobirise-compatible menu sections HTML
  const sectionsHtml = slugs
    .map((slug) => {
      const label = catLabel(slug);
      const subtitle = SUBTITLES[slug] || '';
      const subHtml = subtitle
        ? `\n            <p class="otaki-cat-subtitle mbr-fonts-style display-7">${escHtml(subtitle)}</p>`
        : '';
      const rows = groups
        .get(slug)
        .map((i) => {
          const name = escHtml(i.name);
          const hasPrice = typeof i.price === 'number';
          const priceStr = hasPrice ? `$${i.price.toFixed(2)}` : '';
          const priceHtml = hasPrice
            ? `<div class="otaki-item-right"><p class="mbr-text card-title cost mbr-fonts-style m-0 display-5">${priceStr}</p><button class="otaki-add" type="button" aria-label="Add ${name} to order">+</button></div>`
            : '';
          const desc = i.description
            ? `<div class="bottom-line"><p class="mbr-text mbr-fonts-style display-7">${escHtml(i.description)}</p></div>`
            : '';
          const dataAttrs = hasPrice
            ? ` data-id="${escHtml(i._id)}" data-name="${name}" data-price="${i.price}" data-category="${escHtml(slug)}"`
            : '';
          return `            <div class="otaki-item"${dataAttrs}><div class="card-wrapper"><div class="card-box"><div class="top-line"><h4 class="card-title mbr-fonts-style display-5">${name}</h4>${priceHtml}</div>${desc}</div></div></div>`;
        })
        .join('\n');
      return `          <section class="otaki-cat" id="cat-${escHtml(slug)}">\n            <h3 class="otaki-cat-title align-left mbr-fonts-style display-2">${escHtml(label)}</h3>${subHtml}\n            <div class="otaki-items">\n${rows}\n            </div>\n          </section>`;
    })
    .join('\n');

  // 3. Schema.org Menu JSON-LD
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    name: 'Otaki Seafoods Menu',
    url: 'https://otakiseafoods.co.nz/menu.html',
    inLanguage: 'en-NZ',
    hasMenuSection: slugs.map((slug) => ({
      '@type': 'MenuSection',
      name: catLabel(slug),
      hasMenuItem: groups.get(slug).map((i) => {
        const entry = {
          '@type': 'MenuItem',
          name: i.name,
        };
        if (i.description) entry.description = i.description.trim();
        if (typeof i.price === 'number') {
          entry.offers = {
            '@type': 'Offer',
            price: i.price.toFixed(2),
            priceCurrency: 'NZD',
            availability: 'https://schema.org/InStock',
          };
        }
        return entry;
      }),
    })),
  };

  const safeJsonLd = JSON.stringify(jsonLd, null, 2).replace(/<\//g, '<\\/');
  const jsonLdScript = `<script type="application/ld+json">\n${safeJsonLd}\n</script>`;

  let html = fs.readFileSync(MENU_PATH, 'utf8');
  html = replaceBlock(html, 'MENU-JSONLD', jsonLdScript);
  html = replaceBlock(html, 'MENU-CATS', catsHtml);
  html = replaceBlock(html, 'MENU-ITEMS', sectionsHtml);
  fs.writeFileSync(MENU_PATH, html, 'utf8');

  if (fs.existsSync(SITEMAP_PATH)) {
    const today = new Date().toISOString().slice(0, 10);
    const sitemap = fs.readFileSync(SITEMAP_PATH, 'utf8').replace(
      /<lastmod>[^<]*<\/lastmod>/g,
      `<lastmod>${today}</lastmod>`
    );
    fs.writeFileSync(SITEMAP_PATH, sitemap, 'utf8');
  }

  console.log(`Synced ${items.length} menu items across ${slugs.length} categories into public/menu.html.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
