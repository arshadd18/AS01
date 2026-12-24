# Split Pay

Split Pay is a shared-expense, digital wallet, and messaging web application built with Node.js, Express 5, Prisma ORM, PostgreSQL, and EJS. Users can manage a personal wallet, send peer-to-peer transfers, create expense groups, split bills with group members, settle owed shares atomically, and chat in direct or group conversations with transaction-linked money messages.

---

## Features

- **Authentication & Sessions**: Email/password registration and login with `bcrypt` password hashing and JWT access/refresh tokens stored in `HttpOnly` cookies.
- **Personal Wallet**: View wallet balance, deposit funds (development/demo credit), make peer-to-peer (P2P) transfers, and inspect transaction history.
- **Groups & Bill Splitting**: Create groups with `OWNER` and `MEMBER` roles, manage members and roles, add shared bills, track individual `BillSplit` shares, settle splits directly from your wallet, and delete eligible bills.
- **Atomic Transfers**: Wallet transfers and bill split settlements run inside database transactions so a split is marked paid only when the underlying wallet transfer succeeds.
- **Messaging & Money Messages**: Create or resume direct conversations, view paginated message history, send text messages, send transaction-linked money transfers inside a chat, and delete your own text messages.
- **Profile Management**: Update account details, change password, and upload profile pictures via Multer and Cloudinary.
- **Server-Rendered UI**: Responsive EJS views with vanilla JavaScript and CSS served directly from Express.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Runtime & Framework** | Node.js (ES Modules), Express 5 |
| **Database & ORM** | PostgreSQL, Prisma 7 (`@prisma/client`, `@prisma/adapter-pg`) |
| **Templating & Frontend** | EJS, HTML, CSS, Vanilla JavaScript |
| **Auth & Security** | `bcrypt`, `jsonwebtoken`, `cookie-parser`, `cors` |
| **File Uploads** | `multer`, `cloudinary` |

---

## Project Structure

```text
AS01/
└── code/
    ├── prisma/
    │   ├── migrations/         # Database migration history
    │   └── schema.prisma       # PostgreSQL data models
    ├── public/
    │   ├── css/                # Stylesheets
    │   └── js/                 # Client-side scripts
    ├── src/
    │   ├── controllers/        # Route handlers (user, group, chat)
    │   ├── db/                 # Prisma client & pg adapter setup
    │   ├── middlewares/        # JWT auth & Multer upload middleware
    │   ├── routes/             # Express routers (/users, /group, /chat)
    │   ├── service/            # Wallet transfer business logic
    │   ├── utils/              # API helpers, tokens, money validation, Cloudinary
    │   ├── app.js              # Express app, views, routes, error handler
    │   └── index.js            # Server entry point
    ├── views/                  # EJS templates and partials
    ├── .env.example            # Environment variable template
    ├── package.json            # Dependencies and npm scripts
    └── prisma.config.ts        # Prisma 7 datasource & migration config
```

---

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended)
- **PostgreSQL** (local instance or hosted database)
- **Cloudinary account** (optional, required only for profile picture uploads)

### 1. Install Dependencies

All application files live inside `code/`:

```sh
cd code
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` inside `code/` and fill in your values:

```sh
cp .env.example .env
```

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `ACCESS_TOKEN_SECRET` | Yes | Secret used to sign JWT access tokens |
| `REFRESH_TOKEN_SECRET` | Yes | Secret used to sign JWT refresh tokens |
| `ACCESS_TOKEN_EXPIRES_IN` | Recommended | Access token lifetime (e.g., `15m`, `1d`) |
| `REFRESH_TOKEN_EXPIRES_IN` | Recommended | Refresh token lifetime (e.g., `7d`, `30d`) |
| `PORT` | No | Server port (defaults to `3000`) |
| `NODE_ENV` | No | Set to `production` when running behind HTTPS |
| `CLIENT_ORIGIN` | No | Allowed CORS origin if calling the API from a separate origin |
| `CLOUDINARY_CLOUD_NAME` | For uploads | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | For uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | For uploads | Cloudinary API secret |

### 3. Set Up the Database

Apply existing migrations and generate the Prisma client:

```sh
npx prisma migrate deploy
npm run db:generate
```

For local schema development, you can create and apply migrations with:

```sh
npx prisma migrate dev
```

To validate the Prisma schema:

```sh
npm run db:validate
```

### 4. Run the Application

Development mode (with `nodemon`):

```sh
npm run dev
```

Production mode:

```sh
npm start
```

The server listens on `http://localhost:3000` by default (or the configured `PORT`).

---

## Available Scripts

