# FXSnap deployment guide

## 1. Push the app to GitHub

```bash
cd mobile
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

## 2. Host the backend

### Recommended options
- Vercel for the API layer
- Railway, Render, Fly.io, or Azure App Service if you want a long-running Node process
- Make sure the app exposes port 3000 for non-Vercel platforms
- Set the environment variables from .env.example in the deployment platform secret manager

### Vercel deployment
1. Open Vercel and create a new project.
2. Set the project root to the mobile folder.
3. Add the following environment variables:
   - OPENROUTER_API_KEY
   - OPENROUTER_MODEL (text model for strategy generation)
   - OPENROUTER_VISION_MODEL (OpenRouter vision model, e.g. `openai/gpt-4o-mini`)
   - FXSNAP_CHART_MAX_AGE_MINUTES (optional stricter cap; per-timeframe screenshot age limits default to M15 60 minutes, H1 4 hours, H4 12 hours, D1 48 hours, and unknown timeframes 60 minutes)
   - OPENROUTER_SITE_URL
   - OPENROUTER_APP_NAME
   - GEMINI_API_KEY (Google Gemini key for chart analysis)
   - GEMINI_VISION_MODEL (default `gemini-1.5-flash`)
   - ALPHA_VANTAGE_API_KEY
   - TWELVEDATA_API_KEY (live forex quotes and candles)
   - FINNHUB_API_KEY (forex news; optional paid economic-calendar fallback)
   - REVENUECAT_SECRET_API_KEY
   - REVENUECAT_ENTITLEMENT_ID
   - FXSNAP_AUTH_SECRET

   - EXPO_ACCESS_TOKEN (Expo access token used only by the backend to submit push messages)
   - NOTIFICATION_CRON_SECRET (long random secret required by the notification dispatch job)
   - SUPABASE_URL (required durable server-side store)
   - SUPABASE_SERVICE_ROLE_KEY (server-only; never expose this to the mobile app)
   - SUPABASE_KV_TABLE (optional, defaults to `fxsnap_kv`)
4. Deploy.

The mobile app targets `https://fxsnap.vercel.app` for all API requests. Deploy the backend at that URL before releasing a mobile build.

The calendar prototype uses the public weekly JSON feed at `https://nfs.faireconomy.media/ff_calendar_thisweek.json`, cached for up to five minutes by the backend/CDN. This is an unofficial feed with no documented API service level; verify Forex Factory's data redistribution terms before including it in a public release. The app labels the source as a prototype. If the public feed is unavailable, the backend can fall back to Finnhub when a `FINNHUB_API_KEY` with calendar access is configured. Finnhub's calendar endpoint may require a paid plan.

### Push notifications

1. In Firebase, create an Android app with package name `com.fxsnap.mobile` and download its `google-services.json`. Enable the Firebase Installations API and Firebase Cloud Messaging Registration API in that Firebase project. If the API key is restricted, allow the Play app signing SHA-1 and the APIs required by Firebase.
2. Provide that file to EAS as a **file-type** Production environment variable named `GOOGLE_SERVICES_JSON`. The app config validates that it contains a Firebase Android client for `com.fxsnap.mobile`, then adds it to the native Android build without storing its contents in source control. A production EAS build now fails early if the file is missing. For local Android builds, set `GOOGLE_SERVICES_JSON` to the local file path; `google-services.json` is ignored by Git.
3. In EAS Android credentials, configure Firebase Cloud Messaging V1 with a service-account JSON from the same Firebase project as `google-services.json`. The app package, Firebase project/sender ID, and FCM V1 service account must match. These are separate from the Expo project ID in `extra.eas.projectId`.
4. Build and distribute a new development or production app after configuring credentials, then install that build and test there. Expo Go uses Expo's own native app configuration and does not verify this app's Firebase credentials. Remote pushes on Android require an EAS development or production build.
5. Store `EXPO_ACCESS_TOKEN` as a Supabase Edge Function secret for Community delivery. Set `EXPO_ACCESS_TOKEN` and `NOTIFICATION_CRON_SECRET` in the backend's production environment for scheduled campaigns and authenticated dispatch. Do not add any of these values to an `EXPO_PUBLIC_*` variable.
6. Run the current `server/supabase-kv.sql` in the production Supabase SQL Editor before deploying the backend. Configure an external cron service to send a `POST` request to `/api/notifications/dispatch` at least once per minute with the `x-notification-secret` header set to `NOTIFICATION_CRON_SECRET`. This retries queued Community activity notifications, runs existing app notification campaigns, and drains due paywall-reminder jobs.
7. During onboarding, users can grant the operating system notification permission for normal FXSnap app updates. Notification categories can be managed in Settings, and users can opt out there. Push tokens are registered to the installation ID and pseudonymous device account. Multiple installations remain independently registered. Community activity notifications are enabled by default for push-enabled devices and can be disabled separately. Replies and reactions are sent only to the author of the target post or reply, excluding the acting account; new-post notifications retain community-wide fan-out.

