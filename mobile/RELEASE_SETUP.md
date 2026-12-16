# FXSnap release setup

## EAS

1. Install and authenticate the EAS CLI with the Expo account that owns the app.
2. Verify that the Expo project referenced by `extra.eas.projectId` in
   `app.json` exists and that the authenticated account has access to it. The
   project ID is already configured there; do not replace it with a placeholder.
3. Confirm `com.fxsnap.mobile` is available and owned by the publishing account.
4. Build with the production EAS profile.

The local `npm run build` command creates a web export. Native release builds use `npm run build:ios`, `npm run build:android`, or `npm run build:all`.
Android release builds use R8 minification and resource shrinking. Test the resulting release build before submitting it, and verify the updated DEX optimization metrics in Play Console. The app does not lock orientation, so include landscape and large-screen layouts in device testing.

## RevenueCat

Configure these exact product identifiers in Apple App Store Connect, Google Play Console, and RevenueCat:

- `fxsnap_premium_weekly`
- `fxsnap_premium_monthly`
- `fxsnap_premium_yearly`

Create the existing `premium` entitlement and attach all three products, then set:

- `EXPO_PUBLIC_RC_IOS_KEY`
- `EXPO_PUBLIC_RC_ANDROID_KEY`
- `EXPO_PUBLIC_RC_ENTITLEMENT_ID`
- `EXPO_PUBLIC_REVENUECAT_WEEKLY_PRODUCT_ID` if the weekly product uses a different identifier
- `EXPO_PUBLIC_REVENUECAT_MONTHLY_PRODUCT_ID` if the monthly product uses a different identifier
- `EXPO_PUBLIC_REVENUECAT_YEARLY_PRODUCT_ID` if the yearly product uses a different identifier
- `REVENUECAT_SECRET_API_KEY` on the server only

Set each country’s weekly, monthly, and yearly price tiers in App Store Connect and Google Play Console. The paywall reads localized prices from RevenueCat and shows “Save 86%” on the yearly plan.

For the Google Play exit offer, create a RevenueCat offering named `exit_offer` with the yearly product as its `$rc_annual` package. Configure the `yearly-exit-20off` Play offer on that product and verify the returned subscription-option ID ends in `yearly-exit-20off`. On Android, the paywall's close button opens a separate FXSnap-branded exit-offer screen only when RevenueCat returns that option at a price below the regular annual price. The screen displays localized first-year and renewal prices and purchases the discounted subscription option; closing it returns to the hard paywall. No countdown is shown because the offer's actual expiry is not configured in the app. It is not available in the web preview or iOS.

Test purchases and restores in Apple Sandbox and Google Play license-test tracks. Test the discounted exit offer with an eligible Play license tester. Do not use the public paywall in production until the backend entitlement endpoint returns verified active state.

## Backend secrets

Set these in the deployment secret manager, not in a committed `.env`:

- `OPENROUTER_API_KEY`
- `ALPHA_VANTAGE_API_KEY` or a licensed replacement provider key
- `FXSNAP_AUTH_SECRET`
- `REVENUECAT_SECRET_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `EXPO_PUBLIC_SENTRY_DSN` for the client build
- `ALLOWED_ORIGIN` for the deployed web client origin

Use HTTPS and set `ALLOWED_ORIGIN` to the real web origin. Rotate any key previously exposed during development.

## Account and community identity

The mobile app has no registration, password, Google sign-in, or Supabase Auth user-creation flow. It creates a random installation ID and uses a signed API session to identify a pseudonymous device profile (`device_` plus a SHA-256-derived ID). The server creates and syncs that profile and a cloud backup automatically; users can use the app without joining Community.

Joining Community requires choosing a username. That creates a persistent Community profile and associates posts, reactions, follows, and other Community records with the same pseudonymous device account. Supabase Auth is used for staff/admin tools and Supabase Realtime configuration, not to register app users.

The in-app **Profile → Delete account** action permanently removes the Community profile and associated user-generated data, cloud app backup, device push registration, and server-side telemetry associated with the installation. It also clears the local profile, app backup, cached Community data, notification preferences, telemetry queue, and current API session. Deletion does not cancel an Apple subscription. The installation ID and RevenueCat identity are retained so the user can continue in guest mode and restore purchases; the next use may create a new empty device profile. Before release, apply `server/account-deletion.sql` after the Community and storage migrations, deploy the updated backend, and verify deletion end-to-end.

See `APP_REVIEW_COMPLIANCE.md` for the verified identity/data flow and a draft App Review response.

## Sentry

Create a Sentry React Native project, set `EXPO_PUBLIC_SENTRY_DSN`, and configure source maps for each EAS release. Verify a test exception on both iOS and Android before launch.

## Before store submission

- In-app legal links point to `https://fxsnapp.app/privacy` and
  `https://fxsnapp.app/termsofuse`. Confirm both hosted pages are reachable
  before release.
- Add support and account-deletion URLs.
- Complete App Store privacy and Google Play Data Safety declarations.
- Test camera, gallery, image upload, billing, restore, expiration, refund/revocation, sharing, offline errors, and small-screen, landscape, tablet, and foldable layouts on real devices.

## Market-data launch scope

The current provider adapter is Alpha Vantage FX intraday data. Until a licensed multi-asset provider and contract metadata are configured, launch only with the supported liquid Forex pairs. Metals, indices, and cross-currency sizing must remain unavailable rather than using guessed tick values. Add the fallback provider adapter, persistent health metrics, stale-data policy, spread/slippage inputs, and circuit-breaker alerts before advertising multi-asset coverage.
