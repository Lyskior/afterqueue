# Local preview

Node.js 20.9 or newer and npm are required.

1. Run npm install.
2. Run npm test.
3. Run npm run dev and visit http://localhost:3000.

The starter uses an in-memory sample catalog and fictional player accounts. It has no live login, storage, integrations, or production compatibility verification yet. The external Steam cover URLs are subject to availability. No secret values are needed for the demo.

## Next integration
Create a Supabase project and configure email/password authentication, then add database migrations and access policies before allowing real user data. Set the project URL and publishable key as deployment environment variables. Add Steam, IGDB and YouTube credentials server-side as needed. Keep all service secrets out of the public repository.

The initial profile is a lightweight heuristic, not a calibrated probability. Group decisions will be recorded separately from individual feedback once authenticated group persistence is implemented.
