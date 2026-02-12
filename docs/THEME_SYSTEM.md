# ClauseGuard Theme System

This document lists the full visual theme and flow style used in the app.

## 1. Design Direction
1. Tone: clean, modern, trustworthy, legal-tech utility.
2. Visual style: soft surfaces, subtle depth, low-noise gradients.
3. Brand accent: teal (not purple) for clarity and safety signals.

## 2. Typography
1. Display font: `Space Grotesk` (`--font-display`) for headings.
2. Body font: `IBM Plex Sans` (`--font-sans`) for UI/content readability.
3. Heading style: slightly tighter tracking for modern feel.

## 3. Color Tokens (`:root` in `src/app/globals.css`)
1. `--background`: app canvas.
2. `--surface`: primary card background.
3. `--surface-soft`: secondary muted panels.
4. `--foreground`: main text.
5. `--muted`: secondary text.
6. `--accent`: primary CTA/interactive brand color.
7. `--accent-strong`: high-contrast accent text.
8. `--accent-soft`: low-emphasis badges/highlights.
9. `--border`: global border color.
10. `--danger`: destructive/error text color.

## 4. Global Motion and Atmosphere
1. Background atmosphere: two radial gradients for depth.
2. Motion: spinner + pulse progress bars only where meaningfully tied to loading.
3. Transition policy: quick, low-distraction color/hover transitions.

## 5. Reusable UI Primitives
1. `.surface-card`: primary panels.
2. `.surface-card-soft`: secondary panels.
3. `.btn-primary`: primary action.
4. `.btn-secondary`: secondary/neutral action.
5. `.input-field`: form inputs with consistent focus ring.
6. `.pill`: contextual status labels.
7. `.text-subtle`: muted text utility.
8. `.container-standard`: consistent responsive content width.

## 6. Flow UX Decisions
1. Landing:
   - Hero card with clear value proposition and dual CTA.
   - 3 feature tiles for expectation setting.
2. Dashboard upload:
   - 3-step flow cards (`Upload -> Analyze -> Review`) above drop-zone.
   - Progress strip shown during upload/queue action.
3. Analysis status:
   - Step indicators (`Extract text`, `Analyze clauses`, `Build report`).
   - Long-running notice for slow jobs.
4. Results:
   - Card-based sections for risk score, summary, red flags, table, actions.
   - Line-level references rendered as `Lx` / `Lx-Ly`.
5. History/Billing:
   - Consistent card/list styling and cleaner action hierarchy.

## 7. Accessibility and Legibility
1. Strong contrast for body text against surface colors.
2. Focus rings enabled through `.input-field`.
3. Button states include disabled opacity and clear visual affordance.
4. Layout designed for mobile + desktop with responsive spacing.

## 8. Theme Extension Guidelines
1. Add new colors as variables, not inline hex values.
2. Reuse primitives before creating page-specific styles.
3. Keep animations purposeful; avoid decorative motion noise.
4. Preserve accent family consistency (teal system) across new components.
