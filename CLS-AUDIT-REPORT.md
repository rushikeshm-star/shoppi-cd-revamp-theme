# CLS / Layout Shift Audit — Shoppi Theme

Audit date: 2026-07-10. Scope: all sections/, snippets/, blocks/, assets/, layout/ in the theme. Findings are grouped by cause, ordered by real-world impact (above-the-fold / every-page issues first).

## Priority fix list

| # | Issue | File | Impact |
|---|---|---|---|
| 1 | Header logo `<img>` has no width/height | `sections/header.liquid:219` | Every page, above the fold |
| 2 | "Related products" / recommendations inject full block via `innerHTML` into a 0-height host | `sections/product-recommendations.liquid`, `assets/product-recommendations.js:7-23` | Every product page, near/at fold |
| 3 | "Recently viewed" injects full heading+grid into a 0-height host | `sections/recently-viewed.liquid:84-196` | Common across templates |
| 4 | Footer logo images missing height, `height:auto` in CSS | `sections/footer.liquid:105,109,194,197` | Every page footer |
| 5 | Hero/background video JS sets width from current clientHeight after connect | `assets/video.js:12-14,217-224` | Hero sections using video |
| 6 | `navigation_font` and bold/italic font weights not preloaded (only base body/heading are) | `layout/theme.liquid:36-40,425,429` | Site-wide FOUT-driven reflow |
| 7 | Repeated `image_url \| image_tag` chains with no width/height across cart, predictive search, quick order, variant swatches, icon uploads | see list below | Cart drawer, search, PDP |

---

## 1. Images & media without reserved dimensions

**Good baseline pattern already in the theme:** `snippets/image.liquid:131,172-201` always computes and emits explicit `width`/`height`, paired with the `.media` wrapper (`assets/main.css:2158`, padding-top percentage hack + absolutely-positioned `.img-fit`, lines 2181-2192). This is used correctly by product cards, collection cards, article cards, image-banner, and slideshow — no action needed there.

### High impact
- **`sections/header.liquid:219`** — site logo on every page:
  ```liquid
  {{ section.settings.logo | image_url: width: logo_width_double | image_tag: alt: alt_text, loading: "eager" }}
  ```
  No `width:`/`height:` passed to `image_tag`. The mobile `<source>` (line 217) has the same gap. `.header__logo img{max-height:34px;width:auto}` (`assets/main.css`) only applies in the mobile media query — the desktop rule (lines 5675-5677) reserves nothing. **Fix:** pass `image_tag: width: logo_width_double, height: logo_height` (derive height from `image.aspect_ratio`), or route through `snippets/image.liquid`.

- **`sections/footer.liquid:105,109,194,197`** — footer logos, every page:
  ```html
  <img ... style="width:{{ image_width }}%;" ...>  <!-- no height -->
  ```
  CSS (`assets/main.css:68-72`, `:207-212`) sets `height:auto` with no aspect-ratio reservation. **Fix:** add computed `height` attribute or wrap in a padding-top aspect box.

