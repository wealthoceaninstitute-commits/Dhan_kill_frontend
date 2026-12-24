# WOI Trader Control web

Next.js front end for the Trader Control API. Clients see their positions, holdings, orders and account. Admins also get Trade, Trader control, Funds, Groups, Copy trading and Users.

## Run

    npm ci
    NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev

On Vercel set `NEXT_PUBLIC_API_URL` to the backend URL (HTTPS), and add the Vercel domain to the backend's `CORS_ORIGINS`.
`NEXT_PUBLIC_WS_URL` is optional; it defaults to the API URL with `ws(s)://`.
