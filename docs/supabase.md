# Supabase integration

1. Run supabase/migrations/202612100001_initial_private_data.sql once in the SQL Editor of the new project. Confirm it succeeds.
2. Enable email/password signup in Authentication. Email confirmation is recommended for public deployments.
3. Configure environment variables NEXT_PUBLIC_SUPABASE_URL (base URL without /rest/v1) and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the host or .env.local. Do not use the service-role key.
4. Set the Authentication Site URL to the deployment origin; add only necessary redirect URLs.
5. Install dependencies and run npm test and npm run build; deploy and visit /account. Test two accounts, ensure libraries, devices and votes remain isolated.

The landing page remains a sample-data demo. /account supports real email/password authentication, private profile/library/device/vote persistence and library-based taste profiles. It uses the sample game catalog only. No live Steam linking or group sharing yet. No end-to-end test against a real Supabase project has been performed.
