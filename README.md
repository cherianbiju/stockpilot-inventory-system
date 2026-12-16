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

Create a PostgreSQL database, then update the connection URL in `database.py` to match your local PostgreSQL username, password, host, port, and database name:

```python
db_url = "postgresql+psycopg2://USER:PASSWORD@localhost:5432/DATABASE_NAME"
```

When the backend starts, SQLAlchemy creates missing tables, including `stock_movements`. It does not create the PostgreSQL database itself.

### 2. Install backend dependencies

From the project root:

```bash
python3 -m venv myenv
source myenv/bin/activate
python -m pip install fastapi uvicorn sqlalchemy psycopg2-binary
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

The React development server runs at `http://localhost:3000` and connects to the API at `http://localhost:8000`.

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
