# MediCare API and database reference

The React client calls `/api`. Protected routes require an `Authorization: Bearer <token>` header. List routes return `{ items, page, hasMore }` and accept `q`, `page` and `limit`. Search is case-insensitive. Errors return `{ message }`.

| Endpoint | Method | Access |
| --- | --- | --- |
| `/auth/register`, `/auth/login` | POST | Public |
| `/me`, `/me/password` | GET and PATCH profile, POST password | Signed-in users |
| `/me/doctor` | GET, PATCH | Doctor |
| `/dashboard` | GET | Signed-in users, role-specific |
| `/doctors`, `/doctors/specializations`, `/doctors/:id`, `/doctors/:id/slots?date=YYYY-MM-DD` | GET | Patient, admin |
| `/appointments`, `/appointments/:id` | GET | Patient, doctor, admin |
| `/appointments` | POST | Patient, admin |
| `/appointments/:id/reschedule` | PATCH | Patient, admin |
| `/appointments/:id/status` | PATCH | Patient cancellation, doctor completion/no-show, admin management |
| `/appointments/:id/prescription` | PUT | Doctor, admin |
| `/prescriptions`, `/prescriptions/:id` | GET | Patient, doctor, admin |
| `/medicines` | GET | Signed-in users |
| `/medicines`, `/medicines/:id` | POST, PATCH, DELETE (archive) | Pharmacist, admin |
| `/orders` | GET | Patient, pharmacist, admin |
| `/orders` | POST | Patient |
| `/orders/:id/status` | PATCH | Pharmacist, admin |
| `/lab/tests`, `/lab/bookings`, `/lab/bookings/:id/report.pdf` | GET | Patient, doctor, admin |
| `/lab/bookings` | POST | Patient, doctor, admin |
| `/lab/bookings/:id/status` | PATCH | Admin |
| `/admin/people`, `/admin/people/:id` | GET list, POST create, PATCH update | Admin |
| `/admin/appointments.csv` | GET | Admin |

Booking accepts `doctorId`, `appointmentDate`, `slotTime`, and `reason`. An administrator also supplies `patientId`. Rescheduling accepts `appointmentDate` and `slotTime`. Prescriptions accept `notes` and an `items` array with `medicineId`, `dose`, `frequency`, `duration`, and `quantity`. Checkout accepts `items` with `medicineId` and `quantity`, plus an optional `prescriptionId`.

```mermaid
erDiagram
    USERS ||--o| DOCTORS : "doctor profile"
    USERS ||--o| PATIENTS : "patient profile"
    DOCTORS ||--o{ APPOINTMENTS : "attends"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    APPOINTMENTS ||--o| PRESCRIPTIONS : "produces"
    PRESCRIPTIONS ||--|{ PRESCRIPTION_ITEMS : "specifies"
    MEDICINES ||--o{ PRESCRIPTION_ITEMS : "appears in"
    PATIENTS ||--o{ ORDERS : "places"
    PRESCRIPTIONS o|--o{ ORDERS : "may inform"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    MEDICINES ||--o{ ORDER_ITEMS : "stock item"
    PATIENTS ||--o{ LAB_BOOKINGS : "has"
    LAB_TESTS ||--o{ LAB_BOOKINGS : "defines"
    APPOINTMENTS o|--o{ LAB_BOOKINGS : "may request"
```