### Supabase Edge delivery for Community pushes

The backend also schedules nine opt-in paywall reminders at 10 minutes, 25 minutes, 1 hour, 3 hours, 16 hours, 24 hours, 2 days, 3 days, and 7 days after an eligible paywall visit. The current `server/supabase-kv.sql` migration creates the durable queue and service-only RPCs required for this sequence. Reminders use no expiry/countdown claim, stop when Trading reminders are disabled or RevenueCat confirms Pro, and are deferred if entitlement verification is unavailable.

The database triggers enqueue Community posts, replies, and reactions in `fxsnap_community_push_queue`. Replies and reactions target push-enabled devices belonging to the author of the replied-to or reacted-to message; the actor is excluded. New-post activity retains its existing community-wide fan-out. The backend invokes the `community-push` Edge Function to claim the queue, deliver through Expo Push Service, store Expo receipt IDs, log ticket/receipt error codes without logging tokens, and remove devices that return `DeviceNotRegistered`.

1. Run `server/supabase-kv.sql` in the production Supabase SQL Editor to add device ownership columns and the receipt table. Existing device rows retain their installation association.
2. Set `EXPO_ACCESS_TOKEN` in Supabase Dashboard → Edge Functions → Secrets. The function uses Supabase's server-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; never put either key in the mobile app.
3. From the repository root, link the Supabase CLI to the production project and deploy `supabase/functions/community-push` with `supabase functions deploy community-push`. Gateway JWT verification is disabled because the function authenticates the trusted backend by constant-time comparison against the server-only service-role key itself. Keep that key only in Vercel and Supabase Edge Function secrets; never expose it in the app.
4. Deploy the Vercel backend after the function is live. Verify Vercel production `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` match the Edge Function project and secret. The existing notification dispatch cron and immediate post/reply/reaction path will invoke the Edge Function; retention campaigns remain on the existing backend.

Reply/reaction notification routing is handled by the database and backend; no mobile app rebuild is required.

### Supabase storage setup

Run `server/supabase-kv.sql` once in the Supabase SQL editor. This creates the shared key-value table and the per-device `fxsnap_push_devices` table used for Expo tokens and notification preferences. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the Vercel Production environment. Push token registration and campaign dispatch require these Supabase credentials; Redis is not used for push notifications. Keep the service-role key server-side only.

### Community production setup

Community is disabled until its schema is present. Before enabling it:

1. If Community is already enabled in production, set `FXSNAP_COMMUNITY_ENABLED=false` and redeploy first. Verify Community writes are disabled before applying the migration so the legacy reaction table can be safely converted without concurrent writes.
2. Apply the latest `server/community.sql` to the production Supabase project. It creates/updates the Community tables, profile-photo and comment-count support, member-count function, post view/share counts and private deduplication records, persistent repost and saved-post relationships with transactional toggle RPCs, poll votes with a transactional voting RPC, durable Community push queue, presence/realtime support, and the five-reaction single-selection constraint and transactional RPCs. The API enforces 3–20-character usernames and the database keeps names case-insensitively unique; its wider storage check preserves any usernames created by older app versions. The migration maps legacy `like`, `helpful`, `insightful`, and `interesting` reactions to Love, Clap, Wow, and Funny; if an account has multiple old reactions on one post, it retains the earliest one. It also enables RLS with client access restricted; configures realtime; provisions the public Community image bucket; and hides the old static starter posts.
   Engagement uses `POST /api/community/views` with batches of up to 30 post IDs, `POST /api/community/messages/:id/reactions` with one of `love`, `fire`, `funny`, `clap`, or `wow`, and `POST /api/community/messages/:id/shares`. The feed submits views only after the documented 60%-visible, one-second dwell; the database deduplicates by account/post for 24 hours, excludes author views, and exposes aggregate counts. New counts update across the feed via realtime. Successful text shares are deduplicated per account/post for 30 seconds.
   The backend also serves newest-first Latest and recent-engagement Trending feeds, account-private Saved posts, poll publication and voting, and reversible post saves. Polls use the normal Community message endpoint and store vote records separately from the public poll payload.
