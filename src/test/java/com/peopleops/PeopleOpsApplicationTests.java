package com.peopleops;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.MySQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Phase 1 smoke test.
 * Verifies: Spring context starts, Flyway runs V1 (schema) + V2 (seed) cleanly,
 * and Hibernate's ddl-auto=validate passes against the created schema.
 *
 * Requires Docker to be running (Testcontainers spins up a real MySQL 8.4 container).
 */
@SpringBootTest
@Testcontainers
class PeopleOpsApplicationTests {

    @Container
    @ServiceConnection
    static MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.4")
            .withDatabaseName("peopleops_test")
            .withUsername("test")
            .withPassword("test");

    @Test
    void contextLoads() {
        // If this passes: context up, Flyway migrations ran, schema validated.
    }
}
