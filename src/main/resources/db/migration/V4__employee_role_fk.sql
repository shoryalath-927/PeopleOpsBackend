-- V4__employee_role_fk.sql
-- Migrate employee.role (ENUM column) to employee.role_id (FK to roles table)

ALTER TABLE employee ADD COLUMN role_id BIGINT NULL;

UPDATE employee SET role_id = 1 WHERE role = 'HR_ADMIN';
UPDATE employee SET role_id = 2 WHERE role = 'MANAGER';
UPDATE employee SET role_id = 3 WHERE role = 'EMPLOYEE';

ALTER TABLE employee MODIFY COLUMN role_id BIGINT NOT NULL;
ALTER TABLE employee ADD CONSTRAINT fk_employee_role FOREIGN KEY (role_id) REFERENCES roles (role_id);
ALTER TABLE employee ADD COLUMN profile_image_url VARCHAR(500) NULL;
ALTER TABLE employee DROP COLUMN role;