3. Confirm the Vercel Production environment already has `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The privileged key must remain server-only.
4. Deploy the updated backend with Community still disabled, then set `FXSNAP_COMMUNITY_ENABLED=true` and redeploy. Users join with the app's pseudonymous device identity and a chosen Community username; there is no mandatory registration or beta allowlist.
5. Set `FXSNAP_COMMUNITY_ADMIN_SUPABASE_USER_IDS` to the approved moderator Supabase user IDs only. Leave it empty if no additional moderators are approved.
6. Check the feeds (including Trending ranking, Latest ordering, and per-device Saved visibility), post view counts (including author exclusion and repeat-impression deduplication), each reaction and reaction replacement/removal, text sharing, comments/replies, poll creation/vote replacement, save/unsave, report flow, account deletion, and image upload with at least two distinct device identities. Confirm that a reply or reaction creates an in-app notification and sends a push only to the author of the target post/reply, and that the actor receives no notification. Confirm the resulting Vercel deployment and Supabase project are the same ones targeted by the production app.

The app now includes backend-backed post/member/topic search, member profiles, and a dedicated in-app notification screen. These use the existing authenticated API and Community tables; no member-to-member private messaging is added.

Keep the flag false until the migration is applied and verified. Publish a new Android build after deploying the backend to expose these UI changes, profile photos, persisted comment counts, post engagement, reposting, saved feeds, polls, multi-reactions, and own-post edit/delete actions; backend activation alone does not publish client changes. The text share flow increments the share count only when the native share API reports a completed share. Expo's image-share API does not distinguish completion from cancellation, so image-sheet launches are not counted.

### Anonymous account deletion

The mobile app uses a persistent device identity and creates a pseudonymous server profile automatically; there is no customer registration or Supabase Auth account. A Community username creates a durable Community profile associated with that device account.

1. Apply `server/account-deletion.sql` after `community.sql`, `supabase-kv.sql`, `eventSpaces.sql`, `system-announcements.sql`, and `supportInboxAttachments.sql` when that support migration is installed. The function is executable only by `service_role`.
2. Deploy the backend containing `DELETE /api/account`. Keep `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the server. The endpoint removes the account's Community and support data, cloud backup, push registration and receipts, server telemetry, and associated Community/support media; it revokes issued API sessions.
3. Build the client containing **Profile → Delete account**. Confirm that the screen explains permanent deletion and that Apple subscriptions are not canceled.
4. On an iPhone, create a fresh guest profile, set a Community username, create Community data, then delete the account. Verify the profile/content/media and local data are removed, the old API session is rejected, and the user can continue as a guest. Verify RevenueCat purchase restoration still works because the installation ID and RevenueCat identity remain unchanged.

### Events spaces foundation

The Events tab now reads published public sessions from the backend and refreshes when Supabase Realtime reports a space change. Authorized admins can create drafts, schedule and publish sessions, start a new space directly into a LiveKit room, edit unpublished or scheduled details, open a scheduled session's waiting room, cancel sessions, and archive cancelled/ended records. LiveKit Cloud powers audio rooms, with short-lived server-signed join tokens, listener-first permissions, waiting-room admission, speaker requests, host controls, and explicit session start/end.

1. In LiveKit Cloud, open your FXSnap project and copy its secure Project URL, API key, and API secret. Add these backend-only environment variables to the production API host:
   - `LIVEKIT_URL` — the project `wss://...` URL.
   - `LIVEKIT_API_KEY`.
   - `LIVEKIT_API_SECRET`.
   Do not add these as `EXPO_PUBLIC_*` variables or put them in the mobile app. The API secret must remain private.
