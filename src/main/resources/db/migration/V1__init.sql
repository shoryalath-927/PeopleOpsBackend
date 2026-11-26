-- V1__init.sql  ─  PeopleOps Copilot full schema
-- Flyway manages all DDL. Spring Boot ddl-auto=validate only.

-- ── organisation ─────────────────────────────────────────────────────────────
CREATE TABLE organization (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    name       VARCHAR(200) NOT NULL,
    code       VARCHAR(50)  NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_org_code (code)
);

-- ── employee ──────────────────────────────────────────────────────────────────
CREATE TABLE employee (
    id                  BIGINT       NOT NULL AUTO_INCREMENT,
    org_id              BIGINT       NOT NULL,
    emp_code            VARCHAR(50)  NOT NULL,
    name                VARCHAR(200) NOT NULL,
    email               VARCHAR(255) NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,
    role                ENUM('EMPLOYEE','MANAGER','HR_ADMIN') NOT NULL DEFAULT 'EMPLOYEE',
    manager_id          BIGINT       NULL,
    department          VARCHAR(100) NULL,
    joining_date        DATE         NOT NULL,
    probation_end_date  DATE         NULL,
    active              TINYINT(1)   NOT NULL DEFAULT 1,
    created_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_employee_email_org  (email,    org_id),
    UNIQUE KEY uk_employee_code_org   (emp_code, org_id),
    CONSTRAINT fk_employee_org     FOREIGN KEY (org_id)     REFERENCES organization (id),
    CONSTRAINT fk_employee_manager FOREIGN KEY (manager_id) REFERENCES employee (id)
);

-- ── leave_type ────────────────────────────────────────────────────────────────
-- All leave rules live here per organisation – no hardcoded numbers in code.
CREATE TABLE leave_type (
    id                           BIGINT       NOT NULL AUTO_INCREMENT,
    org_id                       BIGINT       NOT NULL,
    code                         VARCHAR(20)  NOT NULL,  -- CASUAL / SICK / EARNED
    name                         VARCHAR(100) NOT NULL,
    annual_quota                 INT          NOT NULL,
    max_consecutive_days         INT          NOT NULL,
    carry_forward_limit          INT          NOT NULL DEFAULT 0,
    allowed_in_probation         TINYINT(1)   NOT NULL DEFAULT 0,
    requires_document_after_days INT          NULL,
    created_at                   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_leave_type_code_org (code, org_id),
    CONSTRAINT fk_leave_type_org FOREIGN KEY (org_id) REFERENCES organization (id)
);

-- ── leave_balance ─────────────────────────────────────────────────────────────
-- used is incremented only on APPROVE, not on apply.
CREATE TABLE leave_balance (
    id              BIGINT NOT NULL AUTO_INCREMENT,
    org_id          BIGINT NOT NULL,
    employee_id     BIGINT NOT NULL,
    leave_type_id   BIGINT NOT NULL,
    year            INT    NOT NULL,
    allocated       INT    NOT NULL DEFAULT 0,
    used            INT    NOT NULL DEFAULT 0,
    carried_forward INT    NOT NULL DEFAULT 0,
    created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_leave_balance (employee_id, leave_type_id, year),
    CONSTRAINT fk_leave_balance_org      FOREIGN KEY (org_id)        REFERENCES organization (id),
    CONSTRAINT fk_leave_balance_employee FOREIGN KEY (employee_id)   REFERENCES employee    (id),
    CONSTRAINT fk_leave_balance_type     FOREIGN KEY (leave_type_id) REFERENCES leave_type  (id)
);

