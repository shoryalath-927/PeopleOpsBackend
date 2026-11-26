-- V13__support_tickets.sql — employee support-ticket system

CREATE TABLE support_ticket (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    org_id      BIGINT       NOT NULL,
    employee_id BIGINT       NOT NULL,
    subject     VARCHAR(500) NOT NULL,
    description TEXT         NOT NULL,
    category    ENUM('LEAVE','ATTENDANCE','PAYROLL','IT','HR_POLICY','GENERAL') NOT NULL DEFAULT 'GENERAL',
    priority    ENUM('LOW','MEDIUM','HIGH') NOT NULL DEFAULT 'MEDIUM',
    status      ENUM('OPEN','IN_PROGRESS','RESOLVED','CLOSED') NOT NULL DEFAULT 'OPEN',
    resolved_by BIGINT       NULL,
    resolution  VARCHAR(2000) NULL,
    resolved_at TIMESTAMP    NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_ticket_emp  (employee_id, created_at DESC),
    INDEX idx_ticket_org  (org_id, status),
    CONSTRAINT fk_ticket_emp      FOREIGN KEY (employee_id) REFERENCES employee (id),
    CONSTRAINT fk_ticket_org      FOREIGN KEY (org_id)      REFERENCES organization (id),
    CONSTRAINT fk_ticket_resolver FOREIGN KEY (resolved_by) REFERENCES employee (id)
);
