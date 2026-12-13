# Expansion setup and verification
Run migrations 011 and 012 after all previous migrations (including 010). Migration 011 enables live queue, opt-in activity, party emblems/invites, profile banners and preference history. Migration 012 enables persistent chat replies and reactions and shared profile banner styling.
- Live queue is opt-in, public-profile only, expires after 15 minutes, polls every 5 seconds. It suggests people, not guaranteed or automatically created squads.
- Activity feed starts collecting only after opt-in and only displays to accepted friends; imported playtime is not Steam live telemetry.
- Invite links are owner-controlled bearer tokens valid for 24 hours. Joining requires sign-in, a username, explicit acceptance and block checks.
- Recap begins collecting daily tags after migration. Recent connections use request creation date and completed-session counts use RSVP, not verified attendance.
- Deck uses real IGDB related titles, positive feedback seeds and saved wishlist; skips are temporary.
- Price watch is an on-demand US Steam price comparison stored in local browser storage, not background tracking or notifications. Store price caching may delay changes.
- PWA includes a manifest and network-only service worker; private account data is not cached. Install support depends on browser.
- Sound defaults off; motion preferences are local and reduced-motion is respected. Winner reveal is a visual effect, not proof of unanimous agreement.
- Browser and database integration tests are still required. Run npm test and npm run build locally or in CI.
