import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const nextRoot = new URL("../", import.meta.url);
const repoRoot = new URL("../", nextRoot);
const source = async (path) => readFile(new URL(path, nextRoot), "utf8").catch(() => "");
const repoSource = async (path) => readFile(new URL(path, repoRoot), "utf8").catch(() => "");

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", ".git"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (/\.(ts|tsx|css|mjs|md)$/.test(entry.name)) {
      yield full;
    }
  }
}

test("legacy AfyaScope cyan/navy hex values are removed from the design system and UI source", async () => {
  const files = [
    new URL("app/globals.css", nextRoot).pathname,
    new URL("tailwind.config.ts", nextRoot).pathname,
    new URL("../docs/05-ui/design-system.md", nextRoot).pathname,
    new URL("../README.md", nextRoot).pathname,
  ];
  for (const dir of ["app", "components", "lib"]) {
    for await (const file of walk(new URL(`${dir}/`, nextRoot).pathname)) {
      if (file.endsWith(".md")) continue;
      files.push(file);
    }
  }

  const legacy = /#(?:2CB1BC|001f3f|00c2cb)\b/i;
  for (const file of files) {
    const text = await readFile(file, "utf8");
    assert.doesNotMatch(text, legacy, `legacy brand color remains in ${file}`);
  }
});

test("canonical design tokens, reduced-motion support, and focus styling are defined", async () => {
  const css = await source("app/globals.css");
  const tailwind = await source("tailwind.config.ts");

  assert.match(css, /--color-primary:\s*#0F2A43/);
  assert.match(css, /--color-brand:\s*#0F766E/);
  assert.match(css, /--color-accent:\s*#E33935/);
  assert.match(css, /--color-error:\s*#B91C1C/);
  assert.match(css, /--color-brand-50:/);
  assert.match(css, /--space-md:/);
  assert.match(css, /--radius-lg:/);
  assert.match(css, /--shadow-md:/);
  assert.match(css, /scroll-padding-top:/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);

  assert.match(tailwind, /primary:\s*"#0F2A43"/);
  assert.match(tailwind, /brand:\s*"#0F766E"/);
  assert.match(tailwind, /accent:\s*"#E33935"/);
  assert.match(tailwind, /["']?brand-50["']?:\s*"#E6F4F1"/);
  assert.doesNotMatch(tailwind, /lightblack|#2CB1BC|#001f3f/i);
  assert.doesNotMatch(tailwind, /secondary:\s*"#E33935"/);
});

test("logo always renders an accessible wordmark when CMS media is missing", async () => {
  const logo = await source("components/logo.tsx");

  assert.match(logo, /Online/);
  assert.match(logo, /Doc/);
  assert.match(logo, /image\?\.url/);
  assert.match(logo, /aria-label=/);
  assert.doesNotMatch(logo, /if \(image\)/);
});

test("marketing shell provides a skip link, main target, and accessible navigation landmarks", async () => {
  const layout = await source("app/[locale]/(marketing)/layout.tsx");
  const publicUi = await source("lib/i18n/public-ui.ts");
  const navbar = await source("components/navbar/index.tsx");
  const desktop = await source("components/navbar/desktop-navbar.tsx");
  const mobile = await source("components/navbar/mobile-navbar.tsx");
  const item = await source("components/navbar/navbar-item.tsx");

  assert.match(publicUi, /Skip to main content/);
  assert.match(layout, /skipToContent/);
  assert.match(layout, /href="#main-content"/);
  assert.match(layout, /id="main-content"/);
  assert.match(navbar, /aria-label=/);
  assert.match(navbar, /<motion\.nav\b/);
  assert.match(desktop, /<Logo\b/);
  assert.match(desktop, /<LocaleSwitcher\b/);
  assert.match(mobile, /aria-expanded=\{open\}/);
  assert.match(mobile, /aria-controls="mobile-navigation-menu"/);
  assert.match(mobile, /role="dialog"/);
  assert.match(mobile, /aria-modal="true"/);
  assert.match(mobile, /Escape/);
  assert.match(mobile, /overflow\s*=\s*"hidden"/);
  assert.match(mobile, /focus\(\)/);
  assert.match(item, /aria-current=/);
});

test("locale switcher is accessible and uses the canonical visual tokens", async () => {
  const switcher = await source("components/locale-switcher.tsx");

  assert.match(switcher, /aria-label=/);
  assert.match(switcher, /aria-current=/);
  assert.match(switcher, /English/);
  assert.match(switcher, /Kiswahili/);
  assert.match(switcher, /bg-brand/);
  assert.doesNotMatch(switcher, /text-white\/70|bg-\[#/);
});

test("footer uses semantic landmarks, localized labels, and safe external links", async () => {
  const footer = await source("components/footer.tsx");

  assert.match(footer, /<footer\b/);
  assert.match(footer, /<nav\b/);
  assert.match(footer, /aria-label=/);
  assert.match(footer, /localizedPath/);
  assert.match(footer, /rel="noopener noreferrer"/);
  assert.match(footer, /label === "cookie policy"/);
  assert.doesNotMatch(footer, /portfolio-sigma-taupe/);
});

test("typography components do not use the old red secondary token for body text", async () => {
  const subheading = await source("components/elements/subheading.tsx");

  assert.match(subheading, /as: Tag = "p"/);
  assert.doesNotMatch(subheading, /text-secondary/);
  assert.match(subheading, /text-neutral-600|text-\[var\(--color-text-secondary\)\]/);
});

test("design system documentation and README use the canonical palette and fonts", async () => {
  const docs = await repoSource("docs/05-ui/design-system.md");
  const readme = await repoSource("README.md");

  assert.match(docs, /#0F766E/);
  assert.match(docs, /Montserrat/);
  assert.match(docs, /Inter/);
  assert.match(readme, /#0F766E/);
  assert.match(readme, /OnlineDoc/);
});
