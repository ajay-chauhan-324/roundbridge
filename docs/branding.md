# Brand guidelines

| | |
|---|---|
| Name | **RoundBridge** (one word, capital R and B) |
| Tagline | Connecting talent to opportunity. |
| Description | AI-Powered Open-Source Recruitment & Interview Platform |
| Former name | The Ledger (historical references only) |

## Mark

A bridge (an arch over a deck) joining two round nodes: talent and opportunity, connected
round by round. It sits on a rounded-square tile in the accent color.

| Asset | Use |
|---|---|
| `client/public/favicon.svg` | Browser tab icon; adapts to light and dark system themes |
| `client/public/brand/roundbridge-mark.svg` | Vector mark for documentation and external use |
| `client/public/brand/roundbridge-mark-512.png` | Raster mark (512 px, transparent corners) |
| `client/public/apple-touch-icon.png` | iOS home-screen icon (180 px) |
| `client/public/og-image.png` | Social preview (1200 × 630) |
| `client/src/components/brand/Brand.tsx` | `BrandMark` and `Wordmark` React components (theme-aware) |
| `client/src/lib/brand.ts` | Name, tagline and description constants |

The PNG assets are generated from the same geometry as the SVG (32-unit grid: tile radius 8,
nodes r = 3.25 at (8.5, 21.5) and (23.5, 21.5), stroke 2.5).

## Color and type

| Token | Light | Dark |
|---|---|---|
| Accent (`--color-amber-600`) | `#B5622A` | `#D98A4C` |
| Paper (`--color-paper-50`) | `#FBF7F0` | `#17140F` |
| Ink (`--color-ink-900`) | `#211D17` | `#F3ECE0` |

- Wordmark: IBM Plex Mono, medium weight, in ink color. In product headers it is the mark
  followed by "RoundBridge" and an optional area label ("· Recruiter", "· Admin").
- UI text: IBM Plex Sans.
- Do not use the accent color for small text (contrast); use it for the tile, icons, borders
  and focus rings.

## Usage

- Keep clear space around the mark of at least a quarter of its width.
- Do not recolor the mark outside the token palette, add effects, rotate or stretch it.
- Write "RoundBridge" in running text; do not abbreviate to "RB" in the product.

## Technical identifiers that keep the old name

Calendar event UIDs (`<id>@the-ledger`, `<id>@theledger`) are unchanged so calendar apps update
existing events instead of creating duplicates. Cookie names, database names, API routes and
Socket.IO namespaces never contained the product name and are unchanged.

## Trademark

"RoundBridge" is used as a project name. No trademark registration or domain is claimed by
this repository; check availability before using the name commercially.
