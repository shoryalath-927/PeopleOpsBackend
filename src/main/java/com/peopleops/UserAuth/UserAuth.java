package com.peopleops.UserAuth;

import com.peopleops.employee.Employee;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "user_auth")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserAuth {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(name = "user_name", nullable = false)
    String userName;

    @Column(name = "password", nullable = false)
    String password;

    @Column(name = "enabled", nullable = false)
    Boolean enabled;

    @OneToOne
    @JoinColumn(name = "employee")
    Employee emp;

    @Column(name = "email_verified")
    Boolean emailVerified;

    @Column(name = "email_verified_at")
    LocalDateTime emailVerifiedAt;

    @Column(name = "last_login_at")
    LocalDateTime lastLoginAt;
}
