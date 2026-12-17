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

## Cloud deployment checklist (Google Cloud + MongoDB Atlas + Vercel)

This uses Google Cloud Run for the backend, which satisfies the assignment's AWS/Azure/Google Cloud deployment requirement. Vercel hosts the React frontend.

### 1. MongoDB Atlas
1. Create a shared cluster and a database user.
2. Create/use the database `student_management`.
3. In Network Access, allow the Cloud Run service's outbound access. For production, use an appropriate fixed egress/NAT setup and restrict the allowlist; do not leave broad access enabled longer than necessary.
4. Copy the Node.js connection string. Replace the username/password placeholders and URL-encode special characters in the password.

### 2. Store backend secrets in Google Secret Manager
1. Create or select a Google Cloud project with billing enabled. Install the Google Cloud CLI and run `gcloud auth login` and `gcloud config set project YOUR_PROJECT_ID`.
2. Enable the required APIs:

```bash
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
```

3. In Google Cloud Console → Security → Secret Manager, create secrets named exactly:
   - `MONGO_URI` — your MongoDB Atlas connection string
   - `JWT_SECRET` — a random secret of at least 32 characters
   - `ADMIN_SETUP_KEY` — a separate long random setup key

Do not put real values in Git, this README, or a command that will be saved in shell history.

4. Grant the Cloud Run runtime identity access to these secrets. The following uses the project's default Compute Engine service account; an administrator may instead create a dedicated service account with the same least-privilege Secret Manager access:

```bash
PROJECT_ID=$(gcloud config get-value project)
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
RUNTIME_SA="$PROJECT_NUMBER-compute@developer.gserviceaccount.com"

for SECRET in MONGO_URI JWT_SECRET ADMIN_SETUP_KEY; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --member="serviceAccount:$RUNTIME_SA" \
    --role="roles/secretmanager.secretAccessor"
done
```

### 3. Build and deploy backend to Google Cloud Run
Run these commands from the repository root. The backend Dockerfile is in `backend/`.

```bash
PROJECT_ID=$(gcloud config get-value project)
REGION=asia-south1
REPOSITORY=student-management
IMAGE="$REGION-docker.pkg.dev/$PROJECT_ID/$REPOSITORY/api:latest"

gcloud artifacts repositories create "$REPOSITORY" \
  --repository-format=docker \
  --location="$REGION"

gcloud builds submit backend --tag "$IMAGE"

gcloud run deploy student-management-api \
  --image "$IMAGE" \
  --region "$REGION" \
  --platform managed \
  --port 5000 \
  --allow-unauthenticated \
  --service-account "$RUNTIME_SA" \
  --set-env-vars "NODE_ENV=production,CLIENT_ORIGIN=https://YOUR_FRONTEND_DOMAIN" \
  --update-secrets "MONGO_URI=MONGO_URI:latest,JWT_SECRET=JWT_SECRET:latest,ADMIN_SETUP_KEY=ADMIN_SETUP_KEY:latest"
```

Replace `YOUR_FRONTEND_DOMAIN` after Vercel gives you the frontend URL. The deployment command prints the backend service URL. Check:

```text
https://YOUR_CLOUD_RUN_SERVICE_URL/api/health
```

It must return HTTP 200 with database status `connected`.

### 4. Deploy frontend to Vercel
1. Import this GitHub repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Set the build command to `npm ci && npm run build` and output directory to `dist`.
4. Add the build-time environment variable `VITE_API_BASE_URL` with the Cloud Run backend origin, for example `https://student-management-api-xxxxx-uc.a.run.app` (do not add `/api`).
5. Deploy and copy the final Vercel domain.

The frontend uses `VITE_API_BASE_URL` for both the student and authentication APIs. Update the backend CORS allowlist with the exact Vercel origin:

```bash
gcloud run services update student-management-api \
  --region asia-south1 \
  --update-env-vars "CLIENT_ORIGIN=https://YOUR_FRONTEND_DOMAIN"
```

### 5. Verify public deployment and CRUD
1. Open the Vercel public URL from another device or network.
2. Check the Cloud Run `/api/health` endpoint and confirm MongoDB is connected.
3. In Postman, import `postman/Student-Management-System.postman_collection.json` and set `baseUrl` to the Cloud Run backend origin.
4. Register the first admin once using the setup key; then log in to save the JWT to the collection variable.
5. Run List → Create → Get → Update → Delete → List. The collection saves the created MongoDB document ID automatically.
6. For persistence evidence, create a record, restart/redeploy the backend, and fetch the record again. Capture the Postman responses and public frontend URL for assignment submission.

Google's current Cloud Run container and secret configuration references: [Deploy container images](https://docs.cloud.google.com/run/docs/deploying), [Configure service secrets](https://docs.cloud.google.com/run/docs/configuring/services/secrets), and [Artifact Registry with Cloud Run](https://docs.cloud.google.com/artifact-registry/docs/integrate-cloud-run).

## Security and operational notes
- Never commit `.env`, Atlas credentials, JWT secrets, or setup keys.
- Rotate any secrets that were ever committed.
- Use HTTPS for production.
- CRUD write operations require an admin JWT. Public reads are retained by the existing application behavior.
- Configure Atlas IP access narrowly; avoid permanent unrestricted access unless required by a hosting provider and understood.
- Add backups and monitoring before production use.

## CI
GitHub Actions builds the frontend, syntax-checks backend source and test files, and runs the student schema validation tests on pushes and pull requests to `main`.
