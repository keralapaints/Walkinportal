# Factory Outlet Walk-in Tracker (MERN)

Track every customer who walks into your factory outlets: how they came (CRE, website, Instagram ad and so on), whether they bought something, and whether they left a Google (GMB) review. Admins get analytics across all outlets.

## Features

**Outlet staff (role `outlet`, locked to one outlet)**
- A mobile-friendly **New walk-in** form with mobile number, name, place, customer type, **"How did the customer come?" dropdown**, purpose, purchased + bill amount, and **GMB review done** + name on Google + star rating.
- Repeat customers are detected when the mobile number is typed. The name and place fill in automatically, and the form shows whether that customer has already reviewed.
- After saving, staff see a **QR code for the outlet's Google review link** and a **"Send review link on WhatsApp"** button.
- A **Walk-in register** for their own outlet, where they can mark a review as done later.
- A dashboard showing their own outlet's numbers.

**Admin (role `admin`)**
- **Date filters**: Today, Yesterday, Last 7 days, Last 30 days, This month, Last 90 days, **Custom range**. Filters live in the URL, so a filtered view can be bookmarked or shared.
- Filter by **outlet** and by **source**.
- KPI cards: total walk-ins, GMB reviews and review %, purchases and conversion %, billing value, repeat customers, and how many outlets are active. Each card shows **% change against the previous period of the same length**.
- Highlights: the outlet with the most walk-ins, the most reviews and the best review rate, the top source, and **outlets that logged zero walk-ins**.
- A daily trend chart of walk-ins and reviews, and a source donut chart.
- A source performance table: walk-ins, share, reviews, review %, purchases, conversion %, billing.
- An **outlet leaderboard** ranked by walk-ins, with reviews, review %, conversion, billing and top source. Click a row to filter by that outlet.
- An **Outlet × Source matrix** heatmap that shows which outlet gets walk-ins (or reviews) from which channel. It is sortable.
- Busiest weekdays and hours, visit purpose, customer type, and staff entries and reviews.
- A walk-in register with search, review and purchase filters, edit, delete, and **CSV export** (opens in Excel).
- Manage **Outlets** (including each one's Google review link), **Walk-in sources** (edit the dropdown: colour, order, an extra field such as "CRE Name"), and **Users**.

## Tech

- **Server:** Node 18+, Express, Mongoose, JWT, bcrypt
- **Client:** React 18, Vite, React Router, Recharts, Axios. Dark glassmorphism UI, responsive.
- All date filtering and day/hour grouping uses **Asia/Kolkata** (configurable in `.env`).

## Setup

```bash
# 1. install
npm run install:all

# 2. configure
cp server/.env.example server/.env      # set MONGO_URI, JWT_SECRET, admin login

# 3. create admin + default sources
npm run seed
#   or, with 6 demo outlets + ~90 days of sample data:
npm run seed:demo

# 4. run (two terminals)
npm run dev:server    # http://localhost:5000
npm run dev:client    # http://localhost:5173  (proxies /api to :5000)
```

Default admin login: `admin@company.com` / `Admin@123`. Change it in `.env` before seeding.
Demo outlet logins: `koc@company.com`, `tsr@company.com` … / `Outlet@123`.

### Production (single server)
```bash
npm run build     # builds client/dist
npm start         # Express serves the API and the React build on PORT
```
On Render or a VPS, set the build command to `npm run build` and the start command to `npm start`, and add the env vars from `server/.env.example`.
If you host the client separately, build it with `VITE_API_URL=https://your-api.com/api` and add that site to `CLIENT_ORIGIN`.

## Default "How did they come" sources
CRE (Telecalling) *(asks for CRE name)*, Website, Instagram Ad, Facebook Ad, Google Search / Maps, WhatsApp, YouTube, Referral *(asks for referrer)*, Painter / Contractor *(asks for painter name)*, Hoarding / Banner, Newspaper / TV, Walk-by, Existing Customer, Other. Admins can edit all of these under **Walk-in Sources**.

## API summary
| Method | Endpoint | Notes |
|---|---|---|
| POST | `/api/auth/login` | `{ email, password }` returns `{ token, user }` |
| GET | `/api/analytics/overview` | `range=today\|yesterday\|7d\|30d\|this_month\|90d\|custom&from=YYYY-MM-DD&to=YYYY-MM-DD&outlet=&source=` |
| GET/POST | `/api/walkins` | list (paginated, same filters plus `reviewed`, `purchased`, `q`) / create |
| PUT/DELETE | `/api/walkins/:id` | update / delete (delete is admin only) |
| PATCH | `/api/walkins/:id/review` | toggle GMB review |
| GET | `/api/walkins/export` | CSV with the current filters |
| GET | `/api/walkins/lookup?phone=` | repeat-customer check |
| CRUD | `/api/outlets`, `/api/sources`, `/api/users` | admin |

Outlet users are always limited to their own outlet on the server, whatever filters they send.

## Notes
- The review QR image uses the free `api.qrserver.com` service. For an offline QR, swap in the `qrcode.react` package.
- Outlets and sources that already have walk-ins are **deactivated instead of deleted**, so past reports stay correct.
- "GMB reviewed" is recorded by staff. Use "Name shown on Google" to spot-check entries against the real reviews on Google.
