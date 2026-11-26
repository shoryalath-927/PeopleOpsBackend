-- V11__seed_leave_requests_holidays.sql
-- a) Year-end 2026 + full 2027 holidays for both orgs
-- b) Seed leave requests matching the balance.used values already in V2
--    APPROVED = historical (balance already reflects these)
--    PENDING  = current / upcoming (no balance impact)

-- ── 2026 year-end holidays ────────────────────────────────────────────────────
INSERT INTO holiday (org_id, date, name) VALUES
(1, '2026-11-14', 'Diwali · Bhaidooj'),
(1, '2026-12-25', 'Christmas'),
(2, '2026-11-14', 'Diwali · Bhaidooj'),
(2, '2026-12-25', 'Christmas');

-- ── 2027 holidays ─────────────────────────────────────────────────────────────
INSERT INTO holiday (org_id, date, name) VALUES
-- Acme Tech 2027
(1, '2027-01-01', 'New Year'),
(1, '2027-01-26', 'Republic Day'),
(1, '2027-03-02', 'Holi'),
(1, '2027-04-02', 'Good Friday'),
(1, '2027-04-14', 'Ambedkar Jayanti'),
(1, '2027-08-15', 'Independence Day'),
(1, '2027-10-02', 'Gandhi Jayanti'),
(1, '2027-10-26', 'Diwali'),
(1, '2027-12-25', 'Christmas'),
-- Bharat Retail 2027
(2, '2027-01-01', 'New Year'),
(2, '2027-01-26', 'Republic Day'),
(2, '2027-03-02', 'Holi'),
(2, '2027-04-02', 'Good Friday'),
(2, '2027-04-14', 'Ambedkar Jayanti'),
(2, '2027-08-15', 'Independence Day'),
(2, '2027-10-02', 'Gandhi Jayanti'),
(2, '2027-11-13', 'Diwali'),
(2, '2027-12-25', 'Christmas');

-- ── Leave requests — ACME employees (org_id = 1) ─────────────────────────────
-- leave_type_ids for ACME: 1 = CASUAL, 2 = SICK, 3 = EARNED

-- Priya (emp 1): CASUAL used=3, SICK used=1, EARNED used=5
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(1, 1, 1, '2026-07-21', '2026-07-23', 3, 'Family function',  'APPROVED', 1, 1, '2026-07-20 10:00:00', '2026-07-18 09:00:00'),
(1, 1, 2, '2026-08-11', '2026-08-11', 1, 'Medical check-up', 'APPROVED', 1, 1, '2026-08-11 09:00:00', '2026-08-10 09:00:00'),
(1, 1, 3, '2026-09-14', '2026-09-18', 5, 'Vacation',         'APPROVED', 1, 1, '2026-09-13 10:00:00', '2026-09-01 09:00:00');

-- Rahul (emp 2): CASUAL used=2, SICK used=0, EARNED used=7
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(1, 2, 1, '2026-06-15', '2026-06-16', 2, 'Personal work',      'APPROVED', 2, 1, '2026-06-14 10:00:00', '2026-06-10 09:00:00'),
(1, 2, 3, '2026-05-04', '2026-05-12', 7, 'Summer vacation',    'APPROVED', 2, 1, '2026-05-03 10:00:00', '2026-04-20 09:00:00'),
-- upcoming pending
(1, 2, 3, '2026-12-24', '2026-12-31', 5, 'Year-end holiday',   'PENDING',  2, NULL, NULL,               '2026-11-20 10:00:00');

-- Anjali (emp 3): CASUAL used=1, SICK used=2, EARNED used=3
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(1, 3, 1, '2026-09-01', '2026-09-01', 1, 'Bank work',          'APPROVED', 3, 2, '2026-09-01 09:00:00', '2026-08-28 09:00:00'),
(1, 3, 2, '2026-10-05', '2026-10-06', 2, 'Viral fever',        'APPROVED', 3, 2, '2026-10-05 09:00:00', '2026-10-05 09:00:00'),
(1, 3, 3, '2026-11-09', '2026-11-11', 3, 'Diwali at home',     'APPROVED', 3, 2, '2026-11-08 10:00:00', '2026-11-01 09:00:00'),
-- currently on leave (PENDING so no balance impact, but shows in team view)
(1, 3, 2, '2026-11-26', '2026-11-27', 2, 'Severe headache',    'PENDING',  3, NULL, NULL,               '2026-11-25 20:30:00');

-- Karan (emp 4): CASUAL used=4, SICK used=3, EARNED used=2
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(1, 4, 1, '2026-07-07', '2026-07-10', 4, 'Moving to new house','APPROVED', 4, 2, '2026-07-06 10:00:00', '2026-06-25 09:00:00'),
(1, 4, 2, '2026-08-25', '2026-08-27', 3, 'Stomach infection',  'APPROVED', 4, 2, '2026-08-25 09:00:00', '2026-08-25 09:00:00'),
(1, 4, 3, '2026-10-05', '2026-10-06', 2, 'Festival travel',    'APPROVED', 4, 2, '2026-10-04 10:00:00', '2026-09-25 09:00:00'),
-- today pending
(1, 4, 1, '2026-11-26', '2026-11-26', 1, 'Personal errand',    'PENDING',  4, NULL, NULL,               '2026-11-25 19:00:00');

