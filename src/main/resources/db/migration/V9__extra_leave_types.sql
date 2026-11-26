-- V9__extra_leave_types.sql
-- Add additional leave types to existing orgs (Acme=1, Bharat=2)
-- per policy §6.3 (comp off) and standard HR practice

-- ── Acme Tech (org 1) ─────────────────────────────────────────────────────────
INSERT INTO leave_type (org_id, code, name, annual_quota, max_consecutive_days,
                        carry_forward_limit, allowed_in_probation, requires_document_after_days) VALUES
(1, 'COMP_OFF',   'Compensatory Off',   10,  5,  0, 1, NULL),
(1, 'MATERNITY',  'Maternity Leave',    180, 180, 0, 0, 1),
(1, 'PATERNITY',  'Paternity Leave',    15,  15,  0, 0, NULL),
(1, 'BEREAVEMENT','Bereavement Leave',  5,   5,   0, 1, 1),
(1, 'PERSONAL',   'Personal Leave',     3,   2,   0, 0, NULL);

-- ── Bharat Retail (org 2) ─────────────────────────────────────────────────────
INSERT INTO leave_type (org_id, code, name, annual_quota, max_consecutive_days,
                        carry_forward_limit, allowed_in_probation, requires_document_after_days) VALUES
(2, 'COMP_OFF',   'Compensatory Off',   10,  5,  0, 1, NULL),
(2, 'MATERNITY',  'Maternity Leave',    180, 180, 0, 0, 1),
(2, 'PATERNITY',  'Paternity Leave',    15,  15,  0, 0, NULL),
(2, 'BEREAVEMENT','Bereavement Leave',  5,   5,   0, 1, 1),
(2, 'PERSONAL',   'Personal Leave',     3,   2,   0, 0, NULL);

-- ── Balances for new leave types (Acme employees 1-5) ─────────────────────────
INSERT INTO leave_balance (org_id, employee_id, leave_type_id, year, allocated, used, carried_forward)
SELECT 1, e.id, lt.id, 2026, lt.annual_quota, 0, 0
FROM employee e
JOIN leave_type lt ON lt.org_id = 1 AND lt.code IN ('COMP_OFF','MATERNITY','PATERNITY','BEREAVEMENT','PERSONAL')
WHERE e.org_id = 1;

-- ── Balances for new leave types (Bharat employees 6-10) ──────────────────────
INSERT INTO leave_balance (org_id, employee_id, leave_type_id, year, allocated, used, carried_forward)
SELECT 2, e.id, lt.id, 2026, lt.annual_quota, 0, 0
FROM employee e
JOIN leave_type lt ON lt.org_id = 2 AND lt.code IN ('COMP_OFF','MATERNITY','PATERNITY','BEREAVEMENT','PERSONAL')
WHERE e.org_id = 2;
