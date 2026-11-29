# Tallo Phone Verification Checklist (Android & iOS)

A structured, printable manual test checklist for validating Tallo on physical mobile devices (cheap Android phones and iPhones) over deployed HTTPS.

| # | Action / Step | Expected Result | Android Result | iPhone Result | Notes |
|---|---|---|---|---|---|
| 1 | Open deployed HTTPS URL in mobile browser | Splash appears briefly, lands on clean `/signup` or landing page | [ ] | [ ] | |
| 2 | Sign up with new test account | Account created, immediately redirects to `/onboarding` | [ ] | [ ] | |
| 3 | Step 1: Select Retail Shop & enter shop name | Business type selected, Next button advances to Step 2 | [ ] | [ ] | |
| 4 | Step 2: Select item categories | Category toggles respond smoothly (min 44px tap target) | [ ] | [ ] | |
| 5 | Step 3: Pick items & add custom item | Checkbox toggles item, custom item adds instantly to list | [ ] | [ ] | |
| 6 | Step 4: Optional "Set your prices" | Shows selected items unpriced first, big numeric keypad, ₦ prefix | [ ] | [ ] | |
| 7 | Complete onboarding | Redirects to `/home`; 3-card Welcome Tour appears once | [ ] | [ ] | |
| 8 | Welcome Tour Card 1: Tap to record | Text <= 12 words, clean SVG illustration, Skip (48px) visible | [ ] | [ ] | |
| 9 | Welcome Tour Card 2: Voice & snap | Swipe left advances to Card 2, Back button returns to Card 1 | [ ] | [ ] | |
| 10 | Welcome Tour Card 3: Customer debts | Card 3 shows "Got it" button; tapping Got it closes modal and persists | [ ] | [ ] | |
| 11 | Guided First Sale prompt on Home | Prominent "Make your first sale" card visible for 0-sale shop | [ ] | [ ] | |
| 12 | Tap guided card to open `/sell` | Opens `/sell` with first priced tile highlighted ("Tap here") | [ ] | [ ] | |
| 13 | Record first sale via highlighted tile | Tile increments, bottom bar confirms; shows "First sale recorded" | [ ] | [ ] | |
| 14 | Return to Home | "Make your first sale" guide is gone; checklist marks sale done | [ ] | [ ] | |
| 15 | Install PWA to Home Screen | "Install App" prompt appears or browser Add to Home Screen works | [ ] | [ ] | |
| 16 | Launch from Home Screen icon | Opens in standalone window with no browser URL bar or chrome | [ ] | [ ] | |
| 17 | Test Voice Sale in Speak mode | Speak "2 Indomie 500 cash", AI transcribes & parses to confirm drawer | [ ] | [ ] | |
| 18 | Test Photo Sale in Snap mode | Take camera photo of paper receipt, AI parses rows with item matching | [ ] | [ ] | |
| 19 | Test Airplane Mode (Offline Tap Sale) | Enable Airplane Mode; tap to sell item; queues with offline banner | [ ] | [ ] | |
| 20 | Disable Airplane Mode (Reconnect) | Queue automatically sends to server without data loss or error | [ ] | [ ] | |
| 21 | Pull to Refresh on `/home` | Pull down from top: logo draws tally strokes; amber slash pulses | [ ] | [ ] | |
| 22 | Toggle Dark Mode in Settings | Theme flips to dark `#0E1512` without white flash; AA contrast kept | [ ] | [ ] | |
| 23 | Replay Welcome Tour from Settings | Tap "Show me around"; Welcome Tour re-opens and can be skipped | [ ] | [ ] | |
| 24 | Browser 200% Font Size Zoom | Set OS font size to largest (200%); text wraps, buttons remain usable | [ ] | [ ] | |
| 25 | Hard Reload / Re-open App | Skeleton shows on frame 1, cached content restores in < 1 second | [ ] | [ ] | |
| 26 | Sign out and sign back in | Sign out clears session; signing in restores all shop data correctly | [ ] | [ ] | |
