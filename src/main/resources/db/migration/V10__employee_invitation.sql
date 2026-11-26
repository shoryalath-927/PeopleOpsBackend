-- V10__employee_invitation.sql

CREATE TABLE employee_invitation (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    org_id      BIGINT       NOT NULL,
    email       VARCHAR(255) NOT NULL,
    role_id     BIGINT       NOT NULL,
    manager_id  BIGINT       NULL,
    department  VARCHAR(100) NULL,
    token       VARCHAR(255) NOT NULL,
    invited_by  BIGINT       NOT NULL,
    status      ENUM('PENDING','ACCEPTED','EXPIRED') NOT NULL DEFAULT 'PENDING',
    expires_at  TIMESTAMP    NOT NULL,
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_invitation_token (token),
    CONSTRAINT fk_inv_org     FOREIGN KEY (org_id)     REFERENCES organization (id),
    CONSTRAINT fk_inv_role    FOREIGN KEY (role_id)    REFERENCES roles (role_id),
    CONSTRAINT fk_inv_inviter FOREIGN KEY (invited_by) REFERENCES employee (id)
);

-- Add extra hierarchy roles to seed orgs
INSERT INTO roles (role_name, description, is_editable) VALUES
('CEO',       'Chief Executive Officer — top of hierarchy',    0),
('VP',        'Vice President',                               1),
('DIRECTOR',  'Director',                                     1),
('TEAM_LEAD', 'Team Lead — leads a small team',               1);