-- ── leave_request ─────────────────────────────────────────────────────────────
CREATE TABLE leave_request (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    org_id        BIGINT       NOT NULL,
    employee_id   BIGINT       NOT NULL,
    leave_type_id BIGINT       NOT NULL,
    start_date    DATE         NOT NULL,
    end_date      DATE         NOT NULL,
    days          INT          NOT NULL,
    reason        VARCHAR(1000) NULL,
    status        ENUM('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
    applied_by    BIGINT       NOT NULL,
    decided_by    BIGINT       NULL,
    decided_at    TIMESTAMP    NULL,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_leave_request_org        FOREIGN KEY (org_id)        REFERENCES organization (id),
    CONSTRAINT fk_leave_request_employee   FOREIGN KEY (employee_id)   REFERENCES employee    (id),
    CONSTRAINT fk_leave_request_type       FOREIGN KEY (leave_type_id) REFERENCES leave_type  (id),
    CONSTRAINT fk_leave_request_applied_by FOREIGN KEY (applied_by)    REFERENCES employee    (id),
    CONSTRAINT fk_leave_request_decided_by FOREIGN KEY (decided_by)    REFERENCES employee    (id)
);

-- ── holiday ───────────────────────────────────────────────────────────────────
CREATE TABLE holiday (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    org_id     BIGINT       NOT NULL,
    date       DATE         NOT NULL,
    name       VARCHAR(200) NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_holiday_org_date (org_id, date),
    CONSTRAINT fk_holiday_org FOREIGN KEY (org_id) REFERENCES organization (id)
);

-- ── attendance_record ─────────────────────────────────────────────────────────
CREATE TABLE attendance_record (
    id          BIGINT    NOT NULL AUTO_INCREMENT,
    org_id      BIGINT    NOT NULL,
    employee_id BIGINT    NOT NULL,
    date        DATE      NOT NULL,
    check_in    DATETIME  NULL,
    check_out   DATETIME  NULL,
    status      ENUM('PRESENT','ABSENT','HALF_DAY','ON_LEAVE','HOLIDAY') NOT NULL,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_attendance_emp_date (employee_id, date),
    CONSTRAINT fk_attendance_org      FOREIGN KEY (org_id)      REFERENCES organization (id),
    CONSTRAINT fk_attendance_employee FOREIGN KEY (employee_id) REFERENCES employee    (id)
);

-- ── audit_log ─────────────────────────────────────────────────────────────────
-- Insert-only.  Every state-changing action writes a row here (pass or fail).
CREATE TABLE audit_log (
    id                 BIGINT       NOT NULL AUTO_INCREMENT,
    org_id             BIGINT       NOT NULL,
    actor_employee_id  BIGINT       NOT NULL,
    action             VARCHAR(100) NOT NULL,  -- e.g. APPLY_LEAVE, APPROVE_LEAVE
    target_employee_id BIGINT       NULL,
    payload_json       TEXT         NULL,
    outcome            ENUM('ALLOWED','BLOCKED','FAILED') NOT NULL,
    reason             VARCHAR(500) NULL,
    source             ENUM('API','AGENT') NOT NULL DEFAULT 'API',
    created_at         TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_audit_org_created (org_id, created_at),
    CONSTRAINT fk_audit_org   FOREIGN KEY (org_id)            REFERENCES organization (id),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_employee_id) REFERENCES employee    (id)
);

-- ── policy_document ───────────────────────────────────────────────────────────
-- Stub – Member 2 (RAG) builds on this.
CREATE TABLE policy_document (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    org_id      BIGINT       NOT NULL,
    name        VARCHAR(500) NOT NULL,
    version     VARCHAR(50)  NOT NULL,
    active      TINYINT(1)   NOT NULL DEFAULT 1,
    uploaded_by BIGINT       NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_policy_doc_org      FOREIGN KEY (org_id)      REFERENCES organization (id),
    CONSTRAINT fk_policy_doc_uploader FOREIGN KEY (uploaded_by) REFERENCES employee    (id)
);

-- ── policy_chunk ──────────────────────────────────────────────────────────────
-- Stub – Member 2 stores text chunks + vector embeddings here.
CREATE TABLE policy_chunk (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    org_id      BIGINT       NOT NULL,
    document_id BIGINT       NOT NULL,
    section     VARCHAR(500) NULL,
    page        INT          NULL,
    content     TEXT         NOT NULL,
    embedding   JSON         NULL,     -- float array, populated by RAG pipeline
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_chunk_org (org_id),
    CONSTRAINT fk_chunk_org      FOREIGN KEY (org_id)      REFERENCES organization    (id),
    CONSTRAINT fk_chunk_document FOREIGN KEY (document_id) REFERENCES policy_document (id)
);
