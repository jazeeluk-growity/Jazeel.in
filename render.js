'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { esc, safeUrl, markdownToHtml, readingTime, formatDate } = require('./markdown');

function getAssetVersion() {
  try {
    const css = fs.readFileSync(path.join(__dirname, 'styles.css'));
    const js = fs.readFileSync(path.join(__dirname, 'app.js'));
    return crypto.createHash('md5').update(css).update(js).digest('hex').slice(0, 8);
  } catch (_) {
    return '1';
  }
}

function normalizeBaseUrl(url) {
  return String(url || 'https://jazeeluk.com').trim().replace(/\/+$/, '');
}

function absUrl(baseUrl, pathOrUrl) {
  const s = String(pathOrUrl || '').trim();
  if (!s) return normalizeBaseUrl(baseUrl);
  if (/^https?:\/\//i.test(s)) return s;
  const cleanPath = s.startsWith('/') ? s : '/' + s;
  return normalizeBaseUrl(baseUrl) + cleanPath;
}

function safeJsonLd(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function getPublishedArticles(data) {
  const list = (data.insights && Array.isArray(data.insights.articles)) ? data.insights.articles : [];
  return list
    .filter((a) => a && a.status === 'published' && a.slug && a.title)
    .slice()
    .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));
}

function renderHead({
  data,
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  ogTitle,
  ogDescription,
  ogImage,
  articleMeta = null,
  jsonLd = null
}) {
  const seo = data.seo || {};
  const baseUrl = normalizeBaseUrl(seo.siteUrl);
  const finalTitle = title || seo.title || 'Jazeel U K';
  const finalDesc = description || seo.description || '';
  const finalOgTitle = ogTitle || finalTitle;
  const finalOgDesc = ogDescription || finalDesc;
  const finalOgImage = absUrl(baseUrl, ogImage || seo.ogImage || '/assets/images/jazeel-portrait.jpg');
  const themeColor = seo.themeColor || '#070b16';

  const articleTags = articleMeta
    ? [
        articleMeta.publishedAt ? `<meta property="article:published_time" content="${esc(articleMeta.publishedAt)}">` : '',
        articleMeta.updatedAt ? `<meta property="article:modified_time" content="${esc(articleMeta.updatedAt)}">` : '',
        articleMeta.category ? `<meta property="article:section" content="${esc(articleMeta.category)}">` : '',
        ...(articleMeta.tags || []).map((t) => `<meta property="article:tag" content="${esc(t)}">`)
      ].filter(Boolean).join('\n')
    : '';

  const verificationTag = seo.googleSiteVerification
    ? `<meta name="google-site-verification" content="${esc(seo.googleSiteVerification)}">`
    : '';

  const twitterSiteTag = seo.twitterHandle
    ? `<meta name="twitter:site" content="${esc(seo.twitterHandle)}">`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(finalTitle)}</title>
<meta name="description" content="${esc(finalDesc)}">
${seo.keywords ? `<meta name="keywords" content="${esc(seo.keywords)}">` : ''}
${seo.author ? `<meta name="author" content="${esc(seo.author)}">` : ''}
<meta name="robots" content="${esc(seo.robots || 'index, follow')}, max-image-preview:large">
<meta name="theme-color" content="${esc(themeColor)}">
${verificationTag}
<link rel="canonical" href="${esc(canonicalUrl)}">
<link rel="icon" type="image/svg+xml" href="/assets/favicon.svg">
<link rel="apple-touch-icon" href="/assets/images/jazeel-portrait.jpg">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:type" content="${esc(ogType)}">
<meta property="og:site_name" content="${esc(seo.siteName || 'Jazeel U K')}">
<meta property="og:locale" content="${esc(seo.locale || 'en_US')}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta property="og:title" content="${esc(finalOgTitle)}">
<meta property="og:description" content="${esc(finalOgDesc)}">
<meta property="og:image" content="${esc(finalOgImage)}">
<meta property="og:image:alt" content="${esc(finalOgTitle)}">
${articleTags}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(finalOgTitle)}">
<meta name="twitter:description" content="${esc(finalOgDesc)}">
<meta name="twitter:image" content="${esc(finalOgImage)}">
${twitterSiteTag}
${jsonLd ? `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css?v=${getAssetVersion()}">
</head>`;
}

