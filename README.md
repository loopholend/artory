# Artory — AI-Powered Art Learning & Community

Artory is a full-stack web application combining AI-driven art mentorship with community, galleries, and e-commerce features. It pairs an interactive React (Vite + Tailwind) frontend with a Node/Express backend (MongoDB, Socket.IO) and integrations for image hosting and generative AI to provide users with curated learning experiences, portfolio sharing, real-time chat, and marketplace functionality.

## Key features
- AI Mentor: personalized suggestions and feedback powered by OpenAI / Google generative AI.
- Interactive gallery & viewer: upload, view, and comment on artworks with real-time updates.
- Real-time community & chat powered by Socket.IO.
- Competitions, groups, and community moderation tools.
- Marketplace & e-commerce endpoints for products and orders.
- Admin tools and data-seeding scripts for bootstrapping demo content.

## Stack
- Languages: JavaScript (frontend + backend), small Java pieces used in some utilities
- Frontend: React 19, Vite, Tailwind CSS, Framer Motion
- Backend: Node.js, Express, Mongoose (MongoDB), Socket.IO
- Notable services/libs: Cloudinary (uploads), OpenAI & Google generative AI libs, JWT, bcryptjs

## Repository layout (top-level)
```
Artory-main/
  client/           React + Vite frontend (src/, public/, package.json)
  server/           Node/Express backend (routes/, controllers/, models/, server.js)
  Artory-main/README.md (project README / docs)
```

How it fits together:
- The frontend (client/) is a Vite React app which consumes the backend API and connects to sockets for real-time features.
- The backend (server/) exposes REST endpoints for auth, artwork, social, chat, community, marketplace, AI, and admin operations, and houses socket event handling. MongoDB is used as the persistent datastore; Cloudinary stores images.

## Quickstart — local development

Prerequisites
- Node.js (16+ recommended)
- npm
- MongoDB (local or Atlas)
- Cloudinary account (for uploads)
- OpenAI API key (or Google generative AI credentials) if you want AI features

1) Clone
```bash
git clone https://github.com/loopholend/artory.git
cd artory/Artory-main
```

2) Backend — install, env, run
```bash
cd server
npm install
```

Create a `.env` file in `Artory-main/server/` (example below) and populate values.

Start the backend (development)
```bash
# development (nodemon)
npm run dev

# or start normally
npm start
```

Available backend scripts (server/package.json):
- npm run dev — nodemon server
- npm start — node server.js
- npm run seed:admin — seed admin user(s)
- npm run seed:data — seed sample data
- npm run seed:mentors — seed mentor profiles
- npm run backfill:user-age — data maintenance script example

3) Frontend — install and run
```bash
cd ../client
npm install
npm run dev
```
- The frontend runs via Vite (default client port is usually 5173). Update the client `.env` to point to the backend API and socket URLs if necessary.

4) Seed demo data (optional)
```bash
cd ../server
npm run seed:admin
npm run seed:data
npm run seed:mentors
```

## Environment variables (examples)

server/.env (example)
```
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/artory?retryWrites=true&w=majority
CLIENT_URL=http://localhost:5173
JWT_SECRET=your_jwt_secret_key
OPENAI_API_KEY=your_openai_api_key
GOOGLE_API_KEY=your_google_generative_api_key
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
```

client/.env (Vite) (example)
```
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Adjust allowed origins in server code or env (the server defaults include http://localhost:5173 and http://localhost:5174).

## Important API endpoints (see server/routes for details)
- Authentication: /api/auth
- Artwork: /api/artwork
- Social / profile interactions: /api/social
- Chat & real-time: /api/chat
- Community & groups: /api/community, /api/groups
- Competitions: /api/competition
- AI endpoints: /api/ai
- Reports / verification / admin / marketplace: /api/reports, /api/verification, /api/admin, /api/marketplace
- E-commerce: /api/products, /api/orders
- Mentor recommendations: /api/mentors

Refer to the routes folder for per-route usage and request/response shapes.

## Deployment notes
- Use MongoDB Atlas for production (set MONGO_URI accordingly).
- Configure Cloudinary for uploads and ensure secure API keys.
- Keep JWT_SECRET and AI keys secret (do not commit to VCS).
- For production: build the frontend (npm run build) and serve the static files from a static server or configure a reverse proxy (Nginx) to route /api to the backend and the rest to the frontend build.
- Configure rate limiting and helmet security headers (server has examples in server.js).

## Development tips & admin utilities
- Seed scripts help bootstrap demo users, mentors, and sample artwork.
- The server includes rate-limiting and CORS configuration; update allowed origins in `server.js` or via env.
- Socket handling is initialized in `server.js` and implemented under `server/socket/`.

## Contributing
- Fork and open a PR.
- Keep feature changes split into focused branches.
- Add or update seed scripts and tests when changing data models.
- If adding new environment keys, document them in this README.

## Troubleshooting
- Common issues: invalid MONGO_URI, missing Cloudinary or AI keys, CORS origin mismatch, socket connection refused (check VITE_SOCKET_URL).
- Check server logs for detailed error traces. Use `npm run dev` for hot reload when developing backend.

## License
Add a LICENSE file (e.g. MIT) or update as appropriate.