2. Apply `server/eventSpaces.sql` to the production Supabase project before deploying the API. It creates the event table and server-only participant roster, adds the room-name migration for an already-created event table, enables row-level security, and publishes public event changes to Supabase Realtime.
3. Confirm the backend also has the existing `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `FXSNAP_COMMUNITY_ADMIN_SUPABASE_USER_IDS` settings. Keep the Supabase service-role key server-side and populate the admin allowlist with approved Supabase Auth user UUIDs.
4. Deploy the updated backend only after both the migration and LiveKit environment variables are in place. Admins can schedule a future session (then open its waiting room and start it) or create a new space and start LiveKit immediately. Users join with the app's device-backed identity; users in a scheduled session's waiting room receive no LiveKit token until the host/admin admits them. New attendees enter as listeners with publishing disabled.
5. Build and distribute a new native app after applying the Expo LiveKit plugins. Expo Go cannot run the native WebRTC module. For internal testing, use the configured EAS development profile, for example `npx eas build --platform android --profile development` (or `ios`); production releases need a new native build too. Web Events pages can discover sessions but direct users to mobile to join audio.
6. Test with separate admin/host and listener accounts: enter the waiting room, start the room, admit a listener, verify the listener can hear but cannot publish, request to speak, approve the request, verify microphone publishing works only after approval, leave the room, and end the session. The LiveKit room is deleted when the host/admin ends the session.
7. The current audio phase does not include in-room text chat/reactions, push reminders, or private-room invitations. Private rooms can currently be joined only by their assigned host or an administrator.

Live Events audio plays in the foreground on iOS; stay on the room screen to keep listening. iOS does not declare a background audio mode. Android runs a media-playback foreground service and shows an ongoing notification while connected. Speakers are automatically muted when the app is backgrounded and must turn their microphone back on after returning. This requires a new native iOS/Android build; it cannot be verified in Expo Go or the browser preview. Test foreground audio, backgrounding and returning, notification dismissal on leave, Bluetooth/headphone routing, and interrupted network sessions on physical devices for both platforms before release.

For a browser-only UI walkthrough, run the Expo development server and open `/events?demo=1`. This development-web-only preview lets you create a scheduled sample space in Events management and view it on the Events page; it stores data in that browser only and does not call the backend, Supabase, or LiveKit. It is not a production admin flow or an audio-room test.

### External staff admin console

The staff console is served by the backend at `/admin-console` and is separate from the anonymous customer app. It provides Community report review and moderation, the private support inbox, Event-space management, and system-announcement authoring.

1. Enable the Supabase Auth Email provider and create Supabase Auth accounts for approved staff. Configure the email template to send a confirmation link (`{{ .ConfirmationURL }}`), not a one-time numeric code. The console sends magic links with account creation disabled; a valid Supabase account alone does not grant staff access.
2. Set `FXSNAP_COMMUNITY_ADMIN_SUPABASE_USER_IDS` to the approved staff Supabase Auth UUIDs. The server verifies each bearer token with Supabase Auth and enforces this allowlist on every admin API request. Empty or missing allowlists fail closed.
3. Configure `SUPABASE_PUBLISHABLE_KEY` (or `SUPABASE_ANON_KEY`) on the backend for the console's magic-link request. This is the public client key; never expose `SUPABASE_SERVICE_ROLE_KEY` in the console or mobile app.
4. In Supabase Auth URL configuration, allow the exact callback URL `https://<backend-domain>/admin-console` (and `http://localhost:3000/admin-console` for local testing). The console uses PKCE; the link must be opened in the same browser where it was requested.
5. Deploy the backend, open `https://<backend-domain>/admin-console`, and test with one allowlisted and one non-allowlisted account. Verify Community moderation, support conversation reads/replies/status, Event creation/lifecycle actions, and announcement draft/publish/cancel. The mobile app remains anonymous and does not receive staff credentials.

### System announcements and push notification center

System announcements are stored separately from Community posts and can reach anonymous FXSnap installations without Community membership or push permission. The in-app inbox is scoped to the stable device account ID; push is delivered only to devices that registered an Expo token and enabled notifications.

1. Run `server/supabase-kv.sql` first so the durable push-device and anonymous-device registry tables exist, then apply `server/system-announcements.sql` in the same production Supabase project. The app updates anonymous-device activity on launch; the announcement migration creates account-scoped recipient/read state and assigns eligible published announcements to devices as they become active.
2. Deploy the backend after the migrations are applied. System announcement recipient APIs accept the signed device identity and do not require `FXSNAP_COMMUNITY_ENABLED` or a Community profile. Staff author announcements in the external `/admin-console`; access uses Supabase magic links plus the server-side staff UUID allowlist.
3. Deploy the updated `community-push` Edge Function from the repository root after the migration. It claims bounded announcement push jobs, respects the per-device System announcements preference, records Expo ticket acceptance and delivery receipts, and retries transient failures. Keep the existing `EXPO_ACCESS_TOKEN` and `SUPABASE_SERVICE_ROLE_KEY` secrets server-side.
4. Keep the existing notification dispatch cron enabled; it drains the announcement queue along with the existing Community push queue. Admin publishing also requests an immediate queue dispatch. If Expo is temporarily unavailable, the durable queue retries eligible jobs on later cron runs.
5. In the app, use Settings → Notifications to opt in to push and control System announcements independently from Community activity. The in-app banner and notification-center inbox remain available even if push is denied or disabled. Build and install an updated mobile app to expose the notification preference and announcement details UI.
6. Admin authoring remains restricted to the Supabase Auth UUID allowlist and is not available from the anonymous mobile client.
7. Verify with anonymous devices that the in-app inbox receives selected announcements, read/dismiss state persists, and denied push permission does not affect the inbox. For opted-in devices, confirm push jobs progress from queued/accepted to delivered or failed. Confirm that a foreground in-app banner is compact, auto-dismisses after a few seconds, and does not mark the announcement read until opened.

