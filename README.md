# Best Dress Voting System

Firebase-first web app for:
- attendee voting via QR to `voting.html`
- organizer control via `index.html`
- live screen output via `display.html`

## Pages
- `index.html` - organizer navigation hub
- `voting.html` - attendee voting flow (female first, then male)
- `configuration.html` - organizer setup (password gate, participants, voter codes, phase)
- `display.html` - preview participants and show top 3 results per gender

## Setup
1. Create Firebase project resources:
   - Firestore Database
   - Storage
   - Hosting (optional but recommended)
2. Firebase config is already set in `firebase-config.js`.
3. Deploy these static files to Firebase Hosting (or any static server).
4. Create QR code that points directly to `https://your-domain/voting.html`.

## Important Notes
- The current implementation enforces one female + one male vote per voter code.
- Admin password is stored as a SHA-256 hash in Firestore `system/eventSettings`.
- For production security, move sensitive write actions to Cloud Functions and tighten Firestore rules.
