package com.peopleops;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class PeopleOpsApplication {
    public static void main(String[] args) {
        SpringApplication.run(PeopleOpsApplication.class, args);
    }
}