function renderNavAndChrome(data, isHome) {
  const b = data.brand || { firstName: 'JAZEEL', lastName: 'U K' };
  const c = data.contact || {};
  const prefix = isHome ? '' : '/';

  const navLinks = [
    { href: `${prefix}#home`, label: 'Home' },
    { href: `${prefix}#about`, label: 'About' },
    { href: `${prefix}#experience`, label: 'Experience' },
    { href: `${prefix}#organisations`, label: 'Organisations' },
    { href: `${prefix}#research`, label: 'Research & Strategy' },
    { href: `${prefix}#expertise`, label: 'Expertise' },
    { href: `${prefix}#projects`, label: 'Projects' },
    { href: isHome ? '#insights' : '/insights/', label: 'Insights' },
    { href: `${prefix}#contact`, label: 'Contact' }
  ];

  const linksMarkup = navLinks
    .map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`)
    .join('');

  return `
<a class="skip" href="#main-content">Skip to main content</a>
<header>
  <nav class="site-nav" id="nv" aria-label="Primary">
    <div class="w">
      <a href="${isHome ? '#home' : '/'}" class="logo">${esc(b.firstName)}<span class="g"> ${esc(b.lastName)}</span></a>
      <div class="lk">${linksMarkup}</div>
      <button class="bg" id="bg" type="button" aria-label="Open menu" aria-controls="drawer" aria-expanded="false">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        <span>Menu</span>
      </button>
    </div>
  </nav>
</header>
<div class="drawer-backdrop" id="drawer-backdrop"></div>
<aside class="drawer" id="drawer" aria-label="Mobile navigation" aria-hidden="true">
  <div class="drawer-head">
    <span class="logo">${esc(b.firstName)}<span class="g"> ${esc(b.lastName)}</span></span>
    <button class="x2" id="drawer-close" type="button" aria-label="Close menu">&times;</button>
  </div>
  ${linksMarkup}
  <a href="/insights/" style="margin-top:8px;color:var(--cy)">All Insights Articles →</a>
</aside>
<div id="pb" aria-hidden="true"></div>
<div class="cr" id="cr" aria-hidden="true"></div>
<div id="sp" aria-hidden="true"></div>
${c.whatsappUrl ? `<a class="wa" href="${esc(safeUrl(c.whatsappUrl))}" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8.5 8.5 0 01-12.6 7.4L3 21l1.7-5.2A8.5 8.5 0 1121 12z"/></svg></a>` : ''}`;
}

function renderFooter(data, isHome) {
  const b = data.brand || {};
  const c = data.contact || {};
  const prefix = isHome ? '' : '/';

  return `
<footer>
  <div class="w fx">
    <div>
      <b class="logo">${esc(b.firstName || 'JAZEEL')}<span class="g"> ${esc(b.lastName || 'U K')}</span></b><br>
      ${esc(b.footerTagline || '')}<br>
      ${esc(b.copyright || '')}
    </div>
    <nav aria-label="Footer">
      <a href="${prefix}#about">About</a>
      <a href="${prefix}#experience">Experience</a>
      <a href="${prefix}#projects">Projects</a>
      <a href="/insights/">Insights</a>
      <a href="${prefix}#contact">Contact</a>
      ${c.email ? `<a href="mailto:${esc(c.email)}">Email</a>` : ''}
    </nav>
  </div>
</footer>
<div class="mo" id="mo" role="dialog" aria-modal="true"><div class="mb" id="mb"></div></div>`;
}

function renderOrgLogo(j) {
  if (j.logo) {
    return `<div class="lgo" style="background:${esc(j.logoBg || 'transparent')}"><img src="${esc(j.logo)}" alt="${esc(j.org)} logo" width="${esc(j.logoWidth || 160)}" height="${esc(j.logoHeight || 160)}" loading="lazy" decoding="async"></div>`;
  }
  return `<div class="lgo"><span class="mn" aria-hidden="true">${esc(j.mono || '')}</span></div>`;
}

function renderPostCard(article) {
  const rt = readingTime(article.content);
  const href = `/insights/${encodeURIComponent(article.slug)}/`;
  return `
<article class="post-card rv" data-cat="${esc(article.category)}">
  <div>
    ${article.coverImage ? `<a href="${href}"><img class="post-thumb" src="${esc(article.coverImage)}" alt="${esc(article.title)}" loading="lazy" decoding="async"></a>` : ''}
    <div class="post-meta">
      <span class="post-cat">${esc(article.category)}</span>
      ${article.publishedAt ? `<time datetime="${esc(article.publishedAt)}">${esc(formatDate(article.publishedAt))}</time>` : ''}
      <span>${esc(rt.label)}</span>
    </div>
    <h3><a href="${href}">${esc(article.title)}</a></h3>
    <p>${esc(article.excerpt)}</p>
  </div>
  <div>
    <a class="post-read" href="${href}">Read article <span aria-hidden="true">→</span></a>
  </div>
</article>`;
}

function renderHome(data) {
  const seo = data.seo || {};
  const baseUrl = normalizeBaseUrl(seo.siteUrl);
  const hero = data.hero || {};
  const about = data.about || {};
  const exp = data.experience || {};
  const orgs = data.organisations || {};
  const res = data.research || {};
  const ex = data.expertise || {};
  const pj = data.projects || {};
  const ph = data.philosophy || {};
  const ins = data.insights || {};
  const ct = data.contact || {};

  const publishedArticles = getPublishedArticles(data);
  const rotWords = Array.isArray(hero.rotatingWords) && hero.rotatingWords.length ? hero.rotatingWords : ['Impact'];
  const marqueeItems = Array.isArray(data.marquee) ? data.marquee : [];
  const marqueeHtml = marqueeItems.concat(marqueeItems)
    .map((k) => `<span>${esc(k)}</span><span aria-hidden="true">✦</span>`)
    .join('');

  const sameAs = [ct.linkedinUrl, ...(orgs.items || []).map((o) => o.url).filter(Boolean)].filter(Boolean);
  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${baseUrl}/#website`,
        url: `${baseUrl}/`,
        name: seo.siteName || 'Jazeel U K',
        description: seo.description || '',
        inLanguage: 'en'
      },
      {
        '@type': 'ProfilePage',
        '@id': `${baseUrl}/#profilepage`,
        url: `${baseUrl}/`,
        name: seo.title || 'Jazeel U K',
        mainEntity: { '@id': `${baseUrl}/#person` }
      },
      {
        '@type': 'Person',
        '@id': `${baseUrl}/#person`,
        name: `${hero.firstName || 'Jazeel'} ${hero.lastName || 'U K'}`.replace(/\s+/g, ' ').trim(),
        url: `${baseUrl}/`,
        image: absUrl(baseUrl, hero.portrait || seo.ogImage),
        jobTitle: 'Product Manager, CHRO & CDO',
        description: seo.description || hero.summary || '',
        email: ct.email ? `mailto:${ct.email}` : undefined,
        telephone: ct.phoneRaw || undefined,
        sameAs,
        knowsAbout: (ex.items || []).map((x) => x.title),
        worksFor: [
          { '@type': 'Organization', name: 'MeeM Academia' },
          { '@type': 'Organization', name: 'Scalora', url: 'https://scalora.agency' },
          { '@type': 'Organization', name: 'Growity', url: 'https://growity.in' }
        ],
        alumniOf: {
          '@type': 'EducationalOrganization',
          name: 'Kerala Veterinary and Animal Sciences University'
        }
      },
      ...(publishedArticles.length
        ? [{
            '@type': 'ItemList',
            name: 'Insights Articles',
            itemListElement: publishedArticles.slice(0, 10).map((a, idx) => ({
              '@type': 'ListItem',
              position: idx + 1,
              url: `${baseUrl}/insights/${encodeURIComponent(a.slug)}/`,
              name: a.title
            }))
          }]
        : [])
    ]
  };

  const payload = {
    rotatingWords: rotWords,
    projects: pj.items || [],
    organisations: orgs.items || [],
    contactEmail: ct.email || ''
  };

  return `${renderHead({
    data,
    title: seo.title,
    description: seo.description,
    canonicalUrl: `${baseUrl}/`,
    ogType: 'website',
    ogTitle: seo.ogTitle || seo.title,
    ogDescription: seo.ogDescription || seo.description,
    ogImage: seo.ogImage || hero.portrait,
    jsonLd: homeJsonLd
  })}
<body>
${renderNavAndChrome(data, true)}

<main id="main-content">
  <section class="hero" id="home" aria-label="Introduction">
    <div class="grid" aria-hidden="true"></div>
    <div class="orb o1" aria-hidden="true"></div>
    <div class="orb o2" aria-hidden="true"></div>
    <div class="orb o3" aria-hidden="true"></div>
    <div class="w">
      <div>
        <div class="eb">${esc(hero.eyebrow)}</div>
        <h1 class="nm">${esc(hero.firstName)} <br class="nm-br"><span class="g">${esc(hero.lastName)}</span></h1>
        <div class="tag">${esc(hero.prefixTagline)}<br>${esc(hero.rotatingPrefix || 'Creating')} <span class="rot" id="rot">${esc(rotWords[0])}</span>.</div>
        <p class="mu" style="max-width:540px">${esc(hero.summary)}</p>
        <div class="ctas">
          ${hero.primaryCta ? `<a class="b p" href="${esc(hero.primaryCta.href)}">${esc(hero.primaryCta.label)}</a>` : ''}
          ${hero.secondaryCta ? `<a class="b" href="${esc(hero.secondaryCta.href)}">${esc(hero.secondaryCta.label)}</a>` : ''}
        </div>
      </div>
      <div class="ph">
        <img src="${esc(hero.portrait)}" alt="${esc(hero.portraitAlt || 'Portrait of Jazeel U K')}" width="${esc(hero.portraitWidth || 640)}" height="${esc(hero.portraitHeight || 800)}" fetchpriority="high" decoding="async">
        ${hero.badgeTitle ? `<div class="gl g2"><b>${esc(hero.badgeTitle)}</b><span>${esc(hero.badgeSubtitle || '')}</span></div>` : ''}
      </div>
    </div>
    <div class="sc" aria-hidden="true"></div>
  </section>

  <div class="mq" aria-hidden="true"><div class="mt">${marqueeHtml}</div></div>

  <section id="about" aria-labelledby="about-heading">
    <div class="w ab">
      <div class="rv">
        <div class="eb">${esc(about.eyebrow || 'About')}</div>
        <h2 id="about-heading">${esc(about.headingPrefix)} <span class="g">${esc(about.headingHighlight)}</span>.</h2>
        <p class="mu">${esc(about.lead)}</p>
      </div>
      <div class="rv">
        <p class="mu">${esc(about.bio)}</p>
        <div class="jr">
          ${(about.chips || []).map((c) => `<span class="chip">${esc(c)}</span>`).join('')}
        </div>
      </div>
    </div>
  </section>

  <section id="experience" aria-labelledby="exp-heading" style="background:var(--bg2)">
    <div class="w">
      <div class="eb rv">${esc(exp.eyebrow || 'Experience')}</div>
      <h2 id="exp-heading" class="rv">${esc(exp.heading)}</h2>
      <div class="tl">
        ${(exp.items || []).map((item) => `
        <article class="ti${item.isPast ? ' pa' : ''} rv">
          <div class="d">${esc(item.period)}</div>
          <h3>${esc(item.org)}</h3>
          <p>${esc(item.summary)}</p>
        </article>`).join('')}
      </div>
    </div>
  </section>

  <section id="organisations" aria-labelledby="org-heading">
    <div class="w">
      <div class="eb rv">${esc(orgs.eyebrow || 'Organisations')}</div>
      <h2 id="org-heading" class="rv">${esc(orgs.heading)}</h2>
      <p class="mu rv">${esc(orgs.intro)}</p>
      <div class="og" id="og">
        ${(orgs.items || []).map((j, i) => `
        <article class="op rv${i % 2 ? ' r' : ''}">
          ${renderOrgLogo(j)}
          <div>
            <h3>${esc(j.org)}</h3>
            <div class="rl">${esc(j.role)}${j.dur ? ` · ${esc(j.dur)}` : ''}</div>
            <p>${esc(j.sum)}</p>
            <ul>${(j.hi || []).map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
            <div class="ac">
              <button class="b p" type="button" data-o="${i}" aria-haspopup="dialog">Explore Experience</button>
              ${j.url ? `<a class="b" href="${esc(safeUrl(j.url))}" target="_blank" rel="noopener noreferrer">Visit website</a>` : ''}
            </div>
          </div>
        </article>`).join('')}
      </div>
    </div>
  </section>

  <section id="research" aria-labelledby="res-heading" style="background:var(--bg2)">
    <div class="w">
      <div class="eb rv">${esc(res.eyebrow)}</div>
      <h2 id="res-heading" class="rv">${esc(res.heading)}</h2>
      <div class="rs rv">
        <p class="q">${esc(res.quote)}</p>
        <div class="rg">
          ${(res.pillars || []).map((p) => `
          <div>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.description)}</p>
          </div>`).join('')}
        </div>
        ${res.ctaUrl ? `<div class="ctas"><a class="b p" href="${esc(safeUrl(res.ctaUrl))}" target="_blank" rel="noopener noreferrer">${esc(res.ctaLabel || 'Visit website')}</a></div>` : ''}
      </div>
    </div>
  </section>

  <section id="expertise" aria-labelledby="ex-heading">
    <div class="w">
      <div class="eb rv">${esc(ex.eyebrow || 'Expertise')}</div>
      <h2 id="ex-heading" class="rv">${esc(ex.heading)}</h2>
      <div class="cards" id="ex">
        ${(ex.items || []).map((item, i) => `
        <button class="cd acc rv" type="button" aria-expanded="false">
          <span class="n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${esc(item.icon || 'M12 2l9 5v10l-9 5-9-5V7z')}"/></svg>
          <h3>${esc(item.title)}</h3>
          <small>Tap to expand</small>
          <p>${esc(item.description)}</p>
        </button>`).join('')}
      </div>
    </div>
  </section>

  <section id="projects" aria-labelledby="pj-heading" style="background:var(--bg2)">
    <div class="w">
      <div class="eb rv">${esc(pj.eyebrow || 'Projects')}</div>
      <h2 id="pj-heading" class="rv">${esc(pj.heading)}</h2>
      <p class="mu rv">${esc(pj.intro)}</p>
      <div class="cards" id="pj">
        ${(pj.items || []).map((item, i) => `
        <button class="cd rv" type="button" data-p="${i}" aria-haspopup="dialog">
          <h3>${esc(item.title)}</h3>
          <p>${esc(item.category)}</p>
          <small>View details →</small>
        </button>`).join('')}
      </div>
    </div>
  </section>

  <section id="philosophy" aria-labelledby="ph-heading">
    <div class="w">
      <div class="eb rv">${esc(ph.eyebrow || 'Philosophy')}</div>
      <h2 id="ph-heading" class="rv">${esc(ph.heading)}</h2>
      <div class="ph3" id="ph">
        ${(ph.items || []).map((item) => `
        <div class="rv">
          <b>${esc(item.number)}</b>
          <h3>${esc(item.title)}</h3>
        </div>`).join('')}
      </div>
    </div>
  </section>

  <section id="insights" aria-labelledby="in-heading" style="background:var(--bg2)">
    <div class="w">
      <div class="eb rv">${esc(ins.eyebrow || 'Insights')}</div>
      <h2 id="in-heading" class="rv">${esc(ins.heading)}</h2>
      ${ins.intro ? `<p class="mu rv" style="max-width:660px">${esc(ins.intro)}</p>` : ''}
      <div class="fl" id="fl" role="group" aria-label="Filter insights by category">
        ${(ins.categories || ['All']).map((c, i) => `<button class="chip${i === 0 ? ' on' : ''}" type="button" data-cat="${esc(c)}" aria-pressed="${i === 0 ? 'true' : 'false'}">${esc(c)}</button>`).join('')}
      </div>
      <div class="post-grid" id="post-grid">
        ${publishedArticles.slice(0, 6).map(renderPostCard).join('')}
      </div>
      <div class="em" id="insights-empty" ${publishedArticles.length ? 'hidden' : ''}>
        No published articles match this category yet. To discuss any of these topics, <a href="#contact" style="color:var(--cy)">get in touch</a>.
      </div>
      <div class="ctas" style="margin-top:26px">
        <a class="b" href="/insights/">Browse all insights (${publishedArticles.length}) →</a>
      </div>
    </div>
  </section>

  <section id="contact" aria-labelledby="ct-heading">
    <div class="w">
      <div class="ct rv">
        <div>
          <div class="eb">${esc(ct.eyebrow || 'Contact')}</div>
          <h2 id="ct-heading" style="font-size:clamp(28px,4vw,44px)">${esc(ct.headingPrefix)} <span class="g">${esc(ct.headingHighlight)}</span>.</h2>
          <div class="ln">
            ${ct.email ? `<a href="mailto:${esc(ct.email)}">Email · ${esc(ct.email)}</a>` : ''}
            ${ct.phoneRaw ? `<a href="tel:${esc(ct.phoneRaw)}">Phone · ${esc(ct.phoneDisplay || ct.phoneRaw)}</a>` : ''}
            ${ct.whatsappUrl ? `<a href="${esc(safeUrl(ct.whatsappUrl))}" target="_blank" rel="noopener noreferrer">WhatsApp · ${esc(ct.phoneDisplay || '')}</a>` : ''}
            ${ct.linkedinUrl ? `<a href="${esc(safeUrl(ct.linkedinUrl))}" target="_blank" rel="noopener noreferrer">LinkedIn · ${esc(ct.linkedinDisplay || 'Profile')}</a>` : ''}
          </div>
        </div>
        <form id="f" novalidate>
          <div class="field">
            <label for="n">Your name</label>
            <input id="n" name="name" placeholder="Your name" autocomplete="name" required>
            <div class="er" id="en" aria-live="polite"></div>
          </div>
          <div class="field">
            <label for="e">Email address</label>
            <input id="e" name="email" type="email" placeholder="you@company.com" autocomplete="email" required>
            <div class="er" id="ee" aria-live="polite"></div>
          </div>
          <div class="field">
            <label for="t">Topic</label>
            <select id="t" name="topic">
              ${(ct.topics || ['Collaboration inquiry']).map((topic) => `<option value="${esc(topic)}">${esc(topic)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="m">Message</label>
            <textarea id="m" name="message" rows="4" placeholder="Tell me about your idea" required></textarea>
            <div class="er" id="em" aria-live="polite"></div>
          </div>
          <input class="hp" id="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <button class="b p" type="submit">Send Message</button>
          <div class="er" id="ok" style="color:var(--cy)" aria-live="polite"></div>
        </form>
      </div>
    </div>
  </section>
</main>

${renderFooter(data, true)}
<script id="cms-payload" type="application/json">${safeJsonLd(payload)}</script>
<script src="/assets/app.js?v=${getAssetVersion()}" defer></script>
</body>
</html>`;
}

function renderInsightsIndex(data) {
  const seo = data.seo || {};
  const baseUrl = normalizeBaseUrl(seo.siteUrl);
  const ins = data.insights || {};
  const articles = getPublishedArticles(data);
  const pageTitle = `Insights — ${seo.siteName || 'Jazeel U K'}`;
  const pageDesc = ins.intro || 'Notes on business strategy, product management, AI, and digital transformation by Jazeel U K.';
  const canonicalUrl = `${baseUrl}/insights/`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': canonicalUrl,
        url: canonicalUrl,
        name: pageTitle,
        description: pageDesc,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: articles.map((a, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            url: `${baseUrl}/insights/${encodeURIComponent(a.slug)}/`,
            name: a.title
          }))
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Insights', item: canonicalUrl }
        ]
      }
    ]
  };

  return `${renderHead({
    data,
    title: pageTitle,
    description: pageDesc,
    canonicalUrl,
    ogType: 'website',
    ogTitle: pageTitle,
    ogDescription: pageDesc,
    jsonLd
  })}
<body>
${renderNavAndChrome(data, false)}
<main id="main-content">
  <section class="page-hero">
    <div class="w">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Insights</span>
      </nav>
      <div class="eb">${esc(ins.eyebrow || 'Insights')}</div>
      <h1 style="font-size:clamp(34px,6vw,64px);margin-bottom:14px">${esc(ins.heading || 'Notes on strategy, product and technology.')}</h1>
      <p class="mu" style="max-width:680px">${esc(pageDesc)}</p>

      <div style="margin-top:24px;max-width:420px">
        <label for="insights-search" class="mu" style="display:block;font-size:13px;margin-bottom:6px">Search articles</label>
        <input id="insights-search" type="search" placeholder="Search by topic, keyword, or title...">
      </div>

      <div class="fl" id="fl" role="group" aria-label="Filter insights by category">
        ${(ins.categories || ['All']).map((c, i) => `<button class="chip${i === 0 ? ' on' : ''}" type="button" data-cat="${esc(c)}" aria-pressed="${i === 0 ? 'true' : 'false'}">${esc(c)}</button>`).join('')}
      </div>

      <div class="post-grid" id="post-grid">
        ${articles.map(renderPostCard).join('')}
      </div>
      <div class="em" id="insights-empty" ${articles.length ? 'hidden' : ''}>
        No matching articles found. Try clearing your filter or <a href="/#contact" style="color:var(--cy)">get in touch</a>.
      </div>
    </div>
  </section>
</main>
${renderFooter(data, false)}
<script src="/assets/app.js?v=${getAssetVersion()}" defer></script>
</body>
</html>`;
}

function renderArticle(data, article) {
  const seo = data.seo || {};
  const hero = data.hero || {};
  const baseUrl = normalizeBaseUrl(seo.siteUrl);
  const canonicalUrl = `${baseUrl}/insights/${encodeURIComponent(article.slug)}/`;
  const rt = readingTime(article.content);
  const bodyHtml = markdownToHtml(article.content);
  const allPublished = getPublishedArticles(data);
  const related = allPublished
    .filter((a) => a.slug !== article.slug)
    .sort((a, b) => (a.category === article.category ? -1 : 1) - (b.category === article.category ? -1 : 1))
    .slice(0, 2);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: article.title,
        description: article.excerpt,
        image: absUrl(baseUrl, article.coverImage || seo.ogImage || hero.portrait),
        datePublished: article.publishedAt || undefined,
        dateModified: article.updatedAt || article.publishedAt || undefined,
        articleSection: article.category || undefined,
        keywords: (article.tags || []).join(', '),
        wordCount: rt.words,
        mainEntityOfPage: canonicalUrl,
        author: {
          '@type': 'Person',
          name: seo.author || 'Jazeel U K',
          url: `${baseUrl}/`
        },
        publisher: {
          '@type': 'Person',
          name: seo.author || 'Jazeel U K',
          url: `${baseUrl}/`
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Insights', item: `${baseUrl}/insights/` },
          { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl }
        ]
      }
    ]
  };

  return `${renderHead({
    data,
    title: `${article.title} — ${seo.siteName || 'Jazeel U K'}`,
    description: article.excerpt,
    canonicalUrl,
    ogType: 'article',
    ogTitle: article.title,
    ogDescription: article.excerpt,
    ogImage: article.coverImage || seo.ogImage || hero.portrait,
    articleMeta: article,
    jsonLd
  })}
<body>
${renderNavAndChrome(data, false)}
<main id="main-content">
  <article class="page-hero">
    <div class="w">
      <div class="article-wrap">
        <nav class="breadcrumbs" aria-label="Breadcrumb">
          <a href="/">Home</a>
          <span aria-hidden="true">/</span>
          <a href="/insights/">Insights</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">${esc(article.category || 'Article')}</span>
        </nav>

        <div class="post-meta">
          <span class="post-cat">${esc(article.category)}</span>
          ${article.publishedAt ? `<time datetime="${esc(article.publishedAt)}">${esc(formatDate(article.publishedAt))}</time>` : ''}
          <span>${esc(rt.label)}</span>
        </div>

        <h1 class="article-title">${esc(article.title)}</h1>
        <p class="mu" style="font-size:clamp(17px,2.2vw,20px);margin-bottom:20px">${esc(article.excerpt)}</p>

        ${(article.tags && article.tags.length) ? `<div style="margin-bottom:20px">${article.tags.map((t) => `<span class="chip" style="display:inline-block;margin:0 6px 6px 0">${esc(t)}</span>`).join('')}</div>` : ''}

        ${article.coverImage ? `<img class="article-cover" src="${esc(article.coverImage)}" alt="${esc(article.title)}" fetchpriority="high" decoding="async">` : ''}

        <div class="article-body">
          ${bodyHtml}
        </div>

        <aside class="article-author">
          <img src="${esc(hero.portrait || '/assets/images/jazeel-portrait.jpg')}" alt="${esc(hero.portraitAlt || 'Portrait of Jazeel U K')}" width="68" height="68" loading="lazy">
          <div style="flex:1;min-width:220px">
            <strong style="font-family:'Space Grotesk',sans-serif;font-size:17px">${esc(seo.author || 'Jazeel U K')}</strong>
            <p class="mu" style="margin:4px 0 0;font-size:14px">${esc(hero.summary || '')}</p>
          </div>
          <a class="b p" href="/#contact">Let’s Connect</a>
        </aside>

        ${related.length ? `
        <section style="padding:48px 0 0">
          <div class="eb">More Insights</div>
          <div class="post-grid">${related.map(renderPostCard).join('')}</div>
        </section>` : ''}
      </div>
    </div>
  </article>
</main>
${renderFooter(data, false)}
<script src="/assets/app.js?v=${getAssetVersion()}" defer></script>
</body>
</html>`;
}

function renderSitemap(data) {
  const baseUrl = normalizeBaseUrl((data.seo && data.seo.siteUrl) || '');
  const articles = getPublishedArticles(data);
  const today = new Date().toISOString().slice(0, 10);

  const urls = [
    { loc: `${baseUrl}/`, lastmod: today, priority: '1.0', changefreq: 'weekly' },
    { loc: `${baseUrl}/insights/`, lastmod: today, priority: '0.9', changefreq: 'weekly' },
    ...articles.map((a) => ({
      loc: `${baseUrl}/insights/${encodeURIComponent(a.slug)}/`,
      lastmod: a.updatedAt || a.publishedAt || today,
      priority: '0.8',
      changefreq: 'monthly'
    }))
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${esc(u.lastmod)}</lastmod>
    <changefreq>${esc(u.changefreq)}</changefreq>
    <priority>${esc(u.priority)}</priority>
  </url>`).join('\n')}
</urlset>
`;
}

function renderRobots(data) {
  const baseUrl = normalizeBaseUrl((data.seo && data.seo.siteUrl) || '');
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${baseUrl}/sitemap.xml
`;
}

module.exports = {
  renderHome,
  renderInsightsIndex,
  renderArticle,
  renderSitemap,
  renderRobots,
  getPublishedArticles
};
