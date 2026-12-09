# Accessibility

## Navigation and presentation

- Skip links allow keyboard users to reach the main content. The landing uses a heading, labeled hero region and real links for **Check a message** and **Try an example**.
- Storm photography is decorative. The headline, links and summary remain HTML, with a dedicated scrim behind the copy.
- Browser layouts adapt from phones to desktop. The checker stacks its form and evidence on small screens.
- Controls use native link, button, select and textarea semantics. Visible focus is styled for both light surfaces and the dark hero.

[Landing](src/client/pages/landing.tsx) · [Styles](src/client/styles.css) · [Checker](src/client/pages/workspace.tsx)

## Form and evidence

Form labels name the message field and district selector. Relevant help stays next to the inputs. Loading and results use status announcements. Failures use an alert message. The evidence selector exposes its pressed state, and each verdict has a text label. Each page sets its own document title, and the character counter is part of the message field's description. Links that open a new tab say so to screen readers. Forced-colors mode keeps button borders and focus outlines visible. The briefing provides a selectable text fallback when clipboard access fails.

[Results and clipboard](src/client/components/results.tsx)

## Checked beyond axe

`e2e/accessibility.spec.ts` runs on desktop and phone viewports and fails the build if any of these regress:

- WCAG 2.2 AA axe scan of the landing page, the checker and the archived example at a 320 px viewport, with no horizontal scrolling (SC 1.4.10 Reflow).
- The WCAG text-spacing overrides (SC 1.4.12) cause no overflow or clipped text.
- Every link, button and field is at least 24 by 24 CSS pixels (SC 2.5.8).
- The checker is reachable by keyboard from the skip link, nothing traps focus and every stop shows a focus indicator (SC 2.1.1, 2.1.2, 2.4.7).
- Hero text over the photograph keeps 4.5:1 contrast against the lightest 1% of the pixels behind it, which axe cannot measure.
- ARIA snapshots pin the landmarks, heading levels and accessible names a screen reader announces.

## Motion and automated checks

The landing photograph is static. Reduced-motion preferences shorten the checker’s state transitions and loading animation. Playwright exercises the landing and archive on desktop Chrome and a Pixel 7 viewport. Axe checks WCAG A and AA rules through WCAG 2.2, and browser assertions check focus and horizontal overflow. [Browser suite](e2e/signalbridge.spec.ts)
