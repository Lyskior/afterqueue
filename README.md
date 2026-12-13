# AfterQueue

**Find your game. Find your squad.**

A group-first gaming discovery platform. Combine friends' libraries, learn individual and group preferences, and find games that fit everyone's devices, budget and party size.

## Development scope

- Account registration, sign-in, and private user data with Supabase Auth and row-level security.
- Steam library imports (subject to library visibility) and manual game search with cover previews.
- Individual gaming profiles derived from library tags, playtime and explicit feedback.
- Separate group profiles derived from collective decisions; individual votes affect only their authors.
- Group recommendations based on preference fit, fairness, ownership, budget, party size and verified compatibility.
- Game detail pages with linked evidence, platform support, storage/spec requirements, Steam concurrency, pricing and gameplay videos.

## Data rules

Never infer crossplay from platform availability. Distinguish unknown compatibility from incompatible hardware. Steam concurrent users are not total cross-platform players. Cost and hardware rejection should not be treated as a dislike of a genre. Store credentials in environment variables, never in Git.

## Status

Initial development; not deployed. Live integrations require project credentials and verification.
