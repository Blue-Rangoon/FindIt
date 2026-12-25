# FindIt

FindIt is a React/Vite frontend with a Flask REST API and a local SQLite database.

## First-time setup (Windows PowerShell)

Run these commands from the repository root:

```powershell
py -3.13 -m venv backend\.venv-local
backend\.venv-local\Scripts\python.exe -m pip install -r backend\requirements.txt
npm --prefix frontend ci
```

## Run frontend and backend together

Run this PowerShell command from the repository root. It opens separate terminals for
the Flask API and Vite development server:

```powershell
$env:CORS_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"
Start-Process powershell -ArgumentList '-NoExit','-Command','& .\backend\.venv-local\Scripts\python.exe .\backend\app.py'
Start-Process powershell -ArgumentList '-NoExit','-Command','npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort'
```

Open `http://127.0.0.1:5173`. The API is at `http://127.0.0.1:5000`.
The backend terminal prints the admin email and generated password the first time
the database is initialized. Use that password at `/admin/login`; the demo password
only works when the app is offline. To choose the admin password yourself, set
`$env:ADMIN_PASSWORD` before the database is initialized.

## Data

The backend creates `database/findit.db` on first start. It contains the user,
department, category, location, report, response, recovery, claim, notification,
CCTV, handover, storage, and audit tables. Passwords are stored as Werkzeug password
hashes, never as plaintext. Uploaded images are saved under `database/uploads/`.

This local SQLite database is ignored by Git and survives backend restarts. Back up
the database file if you need to keep its data. It is intended for local development,
not multi-worker production deployment.
