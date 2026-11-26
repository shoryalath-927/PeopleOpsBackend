package com.peopleops.auth;

public record RegisterRequest(
        String orgName,
        String orgCode,
        String empName,
        String email,
        String password

) {
}
