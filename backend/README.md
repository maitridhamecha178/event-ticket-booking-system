# EventHub Backend API

A RESTful Event Ticket Booking Backend built with **Node.js**, **TypeScript**, **Express**, and a persistent file-based **SQLite** database (`better-sqlite3`).

## Project Structure

```text
eventhub-backend/
├── src/
│   ├── config/
│   │   └── env.ts                  # Centralized environment configuration
│   ├── controllers/
│   │   ├── auth.controller.ts      # Register & login HTTP handlers
│   │   ├── booking.controller.ts   # Book, list bookings (me/all), cancel handlers
│   │   └── event.controller.ts     # Event CRUD, search, add-seats handlers
│   ├── db/
│   │   ├── database.ts             # Persistent SQLite connection & schema setup
│   │   └── seed.ts                 # Optional seed script for demo accounts & events
│   ├── middleware/
│   │   ├── auth.middleware.ts      # JWT verification & admin role guard
│   │   └── error.middleware.ts     # 404 & centralized JSON error handler
│   ├── routes/
│   │   ├── auth.routes.ts          # /api/auth/*
│   │   ├── booking.routes.ts       # /api/bookings/*
│   │   └── event.routes.ts         # /api/events/*
│   ├── services/
│   │   ├── auth.service.ts         # Password hashing, JWT signing, user auth
│   │   ├── booking.service.ts      # Transactional booking & cancellation rules
│   │   └── event.service.ts        # Event business logic & multi-filter search
│   ├── types/
│   │   └── index.ts                # Domain models, DB rows & DTO interfaces
│   ├── utils/
│   │   ├── AppError.ts             # Custom operational HTTP error class
│   │   └── validators.ts           # Input validation helpers
│   ├── app.ts                      # Express app factory
│   └── server.ts                   # Entry point with graceful shutdown
├── tests/
│   └── api.test.ts                 # Jest + Supertest integration tests
├── .env.example
├── .gitignore
├── jest.config.ts
├── package.json
└── tsconfig.json
```

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Update `JWT_SECRET` in `.env` before deploying. The SQLite file defaults to `data/event_booking.sqlite`.

3. **(Optional) Seed demo data**
   ```bash
   npm run seed
   ```
   - Admin: `admin@eventhub.com` / `Admin@123`
   - User: `user@eventhub.com` / `User@123`

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Run the automated test suite**
   ```bash
   npm test
   ```

6. **Build for production**
   ```bash
   npm run build
   npm start
   ```

## API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register user (`name`, `email`, `password`, optional `role`: `user` \| `admin`) |
| `POST` | `/api/auth/login` | Public | Log in and receive a JWT |
| `POST` | `/api/events` | Admin | Create a new event (`eventCode`, `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `seatsAvailable`) |
| `GET` | `/api/events` | Authenticated | List all upcoming events |
| `GET` | `/api/events/search` | Authenticated | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/book` | Authenticated | Book tickets (`{ "tickets": 2 }`) |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats to an event (`{ "seats": 50 }`) |
| `GET` | `/api/bookings` | Admin | View all users' bookings across all events |
| `GET` | `/api/bookings/me` | Authenticated | View logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking Owner | Cancel a booking before the event starts and restore seats |