Run these from `code/`:

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `nodemon src/index.js` | Start development server with auto-reload |
| `npm start` | `node src/index.js` | Start production server |
| `npm run db:generate` | `prisma generate` | Generate Prisma Client |
| `npm run db:validate` | `prisma validate` | Validate `prisma/schema.prisma` |

---

## Web Pages

| Route | Page | Description |
| --- | --- | --- |
| `/` | Overview | Wallet balance, recent activity, deposits, transfers, and groups |
| `/login` | Sign in | Cookie-based user login |
| `/register` | Create account | New user registration |
| `/groups` | Your groups | List existing groups and create new ones |
| `/groups/:groupId` | Group details | Manage members, add bills, pay splits, and delete eligible bills |
| `/chat` | Messages | Direct conversations and messaging |
| `/account` | Account settings | Update profile details, password, and sign out |

---

## API Reference

All API routes are mounted under `/users`, `/group`, and `/chat`. Protected routes require a valid access token cookie (`authUser` middleware).

### Users & Wallet (`/users`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/users/register` | Public | Register a new user (supports optional `profilePic` upload) |
| `POST` | `/users/login` | Public | Sign in and set auth cookies |
| `POST` | `/users/refresh-token` | Cookie | Refresh the access token |
| `POST` | `/users/logout` | Required | Sign out and clear session |
| `GET` | `/users/directory` | Required | List users for transfers and conversations |
| `POST` | `/users/userprofile` | Required | Fetch current user profile |
| `POST` | `/users/updateuserdetails` | Required | Update user name/email |
| `POST` | `/users/updatepassword` | Required | Change account password |
| `POST` | `/users/updateprofilepic` | Required | Upload/update `profilePic` |
| `GET` | `/users/wallet` | Required | Get current wallet balance |
| `POST` | `/users/wallet/deposit` | Required | Credit funds to the current wallet |
| `POST` | `/users/wallet/p2ptransfer` | Required | Transfer funds to another user |
| `POST` | `/users/wallet/transactions` | Required | Fetch wallet transaction history |

### Groups & Bills (`/group`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/group/createGroup` | Required | Create a new group and its linked group conversation |
| `GET` | `/group/` | Required | List groups the current user belongs to |
| `GET` | `/group/:groupId` | Required | Get group details, members, and bills |
| `POST` | `/group/:groupId/addMember` | Required | Add a member to the group |
| `POST` | `/group/:groupId/members/:userId/role` | Required | Update a member's group role (`OWNER` / `MEMBER`) |
| `DELETE` | `/group/:groupId/members/:userId` | Required | Remove a member from the group |
| `POST` | `/group/:groupId/bills` | Required | Create a bill and generate splits |
| `POST` | `/group/bills/:billId/splits/:splitId/pay` | Required | Pay a bill split from the user's wallet |
| `DELETE` | `/group/bills/:billId` | Required | Delete an eligible bill |

### Chat (`/chat`)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/chat/conversation` | Required | Create or retrieve a direct conversation |
| `GET` | `/chat/conversations` | Required | List the current user's conversations |
| `GET` / `POST` | `/chat/conversation/:conversationId/messages` | Required | Get paginated messages in a conversation |
| `POST` | `/chat/conversation/:conversationId/message` | Required | Send a text message |
| `POST` | `/chat/conversation/:conversationId/moneyMessage` | Required | Send a wallet transfer linked to a chat message |
| `DELETE` | `/chat/conversation/:conversationId/message/:messageId` | Required | Delete your own text message |

---

## Data Model Overview

Defined in `code/prisma/schema.prisma`:

- **User & Wallet**: Each `User` has a one-to-one `Wallet` storing a `Decimal(12, 2)` balance.
- **Groups & Bills**: A `Group` has `GroupMember` records (`OWNER` or `MEMBER`), a linked `Conversation`, and `Bill` records divided into `BillSplit` entries per member.
- **Transactions**: Every deposit, P2P transfer, split settlement, and money message creates a `Transaction` record (`sender`, `receiver`, `amount`, `type`, `status`).
- **Messaging**: `Conversation` supports `DIRECT` (unique user pair) and `GROUP` types, with `ConversationMember` and `Message` (`TEXT` or `MONEY` linked to a `Transaction`).

---

## Notes & Limitations

- **Demo Deposits**: `/users/wallet/deposit` credits the internal wallet directly without an external payment gateway. Integrate a payment provider and webhook reconciliation before handling real funds.
- **Testing**: There is currently no automated test suite configured in `code/package.json`. Use `npm run db:validate` and test flows against a disposable PostgreSQL database.
