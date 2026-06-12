# Leads Management (Static SPA)

Simple Leads Management single-page app that stores leads in the browser `localStorage`. Each lead can include a name, Instagram URL (clickable), source, and arbitrary custom Q/A fields.

Quick start

1. Open `index.html` in a browser (double-click or serve via static server).
2. Add leads using the form. Instagram links open in a new tab.

Deploy to GitHub + Vercel

1. Create a GitHub repository and push this `LMS` folder as the repository root or a subdirectory.
2. On Vercel, import the GitHub repository and set the project root to the `LMS` directory (if needed).
3. Vercel will auto-detect a static site and deploy. No build step required.

Notes & next steps

- This app supports optional Firebase Authentication + Firestore for per-user lead storage. If you do not configure Firebase, it falls back to storing data in the browser's `localStorage`.

Firebase setup (quick)

1. Go to https://console.firebase.google.com and create a new project.
2. In Project Settings → General, add a Web app and copy the Firebase config object.
3. In the top of `index.html` replace `window.FIREBASE_CONFIG = null` with the config object provided by Firebase (keep it client-side for this demo).
4. In Firebase Console enable Authentication → Sign-in method → Google.
5. In Firestore, create a database in production or test mode. The app writes to the `leads` collection; for simple testing start in test mode then secure rules later.

Security note

- The example uses client-side Firebase config and Firestore rules must be set appropriately before production. For multi-user security, add rules like:

	match /databases/{database}/documents {
		match /leads/{leadId} {
			allow read, write: if request.auth != null && request.auth.uid == resource.data.uid;
		}
	}

If you'd like, I can help wire this to Supabase instead, or create a server API and secure storage.
