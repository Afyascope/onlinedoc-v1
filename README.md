# OnlineDoc Healthcare Platform

![OnlineDoc Banner](public/uploads/logo.png)

> **Trusted health information and care, designed for everyone.**
>
> The official patient-facing healthcare platform for OnlineDoc, built for accessible health information, consultations, and clinical services across Africa.

[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Strapi](https://img.shields.io/badge/Strapi-v5-purple)](https://strapi.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.0-38bdf8)](https://tailwindcss.com/)

## 🏥 About The Project

OnlineDoc is a clinician-led digital health platform. This repository contains the Next.js frontend for health information, clinical services, consultations, and secure patient tools.

This project prioritizes Clinical UX, high-contrast accessibility, bilingual support (English/Swahili), and a Strapi-powered headless CMS for content management.

### Key Features
- Dynamic Internationalization (i18n) with English (`en`) and Swahili (`sw`).
- Headless CMS integration (Strapi v5) for pages, SEO, and site settings.
- Draft Mode preview (token-gated) so editors can preview unpublished content.
- Clinical design system with primary colors and accessible typography.
- Performance-first animations (Framer Motion) and GPU-accelerated effects.

---

## 🛠️ Tech Stack

### Frontend
- Framework: Next.js 14 (App Router)
- Language: TypeScript
- Styling: Tailwind CSS + CSS Modules
- Animations: Framer Motion

### Backend (CMS)
- CMS: Strapi v5 (headless)
- Database: PostgreSQL (production) / SQLite (dev)

---

## 🚀 Getting Started

These steps help you run the frontend locally. The repository contains both the frontend (`next/`) and a Strapi backend (`strapi/`) in a monorepo layout.

### Prerequisites
- Node.js 18.17 or later
- npm or yarn
- (Optional) A running instance of Strapi if you want to fetch real CMS content

### 1) Clone the repository

```bash
git clone https://github.com/afyascope/afyascope-web.git
cd afyascope-web
```

### 2) Install dependencies

From the monorepo root (or inside `next/` if you only need the frontend):

```bash
# install with npm
npm install

# or with yarn
yarn install
```

### 3) Environment variables

Create a `.env.local` file in the project root (or `next/` if running the frontend only) with the following keys:

```bash
# Strapi API URL (no trailing slash)
NEXT_PUBLIC_API_URL=http://localhost:1337

# Secure token for fetching Drafts (create via Strapi Admin -> Settings -> API Tokens)
STRAPI_API_TOKEN=your_full_access_token_here

# Secret used for Draft Mode URL generation
DRAFT_SECRET=your_random_secret_string
```

> Note: If you don't have a Strapi instance, the frontend contains mock/fallback data for local development.

### 4) Run the development server

From the project root (or `next/`):

```bash
cd next
npm run dev
# or
yarn dev
```

Open http://localhost:3000 in your browser to view the site.

---

## 📂 Project Structure

```
├── app/                    # Next.js App Router pages & layouts
├── components/             # React components (shared, dynamic zones, UI)
├── lib/                    # Helpers, Strapi fetch utilities
├── next/                   # Next.js frontend (app code) — run from here
├── strapi/                 # Strapi backend (admin, API) — optional
└── public/                 # Static assets
```

## 🧠 Content modeling (Strapi)

The frontend expects the following single and collection types in Strapi:

- Global (single type): navbar, footer, favicon, default SEO
- Pages (collection): title, slug, content (dynamic zone), seo (component). Localization enabled.
- Services, FAQs, and Team (collection types for clinical services, patient education, and care teams)

## 🎨 Theming & Design system

Canonical design tokens used in the Tailwind config and `next/app/globals.css`:

- Primary Navy: `#0F2A43` — headings, navigation, footer
- Brand Teal: `#0F766E` — primary buttons, links, focus indicators
- Accent Red: `#E33935` — urgent indicators and validation errors
- Background: `#F8FAFC` · Surface: `#FFFFFF` · Border: `#E2E8F0`
- Typography: **Montserrat** for headings and **Inter** for body copy

---

## �� Contributing

Contributions are welcome. Suggested workflow:

```bash
git checkout -b feature/YourFeature
git commit -m "Add your feature"
git push origin feature/YourFeature
# Open a pull request on GitHub
```

Please follow the repo's code style and add tests where appropriate.

---

## 📞 Contact

OnlineDoc Support

- Website: https://www.afyascope.co.ke
- Twitter: @afyascope
- Email: hello@afyascope.co.ke
