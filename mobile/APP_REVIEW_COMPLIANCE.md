# App Review compliance notes

## Identity and account creation

- Users can open and use FXSnap without registering, entering an email address, or creating a password.
- On first use, the app generates a random installation ID and the backend automatically creates a pseudonymous device profile whose server ID is `device_` plus a SHA-256-derived value. This identity supports cloud backup, app access limits, push delivery, and purchase identity; it is not a Supabase Auth user.
- A user only needs a Community username to join Community. Choosing one creates a persistent Community profile associated with the existing pseudonymous device profile, and Community posts and interactions use that ID.
- The mobile app has no Google, email, password, or anonymous Supabase Auth sign-up/sign-in flow. Supabase Auth is used for staff/admin tools.

Because the installation has a persistent server-side profile and may have a Community username and user-generated content, Apple could reasonably interpret this as account creation even though the app has no registration screen. The app now provides **Profile → Delete account** with an explanation and explicit confirmation.

## Deletion behavior

The deletion endpoint runs privileged operations only on the backend. After the required database migrations are applied, it deletes the Community profile and associated posts/interactions, support conversation and attachments, cloud app backup, push registration and receipts, server telemetry associated with the device, and account-related storage objects. It revokes the active API token and other tokens issued before deletion. The app clears its local API session, profile/cache, app data, notification preferences, and telemetry outbox.

The app retains the installation ID and RevenueCat identity so a user can continue in guest mode and restore purchases. Account deletion does not cancel an Apple subscription; cancellation is managed through the Apple ID subscription settings. A later guest session may create a new empty device profile.

## Image review

The existing onboarding movie contains a phone alongside a Windows laptop/taskbar and must not be included in the iOS app. The iOS onboarding demo now resolves to a platform-neutral illustration rather than that movie; Android continues to use its existing demo. iOS and Android Expo exports were checked: the iOS asset map excludes the movie and the unreferenced Android screenshots, while Android retains the movie. `ob4.jpg` and `test.jpg` contain Android UI but are not bundled in either export. The configured app icon is a platform-neutral FXSnap logo. App Store Connect screenshots, previews, and metadata are outside this repository and still need manual review.

## Release checks still required

- Apply `server/account-deletion.sql` in the production Supabase project after its prerequisite schema migrations, then deploy the backend.
- The Expo iOS and Android JavaScript exports have been inspected; still produce the signed EAS iOS build and inspect the resulting IPA before submission.
- On a physical iPhone, verify first launch without registration, Community username setup/use, explicit account deletion, guest access after deletion, and RevenueCat restore.
- Review App Store Connect screenshots and metadata for Android devices, Google Play UI, or other non-Apple platform imagery.
- Record the requested physical-device evidence. Do not claim deletion or image compliance is production-verified until these checks pass.

## Draft App Review response

> Thank you for the review. FXSnap can be used without creating a conventional login: users do not provide an email address or password. The app does automatically create a pseudonymous device profile so it can retain app data and support guest access. A Community username is only requested when a user chooses to join Community; it is attached to that device profile and is not a separate sign-in credential.
>
> We have added **Profile → Delete account**. It permanently removes the Community profile and associated content, cloud app data, push registration, and other associated server-side data, and clears the app's local profile and session. The user can continue with guest access afterward. Deleting an account does not cancel an Apple subscription; users manage subscriptions through Apple.
>
> We have also replaced the iOS onboarding demo that showed a Windows laptop and non-Apple phone with an iOS-specific, platform-neutral illustration. We reviewed the iOS build and App Store metadata for non-Apple device imagery.

Send this response only after the release checks above are complete and the statements match the submitted build and deployed backend.
