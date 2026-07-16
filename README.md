# Warehouse Inventory Control — Firebase Edition

A real, deployable version of the warehouse system: React + Firebase
Authentication (login) + Firestore (live database), with two roles:

- **User** — fills out IN Stocks and OUT Stocks forms. Entries sit as
  "pending" until an Encoder posts them.
- **Encoder** — reviews/edits pending entries and hits **Update Stock**
  to post them (this is the only thing that changes the Overview
  numbers). Encoders also manage categories and materials.

Role checks aren't just in the UI — they're enforced server-side by
Firestore Security Rules (`firestore.rules`), so a User account
genuinely cannot write to stock even by inspecting network requests.

---

## 1. Create a Firebase project

1. Go to https://console.firebase.google.com and click **Add project**
   (the free Spark plan is enough for this).
2. Once created, click the **Web** icon (`</>`) to register a web app.
   Give it any nickname — you don't need Firebase Hosting checked yet.
3. Copy the `firebaseConfig` object it shows you.

## 2. Enable Authentication

In the Firebase Console: **Build → Authentication → Get started →
Sign-in method → Email/Password → Enable → Save.**

## 3. Enable Firestore

**Build → Firestore Database → Create database.** Choose **production
mode** and any nearby region.

## 4. Plug in your config

Open `src/firebase.js` and replace the placeholder values with the
`firebaseConfig` you copied in step 1.

## 5. Install and run locally

```bash
npm install
npm run dev
```

Open the URL it prints (usually `http://localhost:5173`). You can
create an account right there — every new signup starts as a **User**.

## 6. Seed the starting categories and materials

This loads your full material list (Consumables, Rebars, Cement &
Masonry, Pipe & Scaffolding, etc.) into Firestore so it's not empty on
first run.

1. In the Firebase Console: **Project Settings (gear icon) → Service
   accounts → Generate new private key.** This downloads a JSON file.
2. Rename it `serviceAccountKey.json` and put it in the `scripts/`
   folder (it's already git-ignored — never commit this file).
3. Run:
   ```bash
   npm run seed
   ```

You can re-run this safely later if you edit the material list in
`scripts/seed.mjs` — it won't reset quantities you've already recorded.

## 7. Make your first Encoder

By design, nobody can make themselves an Encoder from the app (that's
what stops a User from just editing stock). To promote someone:

1. Firebase Console → **Firestore Database → Data**.
2. Open the **users** collection, find the document with their email.
3. Change the `role` field from `user` to `encoder`.
4. They'll see the Encoder Desk tab appear next time they load the app.

## 8. Deploy it for real

```bash
npm install -g firebase-tools
firebase login
firebase init
```
When `firebase init` asks: choose **Firestore** and **Hosting**, select
your existing project, keep the existing `firestore.rules`, and for
Hosting set the public directory to `dist` (say **yes** to "configure
as a single-page app").

Then:
```bash
npm run build
firebase deploy
```

It'll print a live `https://your-project.web.app` URL.

---

## How the data is organized (Firestore)

- `users/{uid}` — `{ email, role: "user" | "encoder" }`
- `categories/{catId}` — `{ name, safeStock }`
- `materials/{matId}` — `{ name, categoryId, qty }`
- `inEntries/{id}` — everything from the IN Stocks form, plus
  `status: "pending" | "approved"`
- `outEntries/{id}` — everything from the OUT Stocks form, plus
  `status: "pending" | "approved"`

Stock changes happen inside a Firestore **transaction** in
`EncoderDesk.jsx` (`updateInStock` / `updateOutStock`) — it reads the
material's current quantity and the entry together, so two Encoders
updating stock at the same moment can't corrupt the count.

## Notes / things you may want to add later

- No password-reset flow yet — easy to add with
  `sendPasswordResetEmail` from `firebase/auth` if you want it.
- No email verification — fine for an internal tool, add if this is
  ever public-facing.
- For a bigger team, you could add a `displayName` field at signup
  instead of just showing the email in the top bar.
