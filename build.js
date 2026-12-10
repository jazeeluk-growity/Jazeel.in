'use strict';

const fs = require('fs');
const path = require('path');
const {
  renderHome,
  renderInsightsIndex,
  renderArticle,
  renderSitemap,
  renderRobots,
  getPublishedArticles
} = require('./src/render');

const ROOT = __dirname;
const CONTENT_PATH = path.join(ROOT, 'data', 'content.json');
const PUBLIC_DIR = path.join(ROOT, 'public');
const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
const INSIGHTS_DIR = path.join(PUBLIC_DIR, 'insights');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readContent() {
  const raw = fs.readFileSync(CONTENT_PATH, 'utf8');
  return JSON.parse(raw);
}

function buildSite(contentOverride = null) {
  const data = contentOverride || readContent();

  ensureDir(PUBLIC_DIR);
  ensureDir(ASSETS_DIR);
  ensureDir(path.join(ASSETS_DIR, 'images', 'uploads'));

  // Copy static frontend CSS & JS
  fs.copyFileSync(path.join(ROOT, 'src', 'styles.css'), path.join(ASSETS_DIR, 'styles.css'));
  fs.copyFileSync(path.join(ROOT, 'src', 'app.js'), path.join(ASSETS_DIR, 'app.js'));

  // Build Homepage
  fs.writeFileSync(path.join(PUBLIC_DIR, 'index.html'), renderHome(data), 'utf8');

  // Rebuild Insights directory cleanly so unpublished/deleted articles are removed
  if (fs.existsSync(INSIGHTS_DIR)) {
    fs.rmSync(INSIGHTS_DIR, { recursive: true, force: true });
  }
  ensureDir(INSIGHTS_DIR);
  fs.writeFileSync(path.join(INSIGHTS_DIR, 'index.html'), renderInsightsIndex(data), 'utf8');

  const published = getPublishedArticles(data);
  for (const article of published) {
    const safeSlug = String(article.slug).replace(/[^a-z0-9-_]/gi, '');
    if (!safeSlug) continue;
    const articleDir = path.join(INSIGHTS_DIR, safeSlug);
    ensureDir(articleDir);
    fs.writeFileSync(path.join(articleDir, 'index.html'), renderArticle(data, article), 'utf8');
  }

  // Build Technical SEO files
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), renderSitemap(data), 'utf8');
  fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), renderRobots(data), 'utf8');

  return {
    builtAt: new Date().toISOString(),
    publishedArticles: published.length,
    totalArticles: (data.insights && data.insights.articles ? data.insights.articles.length : 0)
  };
}

if (require.main === module) {
  const stats = buildSite();
  console.log(`Built static SEO site -> public/ (${stats.publishedArticles} published insights, ${stats.builtAt})`);
}

module.exports = { buildSite, readContent, CONTENT_PATH, PUBLIC_DIR };
