-- V14__notifications.sql — per-employee in-app notifications

CREATE TABLE notification (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    employee_id BIGINT       NOT NULL,
    org_id      BIGINT       NOT NULL,
    type        VARCHAR(30)  NOT NULL,   -- LEAVE_APPROVED, LEAVE_REJECTED, TICKET_RAISED, TICKET_RESOLVED, TICKET_CLOSED
    title       VARCHAR(200) NOT NULL,
    body        VARCHAR(500) NOT NULL,
    is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_notif_emp_read (employee_id, is_read, created_at DESC)
);
