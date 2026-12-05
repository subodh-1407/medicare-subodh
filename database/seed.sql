BEGIN;
INSERT INTO users(name,email,password_hash,phone,role) VALUES
('Ananya Mehta','admin@medicare.in','$2b$10$Ln7UIx1hqknKKrQFeXm9IOyQGxhkgkJCeWNSMVjYRhMJWEtSPaI0e','9000000001','ADMIN'),
('Dr. Arjun Rao','dr.rao@medicare.in','$2b$10$hQrEHC87PBp8UzkEcXhyvOAuCjLm7szlhkjQaNR6ze3B3Dqb7UIEe','9000000002','DOCTOR'),
('Priya Sharma','priya@medicare.in','$2b$10$EddOmD6F27kPMJCv3TCELueu0cg.MsptLZyN6e0xKuRHjs6C/Oaqi','9000000003','PATIENT'),
('Neha Patel','pharma@medicare.in','$2b$10$fN4oC6iErb5nKylrSrWJx.p3FDTMFRlK0J433CFxNspyU1mYyZbXC','9000000004','PHARMACIST'),
('Dr. Maya Iyer','dr.iyer@medicare.in','$2b$10$ts2BCFLXCtZOg3J06AGGaOhMcxLTu./PUYBZN6nGPVDNJgPM3vZX.','9000000005','DOCTOR'),
('Dr. Rohan Shah','dr.shah@medicare.in','$2b$10$q76ASLCw7rMG0vagBxmw9O7I8U48rsmG49wHteG7sq4UtiulEnMiu','9000000006','DOCTOR'),
('Dr. Sana Ali','dr.ali@medicare.in','$2b$10$qiYt5CtYU3rm7dR3UKPrwO/H9tnMu/14Rg8TvUwhRxLIdnPYdyoBe','9000000007','DOCTOR'),
('Dr. Dev Kapoor','dr.kapoor@medicare.in','$2b$10$xXzYcZNY2OuPpKRb1EceweJaevoQKbkyGbwciVki3uLO.ulSIJa4e','9000000008','DOCTOR'),
('Aditi Nair','aditi@medicare.in','$2b$10$M5X.t2qKPoEQ5MEkjPVAQepfqH4QnhMBWJRlF8BViMX5ECdTyFKwm','9000000009','PATIENT'),
('Kabir Verma','kabir@medicare.in','$2b$10$8nr2J6JiCclsFsZC3OpNxuvmE1kbSM7eO8yDwp94LQ73Z0jGNAmPO','9000000010','PATIENT'),
('Isha Das','isha@medicare.in','$2b$10$QplyXy3SPM/upSJBKqJQEeIOemfCoE5ptTwnRIL0vLEZuKFvcQ6Wq','9000000011','PATIENT'),
('Vikram Singh','vikram@medicare.in','$2b$10$.Ls86fvAtXEJrVNfo/UQOeO4EVagbe2BZlYpRKIZnT98H8kwwxsGy','9000000012','PATIENT');
INSERT INTO doctors(user_id,specialization,qualifications,experience_years,consultation_fee,rating,bio,symptoms,weekly_off) VALUES
(2,'Cardiology','MBBS, MD, DM Cardiology',14,900,4.9,'Dr. Rao provides preventive cardiac care and follows patients through diagnosis and treatment.','cardiologist chest pain heartbeat blood pressure',0),
(5,'Dermatology','MBBS, MD Dermatology',9,700,4.8,'Dr. Iyer treats common skin conditions and offers follow-up care for chronic concerns.','dermatologist rash skin acne itching',0),
(6,'Pediatrics','MBBS, MD Pediatrics',12,750,4.7,'Dr. Shah sees infants, children and adolescents for routine and acute care.','pediatrician child cough child fever',1),
(7,'General Medicine','MBBS, MD Internal Medicine',11,550,4.9,'Dr. Ali provides primary care and coordinates long-term care for adults.','general physician fever fatigue cough cold',0),
(8,'Orthopedics','MBBS, MS Orthopedics',16,1000,4.8,'Dr. Kapoor treats joint, spine and sports-related problems.','orthopedic joint knee back pain fracture',2);
INSERT INTO patients(user_id,age,gender,blood_group) VALUES (3,29,'Female','O+'),(9,34,'Female','A+'),(10,41,'Male','B+'),(11,26,'Female','AB+'),(12,50,'Male','O-');
INSERT INTO medicines(name,category,price,stock,expiry_date) VALUES
('Paracetamol','Pain relief',24,70,CURRENT_DATE+365),('Cetirizine','Allergy care',38,39,CURRENT_DATE+300),
('Azithromycin','Antibiotic',120,7,CURRENT_DATE+300),('Vitamin C','Supplement',95,52,CURRENT_DATE+365),
('Omeprazole','Digestive care',68,35,CURRENT_DATE+300),('Oral Rehydration Salts','Hydration',20,30,CURRENT_DATE+365),
('Calcium with Vitamin D','Supplement',155,15,CURRENT_DATE+365),('Saline Nasal Spray','Respiratory care',105,0,CURRENT_DATE+365),
('Ibuprofen','Pain relief',48,41,CURRENT_DATE+250),('Antacid Tablets','Digestive care',54,12,CURRENT_DATE+250),
('Multivitamin','Supplement',170,45,CURRENT_DATE+400),('Artificial Tears','Eye care',140,8,CURRENT_DATE+250),
('Iron Supplement','Supplement',115,17,CURRENT_DATE+365),('Zinc Tablets','Supplement',62,27,CURRENT_DATE+365),
('Antiseptic Solution','First aid',90,11,CURRENT_DATE-2);
INSERT INTO appointments(patient_id,doctor_id,appointment_date,slot_time,reason,consultation_fee,status) VALUES
(2,1,CURRENT_DATE,'09:00','Follow-up consultation',900,'CONFIRMED'),(3,1,CURRENT_DATE,'09:30','Routine consultation',900,'CONFIRMED'),
(1,4,CURRENT_DATE+3,'11:00','General check-up',550,'CONFIRMED'),(5,2,CURRENT_DATE+1,'10:00','Skin consultation',700,'CONFIRMED'),
(1,1,CURRENT_DATE-2,'10:00','Routine follow-up',900,'COMPLETED'),(2,2,CURRENT_DATE-2,'11:00','Skin consultation',700,'COMPLETED'),
(3,3,CURRENT_DATE-3,'12:00','Routine check-up',750,'COMPLETED'),(1,4,CURRENT_DATE-4,'11:00','Follow-up visit',550,'COMPLETED'),
(4,5,CURRENT_DATE-5,'13:00','Knee discomfort',1000,'CANCELLED'),(5,1,CURRENT_DATE-6,'10:30','Cardiac review',900,'NO_SHOW');
INSERT INTO prescriptions(appointment_id,doctor_id,patient_id,notes) VALUES
(5,1,1,'Demo prescription for the pharmacy workflow.'),(6,2,2,'Demo prescription.'),(7,3,3,'Demo prescription.');
INSERT INTO prescription_items(prescription_id,medicine_id,dose,frequency,duration,quantity)
SELECT p.id,m.id,'As directed','As directed','As directed',1 FROM prescriptions p CROSS JOIN medicines m WHERE m.id IN (1,4);
INSERT INTO lab_tests(name,description,price,turnaround_hours) VALUES
('Complete Blood Count','Measures red cells, white cells and platelets.',350,12),('Lipid Profile','Measures cholesterol and triglycerides.',650,24),
('HbA1c','Measures average blood sugar over time.',550,24),('Liver Function Test','Measures markers of liver function.',850,24),
('Thyroid Panel','Measures thyroid hormones.',750,36),('Vitamin D','Measures vitamin D levels.',1000,48);
INSERT INTO lab_bookings(patient_id,lab_test_id,booking_date,status) VALUES
(1,1,CURRENT_DATE-1,'REPORT_READY'),(1,2,CURRENT_DATE,'BOOKED'),(2,3,CURRENT_DATE,'SAMPLE_COLLECTED');
COMMIT;

