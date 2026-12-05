# MediCare Hospital & Pharmacy

MediCare is a four-role hospital and pharmacy application. Patients find doctors and book live slots, doctors manage visits and prescriptions, pharmacists manage stock and fulfil orders, and administrators oversee activity and accounts.

## Run locally

Use Node.js 22.12 or newer and npm. From the project root:

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:3000**. With no `DATABASE_URL`, the backend uses a persistent PGlite database. PGlite runs the PostgreSQL engine locally and loads the SQL snapshot on first launch. Data lives under `.medicare-data/`. The default JWT signing key is generated at startup, so sign in again after restarting.

For frontend development, run `npm run api` and `npm run dev` in separate terminals. Vite runs at **http://localhost:5173** and proxies API requests to port 3000.

## Hosted demo

[Deploy to Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fsubodh-1407%2Fmedicare-subodh) provisions the web app and a PostgreSQL database from `render.yaml`. The first start initializes the empty database with synthetic demo records. The deployed service uses a generated JWT secret and connects to the database over Render's internal network.

Use synthetic information in public demo deployments. The seeded accounts are shared.

## PostgreSQL server

The project uses React 19, React Router 7, Vite 8, Node.js 22, Express 5 and PostgreSQL 16. The server database adapter uses `pg`, and login uses bcrypt and JWT.

For Docker, run `docker compose up -d db`. The container loads the snapshot when it creates an empty database volume. Copy `.env.example` to `.env`, set a strong random `JWT_SECRET`, then start the API. For a separately installed PostgreSQL server, create an empty database and restore it with:

```sh
psql -X -v ON_ERROR_STOP=1 -U postgres -d medicare -f database/medicare_dump.sql
```

Set `DATABASE_URL` to that database. The supplied SQL snapshot combines the schema and seed in one restore file. Appointment and expiry seed dates are relative to restore time. The application uses India Standard Time.

## Local demo accounts

These accounts are synthetic and intended for local evaluation.

| Workspace | Email | Password |
| --- | --- | --- |
| Patient | priya@medicare.in | patient123 |
| Doctor | dr.rao@medicare.in | doctor123 |
| Pharmacist | pharma@medicare.in | pharma123 |
| Administrator | admin@medicare.in | admin123 |

Select a workspace and use its demo account to populate the form. Public registration creates patient accounts. Administrators create doctor, patient and pharmacist accounts under People management. The seed creates the administrator account.

## Try the main workflow

1. As a patient, search for **Cardiology**, open Dr. Rao’s profile, choose an available slot and confirm the visit.
2. As Dr. Rao, open the visit in Appointments. Use **All appointments** if the visit is on a later day. Mark it completed and write a prescription using a stocked medicine.
3. As the patient, open the prescription, add its medicines to the cart and place the order.
4. As the pharmacist, check the reduced stock and mark the order delivered.
5. As the administrator, review revenue, activity charts and the updated visit. The dashboard also exports appointments as CSV.
6. Try booking the same slot from two patient accounts, or add more medication than is in stock. The API returns an actionable error.

The app also includes lab test booking, sample collection status, downloadable sample reports, self-service settings and password changes. Prescriptions can be printed or saved as PDF through the browser. Lab reports contain demonstration metadata and no clinical findings. Payments and clinical integrations are outside the demo.

## Data integrity and access

- Booking takes database row locks on the doctor and patient and checks the full 30-minute interval. Partial unique indexes also prevent duplicate doctor slots and simultaneous confirmed patient slots. Cancellation releases a slot. Rescheduling updates the existing row within one transaction.
- Deactivating a doctor removes them from search and prevents new bookings. Existing appointments remain visible and can be managed by the administrator. Accounts are deactivated to preserve appointment history.
- Checkout locks medicines in a consistent order, rejects expired or insufficient stock, and records the order, prices and stock changes in one transaction. Cancelling a pending order restores quantities. Archived medicines stay attached to historical prescriptions.
- API authorization scopes patient and doctor data to the signed-in account. Administrator routes verify the administrator role server-side. Changing a profile or password requires authentication.

## Project structure and verification

- `frontend/` contains the responsive React interface.
- `backend/` contains Express routes, the PostgreSQL adapters and an end-to-end API integration test.
- `database/` contains the schema, seed and portable SQL snapshot.
- `docs/` contains the API and database reference.

Run `npm test` to restore a fresh in-memory PostgreSQL database and verify authentication, concurrent booking, scoped records, prescriptions, checkout rollback, dashboard updates and report access. Run `npm run build` to verify the frontend bundle.

See [API and database reference](docs/architecture.md).

## Screenshots

- [Sign-in and role selection](docs/screenshots/sign-in.png)
- [Patient overview](docs/screenshots/patient-overview.png)
- [Administrator overview](docs/screenshots/admin-overview.png)

