# Design: Glowleaf Deal Desk

A daylight console for a busy brand manager. Calm, readable, one primary action per screen. Direction chosen: **warm paper + deep green**.

## Tokens (CSS variables, defined once in `app/globals.css`)
| Token | Value | Use |
|---|---|---|
| `--surface` | `#FBF9F4` | page background (60%) |
| `--surface-2` | `#F1EDE3` | cards, panels (30%) |
| `--text` | `#1F2A24` | body (14.1:1 on surface) |
| `--text-muted` | `#5B675F` | secondary text (5.6:1) |
| `--accent` | `#1F5A43` | primary actions and the one number that matters (10%) |
| `--on-accent` | `#FFFFFF` | text on accent (8.1:1) |
| `--success` / bg | `#245C3C` / `#E1F0E5` | confirmed |
| `--warning` / bg | `#7A4F08` / `#F7ECD3` | waiting, escalated |
| `--danger` / bg | `#9C3425` / `#F8E3DE` | declined, errors |
| `--info` / bg | `#24557F` / `#E1ECF5` | negotiating, invited |
| `--neutral` / bg | `#4A5550` / `#EEF0EA` | no response, pending |
| `--border` | `#DDD6C7` | hairlines |

All text/background pairs checked at 4.5:1 or better.

## Type
Headings: **Newsreader** (serif). Body and data: **Instrument Sans**. Numbers use `tabular-nums`, right-aligned. Scale: 13 / 15 / 17 / 22 / 30 px.

## Space, shape
4px scale (4, 8, 12, 16, 24, 32, 48). One radius (10px). One shadow style: none, hairline borders only.

## Screens
- `/` Deal Desk: upload card, then clock + progress, live board, Needs you, ROI, scorecard, decline reasons. Empty state: upload card alone with the template link. Error state: plain list of problems with row numbers. Phone: single column, board becomes stacked cards.
- `/simulate`, `/outbox`, `/how-it-works`: single column content, same header.
- Motion: none, except a visible focus ring.

## Do / Don't
- No default purple or indigo gradients, glassmorphism or glow.
- No emoji as icons; Lucide at 1.75 stroke, one size per context.
- No hero-plus-three-cards template.
- Accent on about 10% of the screen: primary actions and the one number that matters.
- Status is never colour alone: every chip has an icon and a label.
- One radius, one shadow style, one spacing scale.
- No coloured side stripes on cards; no gradient text; no buzzwords.
- Avoid overused fonts (Inter, Roboto, Geist, Plus Jakarta Sans, Space Grotesk, Fraunces).
- Data views: text left, numbers right with tabular figures.
