# PayLedger — Manpower Wage Slip Studio

A React + Node.js application for manpower contractors to manage company branding, deployment sites, Excel payroll imports, and printable A4 Wage Slips.

## Project Structure

- `server/` — Node.js + Express REST API (`http://localhost:5000`) with SheetJS (`xlsx`) parsing, Multer logo uploads, payroll calculation engine, and JSON file persistence in `server/data/db.json`.
- `client/` — React + TypeScript + Vite + Tailwind CSS frontend (`http://localhost:5173`).

## Running Locally

1. **Start the Backend API**
   ```powershell
   cd server
   npm start
   ```

2. **Start the Frontend App** (in a second terminal)
   ```powershell
   cd client
   npm run dev
   ```

3. Open `http://localhost:5173` in your browser.
