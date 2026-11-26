-- V3__roles_modules.sql — Roles and module-based permission tables

CREATE TABLE roles (
    role_id     BIGINT       NOT NULL AUTO_INCREMENT,
    role_name   VARCHAR(100) NOT NULL,
    description VARCHAR(255) NULL,
    is_editable TINYINT(1)   NOT NULL DEFAULT 0,
    created_by  BIGINT       NULL,
    updated_by  BIGINT       NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id),
    UNIQUE KEY uk_role_name (role_name),
    CONSTRAINT fk_role_created_by FOREIGN KEY (created_by) REFERENCES employee (id),
    CONSTRAINT fk_role_updated_by FOREIGN KEY (updated_by) REFERENCES employee (id)
);

CREATE TABLE modules (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    name       VARCHAR(100) NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_module_name (name)
);

CREATE TABLE role_module_mapping (
    id        BIGINT NOT NULL AUTO_INCREMENT,
    role_id   BIGINT NOT NULL,
    module_id BIGINT NOT NULL,
    privilege ENUM('READ','WRITE','NO_ACCESS') NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_role_module (role_id, module_id),
    CONSTRAINT fk_rmm_role   FOREIGN KEY (role_id)   REFERENCES roles (role_id),
    CONSTRAINT fk_rmm_module FOREIGN KEY (module_id) REFERENCES modules (id)
);

-- Seed default modules
INSERT INTO modules (name) VALUES
('EMPLOYEES'), ('LEAVE_TYPES'), ('LEAVE_REQUESTS'), ('HOLIDAYS'),
('ATTENDANCE'), ('AUDIT_LOG'), ('ROLES');

-- Seed default roles (matching old Employee.Role enum values for migration)
INSERT INTO roles (role_id, role_name, description, is_editable) VALUES
(1, 'HR_ADMIN',  'HR Administrator – full access to all modules', 0),
(2, 'MANAGER',   'Team manager – can approve/reject leave, view team', 0),
(3, 'EMPLOYEE',  'Regular employee – self-service access', 1);
