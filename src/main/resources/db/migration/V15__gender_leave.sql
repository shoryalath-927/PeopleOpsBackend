-- V15: Add gender to employee; add applicable_gender to leave_type
-- applicable_gender NULL = all genders; MALE/FEMALE = restricted

ALTER TABLE employee ADD COLUMN gender VARCHAR(10) NULL;

ALTER TABLE leave_type ADD COLUMN applicable_gender VARCHAR(10) NULL;

-- Maternity → females only, Paternity → males only
UPDATE leave_type SET applicable_gender = 'FEMALE' WHERE code = 'MATERNITY';
UPDATE leave_type SET applicable_gender = 'MALE'   WHERE code = 'PATERNITY';
