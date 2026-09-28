# AS01 · Commonplace

Commonplace is a shared-expense and wallet application. People can keep a wallet, transfer money to another account, create groups, split bills with group members, settle their share from their wallet, and discuss expenses in direct or group conversations.

## Features

- Email and password registration and login with signed access and refresh tokens in HttpOnly cookies.
- Wallet balance, deposits, peer-to-peer transfers, and transaction history.
- Groups with owner/member roles, member management, shared bills, and individual bill splits.
- Atomic wallet transfers and split settlement; a bill split is paid only when its wallet transfer succeeds.
- Direct and group conversations, paginated message history, text messages, and transaction-linked money messages.
- EJS-rendered responsive web pages for the wallet, groups, group expenses, conversations, and account settings.
- Cloudinary profile image uploads (requires credentials).

## Stack and architecture

- Frontend: HTML, CSS, vanilla JavaScript, EJS.
- Server: Node.js and Express 5.
- Data: PostgreSQL through Prisma ORM and the Prisma PostgreSQL adapter.
- Authentication: bcrypt password hashes, JWT access/refresh tokens, and HttpOnly cookies.
- Images: Multer disk staging and Cloudinary uploads.

```text
Browser (HTML, CSS, vanilla JS)
        ↕ same-origin requests and EJS pages
Express routes and middleware
        ↓
Controllers and wallet service
        ↓
Prisma ORM → PostgreSQL
```

## Project structure

```text
backend/
├── prisma/                 Prisma schema and migrations
├── public/css, public/js/  Browser styles and interactions
├── src/controllers/        User, group, and chat endpoints
├── src/db/                 Prisma client and PostgreSQL adapter
├── src/middlewares/        Authentication and upload handling
├── src/routes/             Express API routes
├── src/service/            Wallet transfer business logic
├── src/utils/              Tokens, money validation, and API helpers
└── views/                  EJS page and shared navigation/footer
```

## Environment

Copy `.env.example` to `.env` and fill in values for the local environment. Required values are `DATABASE_URL`, `ACCESS_TOKEN_SECRET`, and `REFRESH_TOKEN_SECRET`. Use separate, unpredictable secrets. Set `NODE_ENV=production` behind HTTPS. `CLIENT_ORIGIN` is optional and only needed if a separate trusted origin calls the API; the bundled site is served from the same origin. Profile image upload requires the three `CLOUDINARY_*` settings. `.env` is ignored by Git.

Apply migrations to the configured database before starting:

```sh
npm ci
npx prisma migrate deploy
npm run db:generate
```

For local development, `npx prisma migrate dev` creates/applies migrations. `npm run db:validate` checks the Prisma schema.

## Run locally

From `backend/`:

```sh
npm run dev
```

The app serves the website and API on `http://localhost:3000` by default. Use `PORT` to change the port. For production, use `npm start`.

## Web pages

| Page | URL | Data/actions |
| --- | --- | --- |
| Overview | `/` | Wallet, recent activity, deposit, transfer, groups |
| Sign in / create account | `/login`, `/register` | Cookie-based authentication |
| Groups | `/groups` | List and create groups |
| Group details | `/groups/:groupId` | Members, create bills, pay a split, delete eligible bills |
| Messages | `/chat` | Direct conversations and text messages |
| Account | `/account` | Update name/email, change password, sign out |

## API routes

All routes are mounted at the listed prefix. Protected routes require the access-token cookie.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/users/register`, `/users/login` | Create account / sign in |
| POST | `/users/logout`, `/users/refresh-token`, `/users/userprofile` | Session actions/profile |
| GET | `/users/directory` | Authenticated user directory (for transfers/conversations) |
| GET | `/users/wallet` | Current wallet |
| POST | `/users/wallet/deposit`, `/users/wallet/p2ptransfer` | Wallet operations |
| POST | `/users/wallet/transactions` | Transaction history |
| POST | `/group/createGroup`, GET | Create and list the current user's groups |
| GET | `/group/:groupId` | Group details (membership checked) |
| POST | `/group/:groupId/addMember`, `/group/:groupId/bills` | Add a member / bill |
| POST | `/group/bills/:billId/splits/:splitId/pay` | Settle the current user's split |
| DELETE | `/group/bills/:billId` | Delete an eligible bill |
| POST | `/chat/conversation` | Create or find a direct conversation |
| GET | `/chat/conversations` | Current user's conversations |
| GET or POST | `/chat/conversation/:conversationId/messages` | Paginated messages |
| POST | `/chat/conversation/:conversationId/message` | Send text |
| POST | `/chat/conversation/:conversationId/moneyMessage` | Transfer money in a conversation |
| DELETE | `/chat/conversation/:conversationId/message/:messageId` | Delete own text message |

## Testing and configuration notes

There is no automated test suite in the repository yet. Run `npm run db:validate` and exercise registration/login, wallet operations, group creation/bill splitting, chat membership, and sign-out against a disposable PostgreSQL database. Cloudinary upload requires valid credentials. The app does not simulate deposits from a payment processor: the deposit endpoint directly credits the internal wallet and is suitable only as a development/demo operation until a real payment provider and reconciliation flow are added.

## Future improvements

- Add automated integration tests using an isolated PostgreSQL test database.
- Add payment-provider-backed deposits and reconciliation before using real funds.
- Add rate limiting and email verification/password recovery.
- Add group conversation rendering and richer member-role controls.
