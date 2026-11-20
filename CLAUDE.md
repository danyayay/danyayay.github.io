# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a personal academic portfolio website for Danya Li, hosted on GitHub Pages (danyayay.github.io). It is a **pure static site** — no build tools, no npm, no frameworks. All files are served directly to the browser.

## Development

No build step is required. Open `index.html` directly in a browser, or serve locally:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

There are no lint, test, or CI commands.

## Architecture

The site is a single HTML page (`index.html`) with all sections rendered inline:

1. **Navigation** — fixed header with responsive hamburger menu (JS-driven toggle); desktop links live in `.nav-links`, mobile links in `.nav-mobile` (update both)
2. **Hero/About** — bio paragraphs, photo (Lego avatar swaps to real photo on hover), and location (map pin, `.contact-loc`) + contact links under the photo (left-aligned to the photo's edge). Research interests are in the bio text; there is no News feed
3. **Publications**: a plain list grouped by category like an academic CV (Working Papers → Journal Articles → Conference Papers → Workshop & Symposium Papers), each a `.subsection-title` + `.pub-list`. Each `.pub-item` = `.pub-item-title` (optional `.pub-tag-award` badge), `.pub-item-meta` (APA-style authors with own name in `<strong>`, then venue in `<em>`, year), and an optional `.pub-item-links` row. No figures here (visuals live in Projects). Under-review papers say only "Under review", never the target venue. The `.pub-card` CSS is legacy/unused
4. **Projects** — `.project-grid` of `.project-card` links: just two cards, the Faroe planner (side project, `.pub-tag-side`) then the "Human–AV Interaction Study Explorer" (the H-AVI survey paper website). GazeX and EgoCross-VLM were removed on purpose and stay reachable only via their publication links. Thumbnails `figures/proj-*.jpg` are 800×450 (16:9) JPEGs: the paper's flow chart for H-AVI, a site screenshot for Faroe. Titles follow "Name: short descriptor" on one line. The sites' sources live in sibling folders under `../` (e.g. `../faroe-islands-planner.github.io`)
5. **Education** — timeline (`.experience-list` / `.exp-item`); institution is the `h3` headline, degree + location in `.item-sub` (`.sub` / `.loc`), labeled rows in `.exp-details` (Thesis, Advisors, Group). No GPAs
6. **Experience** — same timeline layout; non-degree roles only, kept short (PhD lives in Education, TA in Teaching)
7. **Awards & Teaching** — `.subsection-title` blocks, each with an `.edu-list` of `.edu-item` rows (date | content)
8. **Duck Pond** — interactive canvas Easter egg at the bottom; ducks are spawned on click, physics-simulated (gravity, waypoint movement, collision), and a special animation fires when >180 ducks are active

Sections alternate backgrounds starting with `.section-alt` right after the hero (Publications, Education, Awards = alt; Projects, Experience = plain). The `.section-alt` border is what visually divides sections, so two plain sections must never be adjacent. Section headings are unnumbered (no `.section-label`).

### Content principle

Recruiters already have the CV, so the site should complement it rather than mirror it: favor things a PDF can't show (project websites, demos, figures, personality) and keep CV-style sections concise.

### CVs are private

`cv_*.pdf` files in this folder are private source material for site content and are gitignored. **Never link, commit, or publish a CV**, and never copy phone numbers, home addresses, or referee contacts onto the site.

### Key files

| File | Purpose |
|------|---------|
| `index.html` | Entire site — markup, inline `<style>` overrides, and all JavaScript |
| `style.css` | All styles — CSS variables, layout, animations, responsive breakpoints |
| `figures/` | Profile photo, publication figures, and project thumbnails (`proj-*.jpg`) |
| `cv_*.pdf` | Private CVs (gitignored, never publish) |
| `.gitignore` | Ignores `papers/`, `.DS_Store`, and CV PDFs |

### Styling conventions

- Color palette defined as CSS variables at `:root` in `style.css` — use these rather than hardcoded values
- **Type scale** is also in `:root`: `--fs-body`, `--fs-item` (all item headings), `--fs-sub`, `--fs-body-sm`, `--fs-meta`, `--fs-label`. Use these vars, not raw rem sizes, so sections stay consistent
- Every entry in Education / Experience / Awards / Teaching follows one pattern: Playfair `h3` headline → `.item-sub` line (`.sub` = degree/organization in bold red Nunito, optional `.loc` in muted mono) → details/description. Inline links in the hero bio and inside `.exp-details` rows are deliberately quiet (text color + faint underline, red on hover) so the red `.sub` line stays the emphasis
- Publication accent stripe colors come from `.pub-card:nth-child(n)::before` rules in `style.css` (by position, not per card)
- Fonts loaded from Google Fonts: **Playfair Display** (headings), **Nunito** (body), **Space Mono** (metadata/labels)
- Responsive breakpoints: 768px (tablet — hamburger nav, hero stacks) and 480px (mobile — font size reductions)
- Scroll-reveal animations use `IntersectionObserver` in `index.html`

### Analytics (GA4)

GA4 tag `G-9Y1QGWK1E5` is in `<head>`; custom events come from the "Analytics" block in the `index.html` script. Add `?ga_debug` to the URL to log events to the console and GA4 DebugView. One delegated click listener classifies every outgoing link by where it sits in the DOM, so new links are tracked automatically:

| Event | Fires on | Params |
|---|---|---|
| `contact_click` | `.contact-links` links; copying the email | `method` (email, email_copy, google_scholar, linkedin, github) |
| `publication_click` | links in `.pub-item-links` | `paper` (`data-paper`), `link_type` (from link text), `pub_category` (from the `.subsection-title`) |
| `project_click` | `.project-card` | `project` (`data-project`) |
| `external_link_click` | any other external link | `link_text`, `section` |
| `scroll_depth` | 25/50/75/90% of page | `percent_scrolled` |
| `read_complete` | reached 90% and 30 s with the tab visible | none |
| `section_view` | a `section[id]` is on screen for 1 s | `section` |

All events also send `link_url` where it applies. New project cards need a `data-project` ID.

### Adding a publication

1. Copy an existing `.pub-item` into the right category's `.pub-list` in `index.html` (newest first)
2. Update title, authors (APA style, `<strong>Li, D.</strong>`), venue, year, and links
3. Set `data-paper` to a short kebab-case ID (reuse the same ID for other versions of the same work, e.g. workshop + journal); analytics reports clicks by it
4. Verify titles against Crossref/arXiv; use the published title

### Adding teaching, awards, or service entries

Copy an `.edu-item` inside the relevant `.edu-list` under Awards & Teaching. For a new category (e.g. Academic Service, Grants), add an `<h3 class="subsection-title">` plus its own `.edu-list`, and update the section/nav title if needed.
