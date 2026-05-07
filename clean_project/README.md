# Fullstack Project Setup

This is a complete setup with a React frontend and a Node.js/Express backend integrated with local PostgreSQL.

## Structure
- `backend/`: Node.js server with PostgreSQL connection.
- `frontend/`: React + Vite application.

## Prerequisites
- Node.js installed.
- PostgreSQL installed and running locally.

## Setup Instructions

### 1. Database Configuration
Open `backend/.env` and update the following values with your local Postgres credentials:
```env
DB_USER=postgres
DB_HOST=localhost
DB_NAME=my_database
DB_PASSWORD=your_password
DB_PORT=5432
```
Make sure you have created the database specified in `DB_NAME`.

### 2. Run Backend
```bash
cd backend
npm run dev
```
The server will run on [http://localhost:5001](http://localhost:5001).

### 3. Run Frontend
```bash
cd frontend
npm run dev
```
The application will be available at the URL shown in your terminal (usually [http://localhost:5173](http://localhost:5173)).

## Connection Test
The frontend includes a connection tester that ping the backend's `/api/health` endpoint to verify both the server and database connectivity.
