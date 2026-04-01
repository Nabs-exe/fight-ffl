# Fantasy Fight League (FFL)

A real-time fantasy sports platform for MMA/UFC events. Draft fighters, earn points based on live fight stats, and compete against friends in private leagues.

## Tech Stack

- **Framework:** Next.js 14 (App Router, TypeScript)
- **Database:** PostgreSQL with Prisma ORM
- **Auth:** JWT (jsonwebtoken + bcryptjs)
- **Real-time:** Socket.IO (WebSocket)
- **Job Queue:** BullMQ + Redis (scoring workers, draft timers)
- **State Management:** Zustand
- **Styling:** Tailwind CSS
- **Animations:** Framer Motion
- **Validation:** Zod + React Hook Form

## Setup

### Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Redis 7+

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd fight-ffl

# Install dependencies
npm install

# Copy environment variables
cp .env.example .env
# Edit .env with your database and Redis connection strings

# Run database migrations
npx prisma migrate dev

# Seed the database
npx prisma db seed

# Start the development server
npm run dev
```

The app will be available at `http://localhost:3000`.

### Running Workers

In separate terminal sessions:

```bash
# Scoring worker (processes fight stats into fantasy points)
npx ts-node workers/scoringWorker.ts

# Draft timer worker (handles auto-picks on timer expiry)
npx ts-node workers/draftTimerWorker.ts
```

## Seed Data

The seed script (`prisma/seed.ts`) creates:

- **3 test users:** alice@test.com, bob@test.com, charlie@test.com (password: `test1234`)
- **22 fighters** across 7 weight classes (Heavyweight through Bantamweight)
- **17 scoring rules** covering strikes, takedowns, finishes, bonuses, and penalties
- **1 upcoming event:** UFC 312 - Sydney with 10 scheduled fights
- **1 past event:** UFC 311 - Los Angeles with 5 completed fights and full stats
- **2 leagues:** one open (for upcoming event) and one completed (with draft picks, rosters, and fantasy scores)
- **Pre-calculated fantasy score records** for the completed event

## API Endpoints

### Auth
- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Sign in
- `GET /api/auth/me` - Current user profile

### Events
- `GET /api/events` - List events (optional `?status=UPCOMING`)
- `GET /api/events/:id` - Event details with fight card
- `GET /api/events/:id/fighters` - Fighters on the event card
- `PATCH /api/events/:id/status` - Update event status (admin)

### Leagues
- `POST /api/leagues` - Create a league
- `GET /api/leagues` - List user's leagues
- `GET /api/leagues/:id` - League details
- `POST /api/leagues/:id/join` - Join via invite code
- `POST /api/leagues/:id/draft/start` - Start draft
- `POST /api/leagues/:id/draft/pick` - Make a draft pick
- `GET /api/leagues/:id/draft/state` - Current draft state
- `GET /api/leagues/:id/leaderboard` - League standings

### Rosters
- `GET /api/rosters/:id` - Roster details with fighters
- `PATCH /api/rosters/:id/captain` - Set captain fighter

### Scoring
- `GET /api/scoring/rules` - List scoring rules
- `GET /api/scoring/fight/:id` - Fight score breakdown

## Folder Structure

```
fight-ffl/
├── app/
│   ├── (auth)/              # Auth pages (login, register)
│   ├── api/                 # API route handlers
│   │   ├── auth/
│   │   ├── events/
│   │   ├── leagues/
│   │   ├── rosters/
│   │   └── scoring/
│   ├── globals.css
│   └── layout.tsx
├── lib/
│   ├── auth.ts              # JWT + password helpers
│   ├── db/index.ts          # Prisma client singleton
│   ├── draft/engine.ts      # Snake draft logic
│   └── scoring/engine.ts    # Fantasy scoring engine
├── prisma/
│   ├── schema.prisma        # Database schema
│   └── seed.ts              # Seed data script
├── types/
│   └── index.ts             # Shared TypeScript types
├── workers/
│   ├── scoringWorker.ts     # BullMQ worker for fight scoring
│   └── draftTimerWorker.ts  # BullMQ worker for draft timers
├── .env.example
├── .gitignore
├── package.json
├── tailwind.config.ts
└── tsconfig.json
```

## WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `draft:pick` | Server -> Client | A pick was made |
| `draft:auto_picked` | Server -> Client | Timer expired, auto-pick made |
| `draft:turn_changed` | Server -> Client | Next drafter's turn |
| `draft:complete` | Server -> Client | Draft finished |
| `fight:update` | Server -> Client | Live fight stat update |
| `score:update` | Server -> Client | Fantasy score changed |
| `score:leaderboard` | Server -> Client | Leaderboard re-ranked |
