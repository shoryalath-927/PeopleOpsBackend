-- V7__fix_user_auth_columns.sql
-- Rename camelCase columns to snake_case to match JPA mapping

ALTER TABLE user_auth
    CHANGE COLUMN userName        user_name         VARCHAR(255) NOT NULL,
    CHANGE COLUMN emailVerified   email_verified    TINYINT(1)   NULL,
    CHANGE COLUMN emailVerifiedAt email_verified_at TIMESTAMP    NULL,
    CHANGE COLUMN lastLoginAt     last_login_at     TIMESTAMP    NULL;
