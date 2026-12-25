# Life OS — Personal Notion-Style Cloud Workspace

A fast, minimal, Notion-inspired personal web app with separate, dedicated blocks for your **Study Schedule** (daily tick adherence, week-by-week progression & weak/lazy time detection), **Fitness & Workouts**, **Daily Timetable**, **Tasks & Habits**, **Notion-style block pages**, and **Calendar & Goals** — with real-time **Firebase Cloud Sync** across your phone and PC.

## Quick Start (Run Locally Right Now)

No build step or Node.js required — works out of the box with Python:

```powershell
cd life-os
python -m http.server 8080 -d public
```

Open **http://localhost:8080** in your browser. All changes save automatically to your browser (`localStorage`), and you can export/import JSON backups anytime from **Settings**.

## Enable Real-Time Cloud Sync (Phone + PC via Firebase)

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a free project (Spark plan).
2. Enable **Authentication** → **Sign-in method** → enable **Google** and/or **Email/Password**.
   - Under **Authentication → Settings → Authorized domains**, make sure `localhost` (for local testing) and your deployed domain are listed.
3. Enable **Firestore Database** → create database in **Production mode**.
4. Deploy the included owner-locked security rules from `firestore.rules` (either paste `firestore.rules` into the Firebase Console → Firestore → Rules tab, or deploy via Firebase CLI: `npx -y firebase-tools@latest deploy --only firestore:rules`).
5. Go to **Project Settings → Your apps → Add Web App (`</>`)** and copy your `firebaseConfig` snippet.
6. In **Life OS**, click **Connect Cloud Sync** (bottom-left sidebar) → paste your config → click **Save Config & Connect** → sign in!
   - *(Optional)* To bake your config directly into a deployed site, paste the values into `public/js/firebase-config.js`.

## Connect Google Health (Fitness Data Sync)

In **Fitness & Workouts → ❤️ Google Health**, click **Connect Google Health**:

1. **Live OAuth Sync (Google Health API v4 / Google Fit):**
   - In [Google Cloud Console](https://console.cloud.google.com/), create an **OAuth 2.0 Web Client ID** and add your app origin (e.g. `http://localhost:8085` or your Firebase Hosting URL) under **Authorized JavaScript origins**.
   - Add your own Google email under **OAuth consent screen → Test users**.
   - Paste your Client ID in **Connect Google Health** and click **Connect & Fetch Last 14 Days** to pull Steps, Calories, Heart Rate, Sleep, Body Weight, Active Minutes, and Exercise Sessions.
2. **Instant Import (Android Health Connect / Google Takeout):**
   - Because Android **Health Connect** is strictly on-device (no direct browser API), you can also click **Import CSV/JSON** to load Google Takeout's `Daily activity metrics.csv` or a JSON export directly — all imported days persist and sync via Firebase.

## Deploy Online (Access from Phone + Install as App)

### Option A: Firebase Hosting (Recommended)
Once Node.js is installed:

```powershell
cd life-os
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use --add
npx -y firebase-tools@latest deploy
```

### Option B: Any Static Host (Netlify / Cloudflare Pages / GitHub Pages)
Simply deploy the `life-os/public` folder — no build command needed. On mobile, tap **Share → Add to Home Screen** (iOS) or **Install App** (Android) to use Life OS like a native app.

## Keyboard Shortcuts

- `Ctrl + K` (or `Cmd + K`): Quick Search / Command Palette
- `Ctrl + \`: Collapse / expand sidebar
- `/` inside any page block: Open the Notion slash-command menu
