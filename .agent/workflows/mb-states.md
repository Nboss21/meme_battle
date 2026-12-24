---
description: Finish login, feedback, admin removal, fallback states and responsive screens.
---
1. Build a shared accessible dialog using native dialog or an existing accessible primitive. Set title, trap focus, support Escape, lock background scroll and restore focus. Login offers Google via the team's OIDC wrapper, dismiss and retry. Handle redirect errors and expired sessions. Do not build a password form.
2. Implement Stitch success overlay and mobile toast. Announce through a polite live region. Dismiss after about three seconds for nonessential feedback, pause while focused or hovered, clean timers and respect reduced motion. Keep errors actionable.
3. Show shield badge and moderation menu only for verified admin sessions or clearly labeled mock admin. Confirm deletion with the exact caption, author and vote count. Default focus to cancel. Lock pending action. On success remove only that caption, refresh counts and rankings, restore focus to a surviving element and announce. On 403 keep data, refresh permissions and show denial. On 404 reconcile the list.
4. Cover loading skeletons, empty feed, empty rankings, broken image, network retry, session expiry, forbidden action, inline validation and unavailable cache. No endless loaders or false success. Use actual frame copy.
5. Inspect every remaining frame in docs/stitch-map.md. Finish mobile navigation, wrapping, touch controls and modal sizing. Check 320, 390, 768 and 1440px. Verify keyboard-only flow and no overlap at 200% zoom. List unresolved frames with reasons.