### Medium impact — systemic pattern
Same `image_url: width: N | image_tag: …` chain, never passing height, relying on unreserved CSS (`width:100%;height:auto` or a `max-height` cap that isn't a true reservation):
- `snippets/cart-items.liquid:72` (cart drawer/page rows) — CSS: `assets/cart-items.css:91-98`
- `snippets/predictive-search-tab-panel.liquid:16,25` — CSS only caps `max-height:100px`, doesn't reserve it
- `snippets/quick-order-list.liquid:74`, `sections/main-order.liquid:83`
- `snippets/variant-picker.liquid:177,181` — swatch images
- `sections/icons-with-text.liquid:66`, `sections/text-columns-with-icons.liquid:198`, `sections/main-product.liquid:480,629`, `sections/product-details.liquid:375`, `sections/promotion-grid.liquid:292` — icon uploads, fixed `width:Npx; height:auto`, no ratio hint

**Contrast (done right):** `sections/announcement.liquid:78,144` passes `image_tag: width:16, height:16` — use this as the template for the fixes above.

### Low impact / already fine
- `sections/store-locator.liquid:150-160` — Maps iframe sized by a fixed-height parent, opens in a modal (not first paint).
- Video sections (`background-video.liquid:123`, `media-grid.liquid:167`, `multi-column.liquid:142`, `media-with-text.liquid:65`, `promo-grid.liquid:143`, `promotion-grid.liquid:274`, `video.liquid:29`, `snippets/promo-image.liquid:40`) all use `video_tag` inside `.media`/`.video-section__media` with `padding-top:56.3%` (`assets/video.css:1-22`) — correctly reserved.
- `sections/testimonials.liquid:132` — avatar has explicit `width="40" height="40"`, fine.
- `snippets/card-swatch.liquid:113-119`, `render-metafield.liquid:13-35`, `product-media.liquid:145-149`, `main-gift-card.liquid:2,4,12`, `main-article.liquid:41-47`, `header.liquid:606-628` — all explicitly emit width/height, confirmed fine.

---

## 2. Web font loading (FOUT-driven reflow)

- **`layout/theme.liquid:35-40`** — six `font_face` calls all pass `font_display: 'swap'` (good — FOUT not FOIT).
- **`layout/theme.liquid:425,429`** — only `body_font` and `heading_font` get `<link rel="preload" as="font" fetchpriority="high">`. `navigation_font` (declared line 40, used lines 118-120) has **no preload**, so if it differs from body/heading it downloads late and the nav text reflows after first paint.
  **Fix:** add a third guarded preload link for `settings.navigation_font | font_url`.
- **`layout/theme.liquid:36-38`** — `body_font_bold`, `body_font_italic`, `body_font_bold_italic` are declared but never preloaded; only the regular weight is. Bold/emphasized above-the-fold text (headings-in-body, prices) will swap later than the base weight, causing a secondary shift.
  **Fix:** preload the bold variant if it's used above the fold.
- No custom `@font-face` overrides or third-party font CDNs (Google Fonts etc.) found anywhere in the repo — all fonts are Shopify-hosted, so no render-blocking external font risk.
- Fallback stacks use Shopify's metric-adjusted `font.fallback_families` — reasonable as-is, no `size-adjust` tuning needed on top.
- **`layout/theme.liquid:419-420`** — `main.css` is preloaded but still loaded as a blocking stylesheet; `dark-mode.css` is neither preloaded nor deferred — a second render-blocking stylesheet before first paint. Minor, but widens the pre-paint window.
- Note: `layout/theme.liquid.bak-2026-07-03-quickadd-layout` and `layout/password.liquid` mirror the same preload gaps — apply the same fixes there if those files are live.

---

## 3. Dynamically-injected / late-loading UI

### Confirmed real CLS bugs
- **`sections/recently-viewed.liquid:84-196`** — the `<recently-viewed>` custom element renders with **zero height** (no heading, no skeleton) except on `/search`. `initLazyScript` fires a `fetch()` ~500px before viewport, then does `this.innerHTML = el.innerHTML` (line 161), inserting a full heading + product grid into previously-empty space, shifting everything below it.
  **Fix:** reserve a min-height/skeleton sized to the expected row/card layout.
- **`sections/product-recommendations.liquid:88-130`, `assets/product-recommendations.js:7-27`** — identical pattern: `<product-recommendations>` starts empty, fetch + `this.innerHTML = el.innerHTML` (line 20) injects heading/grid with no placeholder. Confirmed no `min-height`/`aspect-ratio` CSS targets this host.
  **Fix:** same — reserve space before the fetch resolves.
  *(Stale backup `sections/product-recommendations.liquid.bak-2026-07-03-quickadd-layout` has the same issue but isn't live — ignore unless restored.)*

### Verified safe (no action needed)
- **Cart drawer / quick-add / predictive search / age-verification popup** — all removed from normal flow via `transform`/`visibility` (`.drawer` in `assets/main.css:4254-4262`) or `fixed inset-0` overlay (`age-verification-popup.liquid:71`). Toggling these causes no layout shift.
- **Slideshow/hero** — `sections/slideshow.liquid:70-79` sets `.image-banner{min-height:<setting>px}` server-side; slides are pre-styled full-width, not a stacked list that collapses on JS init. Nav arrows are `position:absolute`.
- **Scrolling banner/marquee** — `sections/scrolling-banner.liquid`/`scrolling-promotion.liquid` set image dimensions inline via computed `style="width:...;height:..."`; animation is a CSS transform, not a height change.
- **Announcement bar** — server-rendered in flow at top of `<body>`; every slide is `flex:0 0 100%` up front (`assets/announcement.css:108-125`), so the carousel JS only scrolls between pre-sized slides.
- **Sticky add-to-cart panel** — `sections/main-product.liquid:878` renders already `fixed bottom-0`; JS only toggles a class that animates `transform`/`opacity`.

### Minor watch item
- **`assets/main.js:169-179,1301-1323` (`setHeaderHeight`)** — measures live header+announcement height into a `--header-height` CSS var. Not a first-paint CLS source itself, but any section using `calc(var(--header-height))` with no fallback could show a brief 0-height flash before this runs. Worth grepping `var(--header-height)` usages for a missing fallback value.

---

## 4. JS-driven style/DOM mutations after paint

- **`assets/video.js:12-14,217-224`** — on `connectedCallback`, `setupIframe()` runs:
  ```js
  if (this.autoplay && !this.naturalWidth) {
    this.style.width = `${this.clientHeight * 1.7778}px`;
  }
  ```
  This sets width from the *current* rendered height immediately on connect (before the iframe/video loads). If the container's height itself depends on width (common for hero sections sized by viewport width), this creates a feedback resize after first paint.
  **Fix:** reserve size via CSS `aspect-ratio: 16/9` on the host instead of computing width in JS.

- **`assets/main.js:169-178` (`setHeaderHeight`)** — only recalculates on `DOMContentLoaded`/`resize`, not after web fonts finish swapping. If the header's row height changes once fonts swap in, dependent elements using `--header-height` (e.g. article sidebar offsets in `assets/article.css`) can jump.
  **Fix:** also recompute on `document.fonts.ready`, or reserve header height via server-rendered inline CSS.

- **`assets/main.js:2456-2459`** — re-triggers `setHeaderHeight`/`setViewportHeight` on a blind 6-second `setTimeout` after load. If anything shifted in that window, dependent CSS vars re-layout well after paint, which can itself read as a delayed shift.
  **Fix:** drive recalculation off a `ResizeObserver` on the header instead of a timer.

- No third-party app-embed, reviews, or currency-selector scripts were found injecting unsized content anywhere in `sections/`, `snippets/`, or `blocks/*.liquid` — this vector is currently clean in this theme export.
- Accordion/drawer height writes (`assets/main.js:421-466,1925-1970`, `product-comparison-grid.js:26-57`, `dockable-side-drawer.js:109-200`) all fire from user interaction (click/scroll), not on load — excluded from CLS scoring and not a concern.
- No `document.fonts.ready` listeners exist anywhere in `assets/*.js` — the theme currently relies solely on `font-display: swap`, consistent with section 2 above.

---

## Recommended fix order

1. Header logo dimensions (`sections/header.liquid:219`) — every page, above the fold, quick fix.
2. Reserve space for "related products" and "recently viewed" (`assets/product-recommendations.js`, `sections/recently-viewed.liquid`) — biggest measured-CLS contributors on PDP/collection-heavy sessions.
3. Footer logo dimensions (`sections/footer.liquid`).
4. Fix hero/background video width computation (`assets/video.js`) — switch to CSS `aspect-ratio`.
5. Add missing font preloads (`navigation_font`, bold/italic weights) in `layout/theme.liquid`.
6. Standardize the `image_url | image_tag` chain everywhere it's missing height (cart, predictive search, quick order, swatches, icon uploads) — route through `snippets/image.liquid` for consistency.
