BEGIN;
CREATE TYPE role AS ENUM ('PATIENT','DOCTOR','PHARMACIST','ADMIN');
CREATE TYPE visit_status AS ENUM ('CONFIRMED','COMPLETED','CANCELLED','NO_SHOW');
CREATE TYPE order_status AS ENUM ('PENDING','DELIVERED','CANCELLED');
CREATE TYPE lab_status AS ENUM ('BOOKED','SAMPLE_COLLECTED','REPORT_READY');
CREATE TABLE users (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE CHECK(email=lower(email)),
 password_hash text NOT NULL, phone text NOT NULL CHECK(phone ~ '^[0-9]{10}$'), role role NOT NULL,
 is_active boolean NOT NULL DEFAULT true, address text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE doctors (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id integer NOT NULL UNIQUE REFERENCES users,
 specialization text NOT NULL, qualifications text NOT NULL, experience_years integer NOT NULL CHECK(experience_years>=0),
 consultation_fee numeric(10,2) NOT NULL CHECK(consultation_fee>=0), rating numeric(2,1) NOT NULL DEFAULT 5 CHECK(rating BETWEEN 1 AND 5),
 bio text NOT NULL DEFAULT '', symptoms text NOT NULL DEFAULT '', start_time time NOT NULL DEFAULT '09:00',
 end_time time NOT NULL DEFAULT '17:00', weekly_off integer NOT NULL DEFAULT 0 CHECK(weekly_off BETWEEN 0 AND 6),
 is_available boolean NOT NULL DEFAULT true, CHECK(end_time >= start_time + interval '30 minutes')
);
CREATE INDEX doctors_specialization ON doctors (specialization);
CREATE TABLE patients (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id integer NOT NULL UNIQUE REFERENCES users,
 age integer CHECK(age BETWEEN 0 AND 130), gender text, blood_group text, allergies text, emergency_contact text
);
CREATE TABLE appointments (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, patient_id integer NOT NULL REFERENCES patients,
 doctor_id integer NOT NULL REFERENCES doctors, appointment_date date NOT NULL, slot_time time NOT NULL,
 reason text NOT NULL, consultation_fee numeric(10,2) NOT NULL, status visit_status NOT NULL DEFAULT 'CONFIRMED',
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX doctor_slot ON appointments (doctor_id,appointment_date,slot_time) WHERE status <> 'CANCELLED';
CREATE UNIQUE INDEX patient_slot ON appointments (patient_id,appointment_date,slot_time) WHERE status='CONFIRMED';
CREATE INDEX doctor_queue ON appointments (doctor_id,appointment_date,slot_time);
CREATE INDEX patient_visits ON appointments (patient_id,appointment_date);
CREATE TABLE prescriptions (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, appointment_id integer NOT NULL UNIQUE REFERENCES appointments,
 doctor_id integer NOT NULL REFERENCES doctors, patient_id integer NOT NULL REFERENCES patients,
 notes text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE medicines (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, category text NOT NULL,
 description text NOT NULL DEFAULT '', price numeric(10,2) NOT NULL CHECK(price>=0),
 stock integer NOT NULL CHECK(stock>=0), expiry_date date NOT NULL, is_active boolean NOT NULL DEFAULT true
);
CREATE TABLE prescription_items (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, prescription_id integer NOT NULL REFERENCES prescriptions ON DELETE CASCADE,
 medicine_id integer NOT NULL REFERENCES medicines, dose text NOT NULL, frequency text NOT NULL,
 duration text NOT NULL, quantity integer NOT NULL CHECK(quantity>0), UNIQUE(prescription_id,medicine_id)
);
CREATE TABLE orders (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, patient_id integer NOT NULL REFERENCES patients,
 prescription_id integer REFERENCES prescriptions, total_amount numeric(12,2) NOT NULL CHECK(total_amount>=0),
 status order_status NOT NULL DEFAULT 'PENDING', created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE order_items (
 order_id integer NOT NULL REFERENCES orders ON DELETE CASCADE, medicine_id integer NOT NULL REFERENCES medicines,
 quantity integer NOT NULL CHECK(quantity>0), price numeric(10,2) NOT NULL CHECK(price>=0), PRIMARY KEY(order_id,medicine_id)
);
CREATE TABLE lab_tests (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, name text NOT NULL, description text NOT NULL,
 price numeric(10,2) NOT NULL CHECK(price>=0), turnaround_hours integer NOT NULL CHECK(turnaround_hours>0)
);
CREATE TABLE lab_bookings (
 id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY, patient_id integer NOT NULL REFERENCES patients,
 lab_test_id integer NOT NULL REFERENCES lab_tests, appointment_id integer REFERENCES appointments,
 booking_date date NOT NULL, status lab_status NOT NULL DEFAULT 'BOOKED', report_url text
);
COMMIT;

