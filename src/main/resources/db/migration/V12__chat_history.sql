-- V12__chat_history.sql — persist copilot conversations per employee

CREATE TABLE chat_session (
    id          VARCHAR(36)  NOT NULL,         -- UUID from client (crypto.randomUUID)
    employee_id BIGINT       NOT NULL,
    org_id      BIGINT       NOT NULL,
    title       VARCHAR(500) NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_chat_session_emp (employee_id, updated_at DESC),
    CONSTRAINT fk_chat_session_emp FOREIGN KEY (employee_id) REFERENCES employee (id)
);

CREATE TABLE chat_message (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    session_id  VARCHAR(36)  NOT NULL,
    role        ENUM('user','assistant') NOT NULL,
    content     TEXT         NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_chat_msg_session (session_id),
    CONSTRAINT fk_chat_msg_session FOREIGN KEY (session_id) REFERENCES chat_session (id) ON DELETE CASCADE
);
