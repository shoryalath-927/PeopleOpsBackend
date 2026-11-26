-- V5__user_auth.sql — UserAuth table for extended authentication tracking

CREATE TABLE UserAuth (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    userName        VARCHAR(255) NOT NULL,
    password        VARCHAR(255) NOT NULL,
    enabled         TINYINT(1)   NOT NULL DEFAULT 1,
    employee        BIGINT       NULL,
    emailVerified   TINYINT(1)   NULL,
    emailVerifiedAt TIMESTAMP    NULL,
    lastLoginAt     TIMESTAMP    NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_userauth_username (userName),
    CONSTRAINT fk_userauth_employee FOREIGN KEY (employee) REFERENCES employee (id)
);
