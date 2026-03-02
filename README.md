# Real-time Chat Application

A full-stack real-time chat application built with NestJS, SvelteKit, MongoDB, and Socket.io.

## Quick Start

```bash
docker compose up
```

Then open:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000

## Manual Setup

### Prerequisites

- Node.js 20+
- MongoDB running locally on port 27017

### Backend

```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```

The backend runs on http://localhost:3000.

### Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

The frontend runs on http://localhost:5173.


## Running Tests

Tests are located in the backend.

```bash
cd backend

# Run all tests once
npm test

# Run in watch mode (re-runs on file changes)
npm run test:watch

# Run with coverage report
npm run test:cov
```