-- Meera (emp 5): CASUAL used=0, SICK used=1, EARNED used=0 (on probation)
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(1, 5, 2, '2026-09-21', '2026-09-21', 1, 'Fever',              'APPROVED', 5, 2, '2026-09-21 09:00:00', '2026-09-20 10:00:00'),
-- today pending
(1, 5, 2, '2026-11-25', '2026-11-26', 2, 'Cold and cough',     'PENDING',  5, NULL, NULL,               '2026-11-24 10:00:00');

-- ── Leave requests — BHARAT employees (org_id = 2) ───────────────────────────
-- leave_type_ids for BHARAT: 4 = CASUAL, 5 = SICK, 6 = EARNED

-- Sunita (emp 6): CASUAL used=2, SICK used=1, EARNED used=3
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(2, 6, 4, '2026-07-20', '2026-07-21', 2, 'Family function',    'APPROVED', 6, 6, '2026-07-20 09:00:00', '2026-07-15 09:00:00'),
(2, 6, 5, '2026-08-17', '2026-08-17', 1, 'Medical test',       'APPROVED', 6, 6, '2026-08-17 09:00:00', '2026-08-14 09:00:00'),
(2, 6, 6, '2026-09-21', '2026-09-23', 3, 'Vacation',           'APPROVED', 6, 6, '2026-09-21 09:00:00', '2026-09-01 09:00:00');

-- Vikram (emp 7): CASUAL used=1, SICK used=0, EARNED used=4
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(2, 7, 4, '2026-08-03', '2026-08-03', 1, 'Personal',           'APPROVED', 7, 6, '2026-08-02 10:00:00', '2026-07-25 09:00:00'),
(2, 7, 6, '2026-05-25', '2026-05-28', 4, 'Wedding anniversary','APPROVED', 7, 6, '2026-05-24 10:00:00', '2026-05-01 09:00:00'),
-- upcoming pending
(2, 7, 6, '2026-12-22', '2026-12-26', 3, 'Year-end holiday',   'PENDING',  7, NULL, NULL,               '2026-11-20 10:00:00');

-- Deepa (emp 8): CASUAL used=2, SICK used=1, EARNED used=2
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(2, 8, 4, '2026-08-10', '2026-08-11', 2, 'House shifting',     'APPROVED', 8, 7, '2026-08-09 10:00:00', '2026-07-31 09:00:00'),
(2, 8, 5, '2026-09-08', '2026-09-08', 1, 'Unwell',             'APPROVED', 8, 7, '2026-09-08 09:00:00', '2026-09-07 09:00:00'),
(2, 8, 6, '2026-10-12', '2026-10-13', 2, 'Festival',           'APPROVED', 8, 7, '2026-10-11 10:00:00', '2026-10-01 09:00:00'),
-- currently on leave pending
(2, 8, 5, '2026-11-24', '2026-11-26', 3, 'Viral infection',    'PENDING',  8, NULL, NULL,               '2026-11-23 10:00:00');

-- Arun (emp 9): CASUAL used=3, SICK used=2, EARNED used=1
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(2, 9, 4, '2026-06-08', '2026-06-10', 3, 'Family event',       'APPROVED', 9, 7, '2026-06-07 10:00:00', '2026-05-25 09:00:00'),
(2, 9, 5, '2026-07-14', '2026-07-15', 2, 'Health checkup',     'APPROVED', 9, 7, '2026-07-13 10:00:00', '2026-07-10 09:00:00'),
(2, 9, 6, '2026-08-24', '2026-08-24', 1, 'Personal',           'APPROVED', 9, 7, '2026-08-23 10:00:00', '2026-08-20 09:00:00'),
-- today pending
(2, 9, 4, '2026-11-26', '2026-11-26', 1, 'Personal errand',    'PENDING',  9, NULL, NULL,               '2026-11-25 19:00:00');

-- Sneha (emp 10): CASUAL used=0, SICK used=1, EARNED used=0 (on probation)
INSERT INTO leave_request (org_id, employee_id, leave_type_id, start_date, end_date, days, reason, status, applied_by, decided_by, decided_at, created_at) VALUES
(2, 10, 5, '2026-09-25', '2026-09-25', 1, 'Fever',             'APPROVED', 10, 7, '2026-09-25 09:00:00', '2026-09-24 10:00:00'),
-- currently on leave pending
(2, 10, 5, '2026-11-25', '2026-11-27', 3, 'Cold and cough',    'PENDING',  10, NULL, NULL,               '2026-11-24 10:00:00');
