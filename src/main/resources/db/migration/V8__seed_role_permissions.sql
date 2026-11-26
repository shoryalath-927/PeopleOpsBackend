-- V8__seed_role_permissions.sql
-- Default module permissions for the three built-in roles.
-- HR can change these via the Roles UI after setup.

-- HR_ADMIN (role_id=1): WRITE access to everything
INSERT INTO role_module_mapping (role_id, module_id, privilege)
SELECT 1, id, 'WRITE' FROM modules;

-- MANAGER (role_id=2): WRITE to LEAVE_REQUESTS, READ to the rest (no ROLES/AUDIT)
INSERT INTO role_module_mapping (role_id, module_id, privilege)
SELECT 2, id, 'WRITE' FROM modules WHERE name IN ('LEAVE_REQUESTS', 'ATTENDANCE');
INSERT INTO role_module_mapping (role_id, module_id, privilege)
SELECT 2, id, 'READ'  FROM modules WHERE name IN ('EMPLOYEES', 'LEAVE_TYPES', 'HOLIDAYS');

-- EMPLOYEE (role_id=3): WRITE to own LEAVE_REQUESTS + ATTENDANCE, READ to HOLIDAYS + LEAVE_TYPES
INSERT INTO role_module_mapping (role_id, module_id, privilege)
SELECT 3, id, 'WRITE' FROM modules WHERE name IN ('LEAVE_REQUESTS', 'ATTENDANCE');
INSERT INTO role_module_mapping (role_id, module_id, privilege)
SELECT 3, id, 'READ'  FROM modules WHERE name IN ('HOLIDAYS', 'LEAVE_TYPES');
