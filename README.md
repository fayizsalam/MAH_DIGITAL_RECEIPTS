# WISDOM Digital Receipt System

A small online receipt application built with JavaScript, Node.js, Express and MongoDB. The browser UI is responsive and served directly by Express (no React build step is needed).

## Included
- Admin login using bcrypt password hashing and server-side sessions stored in MongoDB.
- Create receipts with date, donor/name, place, amount, status and notes.
- Year-based sequential receipt numbers such as `2026-001`. The counter uses MongoDB atomic `$inc`, so concurrent submissions do not receive the same number.
- Search the latest 100 receipts by receipt number, name or place.
- Download a PDF copy of any saved receipt.
- PDF supports English and can include Malayalam when the Noto Sans Malayalam font is installed.
- Private server-side data; no database credentials are sent to the browser.

## Requirements
- Node.js 20 or newer
- npm
- A MongoDB database. MongoDB Atlas free tier is suitable for testing.

## 1. Install locally
1. Extract the ZIP.
2. Open a terminal in the extracted `wisdom-digital-receipt` folder.
3. Run `npm install`.
4. Copy `.env.example` to a new file named `.env`.
5. Edit `.env` and set `MONGODB_URI`, a long random `SESSION_SECRET`, `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` (at least 12 characters).
6. Create the administrator:
   ```bash
   npm run create-admin
   ```
7. Start the server:
   ```bash
   npm start
   ```
8. Open `http://localhost:3000` in your browser and sign in with the admin email and password from `.env`.

## 2. Set up MongoDB Atlas
1. Create a MongoDB Atlas account and create a free cluster.
2. In **Database Access**, create a database user and password. This is separate from your Atlas website login.
3. In **Network Access**, add the IP address of the machine/server that will run this app. For first-time local testing you may temporarily allow `0.0.0.0/0`; for production, restrict access where practical.
4. Choose **Connect → Drivers**, select Node.js, and copy the connection string.
5. Replace the username, password and database name in the string, then paste it into `MONGODB_URI` in `.env`.
6. Do not share your database password or `.env` file.

## 3. Enable Malayalam PDF text
PDFKit needs a font file that contains Malayalam glyphs.
1. Download the **Noto Sans Malayalam Regular** TTF font from the official Google Fonts repository: https://github.com/google/fonts/tree/main/ofl/notosansmalayalam
2. Place the font file in this folder and name it exactly:
   `fonts/NotoSansMalayalam-Regular.ttf`
3. Restart the Node server and create a test PDF.
4. Verify Malayalam conjuncts and vowel marks in the PDF. PDF rendering of complex scripts can vary; if the shaping is not correct for your exact Malayalam receipt text, we should switch the PDF renderer to a Chromium-based HTML-to-PDF implementation and test it with the actual receipt design.

## 4. Deploy online using Render
1. Create a GitHub repository and upload the project source. Do **not** upload `.env`, passwords, database credentials or `node_modules`.
2. Create a Render account and choose **New → Web Service**. Connect your GitHub repository.
3. Set:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
4. In Render's Environment settings, add the same variables from `.env`:
   - `NODE_ENV` = `production`
   - `MONGODB_URI`
   - `SESSION_SECRET`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
   - `ORGANIZATION_NAME`
   - `ORGANIZATION_SUBTITLE`
   - `ORGANIZATION_ADDRESS`
   - `ORGANIZATION_PHONE`
   - `CURRENCY`
5. Deploy. Open the Render URL and sign in.
6. Run the admin creation command once against the production database. You can use Render Shell if available, and run `npm run create-admin`. Alternatively, create the admin locally with the production `MONGODB_URI` temporarily set in your terminal environment, then remove it from that environment. Never put production secrets in GitHub.
7. Add your Render outbound network access to MongoDB Atlas if your Atlas network access list requires it. For a quick initial test you may use Atlas's broad allowlist, then tighten it according to your hosting plan's networking options.

## 5. Important production checklist
- Use a unique strong administrator password and a long random `SESSION_SECRET`.
- Keep `.env` out of GitHub.
- Use HTTPS (Render provides HTTPS on its hosted domain).
- Keep MongoDB Atlas backups enabled as appropriate for your needs; periodically export a backup.
- Do not share the admin login.
- Test a small receipt first, including amount, date, PDF download and Malayalam display, before using this for real collections.
- This starter is intended for a single trusted administrator. It does not yet include multiple staff roles, audit logs, payment gateway integration, SMS/WhatsApp sending or automatic cloud storage of generated PDF files.

## Receipt number note
The counter is maintained separately for each calendar year based on the receipt date. If you backdate a receipt, it receives the next available sequence for that year. If you require strict chronological numbering or multiple branches, decide those rules before production use.

## Troubleshooting
- `MONGODB_URI is missing`: create `.env` from `.env.example`.
- MongoDB connection timeout: check Atlas Network Access and the database user's credentials.
- Login fails: run `npm run create-admin` again after verifying the environment variables.
- Malayalam missing in PDF: check the font path and file name exactly.
- `npm install` errors: verify Node.js 20+ with `node -v`.
