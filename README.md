# Khushi Kirana

A full-stack grocery storefront with product browsing, checkout, and order management. The React frontend calls an Express API backed by MongoDB.

[Live storefront](https://khushikirana.netlify.app/) · [Project case study](https://apsrr.netlify.app/projects/khushi-kirana)

## Run locally

Install Node.js and npm, and start a local MongoDB instance or obtain a MongoDB connection URI.

```bash
git clone https://github.com/abhayhirapura/khushi-kirana.git
cd khushi-kirana
```

### Backend

```bash
cd backend
npm ci
cp -n .env.example .env
```

Set `MONGODB_URI` and a unique `JWT_SECRET` in `backend/.env`. The example uses port `5001`. Start the API with `npm run dev`.

### Frontend

In a second terminal, start from the repository root.

```bash
cd frontend
npm ci
```

Create `frontend/.env.local` with `VITE_API_URL=http://localhost:5001/api`, then run `npm run dev` and open the URL Vite prints.
