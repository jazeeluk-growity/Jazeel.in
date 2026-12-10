# Jazeel U K — Portfolio & Insights CMS

Mobile-first, SEO-friendly portfolio website and lightweight custom Node.js CMS for **Jazeel U K** (zero external dependencies).

## Quick Start

1. Copy `.env.example` to `.env` and set a strong `ADMIN_PASSWORD` and `SESSION_SECRET`:
   ```bash
   cp .env.example .env
   ```
2. Start the server (automatically builds `public/` on boot if needed):
   ```bash
   npm start
   ```
3. Open:
   - Live Website: `http://localhost:3000/`
   - Insights Archive: `http://localhost:3000/insights/`
   - CMS Admin Dashboard: `http://localhost:3000/admin` (default dev password in `.env.example`: `jazeel-admin-2026`)

## Static-Only Build

To regenerate the static SEO output into `public/` without starting the server:
```bash
npm run build
```

## Key Features

- **Mobile-First & Accessible**:
  - Fixed the mobile drawer `backdrop-filter` containment issue by isolating the drawer outside `<nav>`, with safe-area padding, backdrop overlay, Escape key support, and `44px+` touch targets.
  - Responsive grids (`minmax(min(..., 100%), 1fr)`) prevent horizontal overflow on 320px+ screens.
  - `16px` form inputs prevent iOS auto-zoom; dark `color-scheme` ensures readable `<select>` menus.
  - Removed blocking 800ms preloader and gated heavy desktop hover/blur effects for smooth mobile scrolling.
- **SEO-Ready Static HTML**:
  - Pre-renders all sections (`#about`, `#experience`, `#organisations`, `#research`, `#expertise`, `#projects`, `#philosophy`, `#insights`, `#contact`) into clean semantic HTML.
  - Extracted inline Base64 images into `public/assets/images/` with explicit `width`/`height` and `loading="lazy"` / `fetchpriority="high"`.
  - Complete Open Graph, Twitter Card, canonical links, Schema.org JSON-LD (`WebSite`, `ProfilePage`, `Person`, `Article`, `BreadcrumbList`), `public/sitemap.xml`, and `public/robots.txt`.
- **Custom CMS (`/admin`)**:
  - Manage SEO & Brand settings with live Google SERP preview.
  - Edit Hero, About, Experience timeline, Organisations, Research & Strategy, Expertise, Projects, and Philosophy.
  - Full Insights / Blog CMS with Markdown editor, live preview, reading time, drafts vs published, and automatic static article page generation (`/insights/<slug>/`).
  - Media Library for uploading and managing images.
  - Inquiries Inbox capturing contact form submissions (`POST /api/contact`, with automatic `mailto:` fallback on static hosts).
