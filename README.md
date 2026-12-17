# Student Management System — Kargil DCPD

A React + Vite frontend and Node.js + Express + MongoDB backend for student and attendance management.

## Technology
- React 18 + Vite
- Node.js 22 + Express
- MongoDB + Mongoose
- JWT admin authentication
- Docker Compose
- Postman API testing

## Local setup (Node.js)

Requirements: Node.js 20+ and a MongoDB database (local MongoDB or MongoDB Atlas).

1. In the repository root, copy the sample environment file and edit the private `.env` file (never commit it):

```bash
cp .env.example .env
```



```env
MONGO_URI=mongodb://127.0.0.1:27017/student_management
JWT_SECRET=replace-with-a-random-secret-at-least-32-characters
ADMIN_SETUP_KEY=replace-with-a-long-random-setup-key
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

2. Start the backend. The API loads `.env` from the backend working directory, so copy the root values into `backend/.env` for manual development:

```bash
cd backend
cp ../.env .env
npm ci
npm run dev
```

3. In another terminal, start the frontend:

```bash
cd frontend
npm ci
npm run dev
```

4. Open http://localhost:5173. The Vite server proxies `/api` to `http://localhost:5000`.

## Docker Compose

Create the same root `.env` file shown above. Then run from the repository root:

```bash
docker compose up --build
```

Open http://localhost:5173. The backend is at http://localhost:5000. MongoDB is internal to the Compose network and its port is not exposed publicly.

For MongoDB Atlas with Docker Compose, change `MONGO_URI` in the root `.env` to the Atlas connection string. Do not include angle brackets or commit this file. Ensure the Atlas network access list allows the deployment host's outbound IP.

## API endpoints

All endpoints use JSON.

| Method | Endpoint | Purpose | Authentication |
|---|---|---|---|
| GET | `/api/health` | API/database health | No |
| POST | `/api/auth/register` | Register first admin | Setup key |
| POST | `/api/auth/login` | Obtain JWT | No |
| GET | `/api/students` | List students | No |
| GET | `/api/students/:id` | Read one student | No |
| POST | `/api/students` | Create student | Bearer JWT |
| PUT | `/api/students/:id` | Update student | Bearer JWT |
| DELETE | `/api/students/:id` | Delete student | Bearer JWT |

Student fields required by the current schema: `name`, `rollNumber` (Student ID), `email`, `course`, `semester`, and `marks` (0–100).

## First admin setup

Use Postman or curl after the backend and database are running:

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"replace-with-a-strong-password","setupKey":"YOUR_ADMIN_SETUP_KEY"}'
```

Then call `POST /api/auth/login` with username/password and copy the returned `token`. Set it as a Bearer token for create, update, and delete requests.

## Postman

Import `postman/Student-Management-System.postman_collection.json`. Set collection variables:
- `baseUrl`: backend URL, e.g. `http://localhost:5000`
- `setupKey`: your configured admin setup key
- `username` and `password`: admin credentials
- `studentId`: populated automatically after create/login requests as applicable

Suggested test order: Health → Register Admin (once) → Login → List Students → Create Student → Get Student → Update Student → Delete Student → List Students again. A successful test means the API returns the expected status and data; verify persistence by restarting the backend and reading the record again.

## Cloud deployment checklist

### MongoDB Atlas
1. Create a free/shared cluster and database named `student_management`.
2. Create a database user with a strong password.
3. Configure Network Access to allow only the hosting provider's outbound IP range where possible.
4. Copy the Node.js connection string and set it as `MONGO_URI` in the backend host's secret/environment settings.

### Backend (Render, Railway, or AWS)
- Root directory: `backend`
- Build command: `npm ci`
- Start command: `npm start`
- Environment variables: `MONGO_URI`, `JWT_SECRET` (32+ random characters), `ADMIN_SETUP_KEY`, `CLIENT_ORIGIN` (your deployed frontend origin), and `NODE_ENV=production`.
- Health check path: `/api/health`.

### Frontend (Vercel or Netlify)
- Root directory: `frontend`
- Build command: `npm ci && npm run build`
- Output directory: `dist`
- Set the build-time environment variable `VITE_API_BASE_URL` to the backend service URL (for example `https://your-api.onrender.com`). The frontend uses this value for all student and authentication API requests.
- Add the deployed frontend URL to backend `CLIENT_ORIGIN`.

After deploying, check `https://YOUR_BACKEND_HOST/api/health`, log in, and run the CRUD Postman requests against the deployed URL from another network/device.

## Security and operational notes
- Never commit `.env`, Atlas credentials, JWT secrets, or setup keys.
- Rotate any secrets that were ever committed.
- Use HTTPS for production.
- CRUD write operations require an admin JWT. Public reads are retained by the existing application behavior.
- Configure Atlas IP access narrowly; avoid permanent unrestricted access unless required by a hosting provider and understood.
- Add backups and monitoring before production use.

## CI
GitHub Actions builds the frontend and validates backend JavaScript syntax on pushes and pull requests to `main`.
