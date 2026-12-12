# EventHub — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Node.js, TypeScript, Express, SQLite**, and **React + Tailwind CSS** following clean architecture (SOLID principles) and Test-Driven Development (TDD).

## Tech Stack

- **Backend**: Node.js, TypeScript, Express, `better-sqlite3` (file-based SQLite), JWT (`jsonwebtoken`), `bcryptjs`
- **Testing**: Jest, Supertest, `ts-jest` (isolated file-based SQLite DB per test case)
- **Frontend**: React 18, TypeScript, Vite, HTML5, CSS3, Tailwind CSS

## Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── config/         # Environment variables
│   │   ├── db/             # SQLite schema initialization & seed script
│   │   ├── errors/         # Custom HTTP AppError
│   │   ├── middleware/     # JWT auth, Admin guard, error handler
│   │   ├── repositories/   # SQLite data-access & atomic transactions
│   │   ├── services/       # Business rules & validation
│   │   ├── controllers/    # HTTP request/response handlers
│   │   ├── routes/         # Express route definitions
│   │   ├── app.ts          # Dependency-injected Express app factory
│   │   └── server.ts       # HTTP server entrypoint
│   └── tests/              # Jest + Supertest TDD test suites
└── frontend/
    └── src/
        ├── api/            # Typed fetch client with JWT headers
        ├── context/        # AuthContext (session persistence)
        ├── components/     # Navbar, EventCard, SearchFilterBar, Modals
        └── pages/          # AuthPage, EventsDashboard, MyBookingsPage, AdminDashboard
```

## Local Setup & Running

### 1. Backend API

```bash
cd backend
cp .env.example .env
npm install
npm run seed    # Creates demo admin, attendee, and 4 upcoming events
npm run dev     # Starts API at http://localhost:4000
```

Demo credentials seeded by `npm run seed`:
- **Admin**: `admin@eventhub.com` / `Admin@123`
- **User**: `user@eventhub.com` / `User@123`

### 2. Run Backend Tests & Coverage

```bash
cd backend
npm test
npm run test:coverage
```

### 3. Frontend Application

```bash
cd frontend
cp .env.example .env
npm install
npm run dev     # Starts React SPA at http://localhost:5173
```

## API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new user and receive JWT |
| `POST` | `/api/auth/login` | Public | Log in and receive JWT |
| `GET` | `/api/events` | Authenticated | List all upcoming events |
| `GET` | `/api/events/search` | Authenticated | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create a new event (enforces unique `event_code`) |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats (`{ "seats": 50 }`) |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets (`{ "tickets": 2 }`) atomically |
| `GET` | `/api/bookings/me` | Authenticated | List logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel before event start and restore seats |

## Screenshots

![alt text](<Screenshot 2026-12-12 232024-1.png>) ![alt text](<Screenshot 2026-12-12 231327-1.png>) ![alt text](<Screenshot 2026-12-12 231618-1.png>) ![alt text](<Screenshot 2026-12-12 231651-1.png>) ![alt text](<Screenshot 2026-12-12 231928-1.png>)
## My AI Usage

> My AI Usage :

Backend API : For Backend part I used Gemini AI tool. That includes all the backend part for the whole application. It focused on key points that should be in application backend part. Like;
    Backend Technology : I used Node.js/ TypeScript ( With Express.js).
    Database : I used SQLite as Database.

API Endpoints: I included all the API poits as instructed. I used Postman to test that API Points. 
I included All the bussiness rules as instructed.

Frontend: For Frontend part I used Claude AI tool.  For other rest part I used Gemini AI tool. I mentioned my Chat history link for both AI tool for referencing.
    Frontend Technology: I used HTML5, CSS3, Tailwind, and React.

    https://share.gemini.google/qNFhMnRCCY1l
    https://claude.ai/share/756f5d68-3feb-4977-822f-fe865dd67c79