### Private customer support inbox

Customer support is a persistent, human-to-human conversation inside FXSnap. It does not use the AI support endpoint. User messages are tied to the pseudonymous device account ID; only that account and allowlisted support admins can read a conversation. Message contents are not sent in push notifications.

1. Ensure `server/community.sql` and `server/supabase-kv.sql` have been applied to the production Supabase project. Then apply `server/supportInbox.sql` and `server/supportInboxAttachments.sql`. The migrations update the inbox statuses to Open, Pending, and Resolved; add Community usernames, non-sensitive app/subscription context, and unread timestamps; enable owner-only message reads for Supabase Realtime; and create a private support-media bucket limited to JPEG, PNG, and WebP images of at most 3 MB. Message writes and signed image access continue through the server API.
2. Set `FXSNAP_COMMUNITY_ADMIN_SUPABASE_USER_IDS` to the approved support staff Supabase Auth UUIDs. This same server-side allowlist controls the admin inbox. Never use emails or client-provided admin flags.
3. Keep `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FXSNAP_AUTH_SECRET`, and `REVENUECAT_SECRET_API_KEY` in the backend secret manager only. The admin inbox reports subscription status as active/free/unavailable; it does not retrieve or store payment credentials or full billing data.
4. Users receive reply notifications only if they have opted into push. Notifications contain no support message text. Staff read and reply through the external `/admin-console`; the console does not require customer-app sign-in.
5. Deploy the updated backend and install a new mobile build. Test with two distinct device identities and an allowlisted admin: send a user message with and without a photo, confirm it appears in the admin inbox with unread count/context and the image is visible only in the conversation, reply as admin, verify the user sees the reply while the chat is open, background the user/admin app to verify push, change Open/Pending/Resolved, and confirm a different device cannot read the conversation or access its private media.

For UI work, opening `/community` in an Expo development build (web or Expo Go) uses a clearly labeled local preview identity and in-memory demo posts. Create, react, follow, and comment interactions stay in the app session and reset on reload; this preview does not authenticate against or write to production. It is gated to development builds only and is not a substitute for testing the device-backed mobile app or backend.

```bash
cd mobile
npm install -g vercel
vercel login
npm run deploy:vercel
```

Your API endpoints will be available at:
- https://<your-project>.vercel.app/api/health
- https://<your-project>.vercel.app/api/strategy
- https://<your-project>.vercel.app/api/market-data
```

### Learning Hub onboarding

New learners see a four-screen welcome, curriculum roadmap, Pro Trader learning milestone, and experience-level choice before starting the first Foundations lesson. Completion and the selected level are saved with Learning Hub progress on the device. Learners with existing saved lesson history skip the introduction, and it is not shown again after completion.

The Pro Trader introduction describes an educational milestone only. Badge issuance and display on profiles or other identity surfaces must be implemented and verified separately before presenting the badge as an already-awarded credential.

## 3. Build with EAS

```bash
cd mobile
npm install -g eas-cli
eas login
eas build:configure
npx eas build --platform android --profile production
```

Replace the placeholders in app.json and eas.json with your real Expo project ID and publishing credentials.

## 4. RevenueCat and Play Store

1. Create the products `fxsnap_premium_weekly`, `fxsnap_premium_monthly`, and `fxsnap_premium_yearly` in RevenueCat.
2. Link them to the Google Play subscription products.
3. Attach all three products to the existing Premium entitlement.
4. Set the public SDK keys in the Expo app environment and the secret key on the backend.
5. Test with Google Play internal / license-test tracks.

Set `EXPO_PUBLIC_REVENUECAT_WEEKLY_PRODUCT_ID`, `EXPO_PUBLIC_REVENUECAT_MONTHLY_PRODUCT_ID`, or `EXPO_PUBLIC_REVENUECAT_YEARLY_PRODUCT_ID` if your store product identifiers differ. Configure all three products in App Store Connect, Google Play Console, and the RevenueCat offering. Prices and localized currencies are loaded from RevenueCat. The paywall displays “Save 86%” on the Yearly plan.

## 5. Production checklist

- Add privacy policy, terms, support, and account deletion URLs
- Complete Play Data Safety and App content declarations
- Test purchases, restores, expiration, refunds, camera access, and image analysis on real devices
