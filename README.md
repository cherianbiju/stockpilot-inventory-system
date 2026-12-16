# StockPilot Inventory Management System

StockPilot is a web application for tracking products and the stock held for them. It provides a dashboard, product management, stock-in and stock-out transactions, and a searchable movement history.

## Features

- Dashboard with product totals, total units, low-stock count, available product count, and a product stock list.
- Product creation, viewing, editing, and deletion.
- Stock-in transactions that add to the existing quantity.
- Stock-out transactions that reject quantities larger than the available stock.
- Movement history with product, movement type, quantity, date, and optional description.
- Transaction validation and database commits that save the stock change and its history together.
- Pytest coverage using a temporary in-memory SQLite database.

## Backend code layout

The backend files are kept at the repository root instead of in a separate `backend/` folder, making the server-side implementation easy to review. This project includes FastAPI routes, PostgreSQL connectivity, SQLAlchemy database models and sessions, and Pydantic request schemas.

## Screenshots

The dashboard screenshot shows the loading indicator while inventory data is being fetched. The products and stock history screenshots show the app with sample inventory data.

### Dashboard

![StockPilot dashboard](docs/screenshots/dashboard.png)

### Products

![StockPilot products](docs/screenshots/products.png)

### Stock history

![StockPilot stock history](docs/screenshots/stock-history.png)

## Development acknowledgment

The frontend was built with the assistance of the Codex AI coding assistant.

## Technology

- **Frontend:** React, JavaScript, Axios
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy
- **Database:** PostgreSQL
- **Backend tests:** pytest, FastAPI TestClient

## Requirements

- Python 3.10 or later
- Node.js and npm
- PostgreSQL

## Setup

### 1. Configure PostgreSQL

Create a PostgreSQL database, then set `DATABASE_URL` in your shell to the connection URL for your database. For local development, use your own connection details:

```bash
export DATABASE_URL="postgresql+psycopg2://USER:PASSWORD@localhost:5432/DATABASE_NAME"
```

If `DATABASE_URL` is not set, the application tries a local PostgreSQL URL without credentials; set the variable if your local server requires authentication. Never commit real credentials. When the backend starts, SQLAlchemy creates missing tables, including `stock_movements`; it does not create the PostgreSQL database itself.

### 2. Install backend dependencies

From the project root:

```bash
python3 -m venv myenv
source myenv/bin/activate
python -m pip install -r requirements.txt
```

Start the API:

```bash
uvicorn main:app --reload
```

The API runs at `http://localhost:8000`. Interactive API documentation is at `http://localhost:8000/docs`.

### 3. Install and start the frontend

In another terminal, from the project root:

```bash
cd frontend
npm install
npm start
```

The React development server runs at `http://localhost:3000` and connects to the API at `http://localhost:8000` by default. You can override the API base URL with `REACT_APP_API_URL`.

## Run the backend tests

From the project root, activate the Python virtual environment and install the test dependencies:

```bash
source myenv/bin/activate
python -m pip install -r requirements-dev.txt
```

Run all backend tests:

```bash
python -m pytest
```

The tests use an in-memory SQLite database and do not use the PostgreSQL database configured for the application.

## Main API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/products` | List products |
| `GET` | `/products/{id}` | Get one product |
| `POST` | `/products` | Create a product |
| `PUT` | `/products/{id}` | Update a product |
| `DELETE` | `/products/{id}` | Delete a product |
| `POST` | `/stock/in` | Add stock |
| `POST` | `/stock/out` | Remove stock |
| `GET` | `/stock/movements` | List stock movement history |

## Deploy as two Vercel projects

Connect the same GitHub repository to Vercel twice, creating one project for the API and one for the frontend.

### Backend Vercel project

- Set **Root Directory** to the repository root.
- Vercel detects the FastAPI app exported as `app` in `main.py` and reads runtime dependencies from `requirements.txt`; no extra `vercel.json` or wrapper entry point is required for this layout.
- Add `DATABASE_URL` with the connection URL for your hosted PostgreSQL database.
- Add `CORS_ORIGINS` with the deployed frontend origin, such as `https://your-stockpilot.vercel.app`. Multiple origins can be comma-separated. Local `http://localhost:3000` is allowed automatically.

### Frontend Vercel project

- Set **Root Directory** to `frontend`.
- Use the Create React App defaults: build command `npm run build` and output directory `build`.
- Add `REACT_APP_API_URL` with the deployed backend origin, such as `https://your-stockpilot-api.vercel.app`. Set it in the frontend project's Production and Preview environments as needed; Create React App embeds this value during the build.

Deploy the backend first, set its domain as `REACT_APP_API_URL` in the frontend project, then deploy the frontend. After the frontend domain is available, set that domain in the backend's `CORS_ORIGINS` and redeploy the backend.

You must provision hosted PostgreSQL separately and configure `DATABASE_URL` in the backend Vercel project. Use a provider that permits network connections from your deployed API and keep its credentials in Vercel environment variables.
