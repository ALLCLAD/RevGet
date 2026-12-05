package com.revget.api.core.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Executes DB migrations that are not handled by Hibernate auto‑ddl.
 * <p>
 * - Extends {@code source_type} column length to 60 characters.
 * - Adds {@code user_category} column to {@code documents} if missing.
 * The statements are idempotent – errors are caught and logged.
 */
@Component
public class SchemaMigrationInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SchemaMigrationInitializer.class);
    private final JdbcTemplate jdbcTemplate;

    public SchemaMigrationInitializer(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        // 1. Extend quizzes.source_type length
        try {
            jdbcTemplate.execute("ALTER TABLE quizzes ALTER COLUMN source_type TYPE varchar(60);");
            log.info("Schema migration: extended quizzes.source_type to varchar(60)");
        } catch (Exception e) {
            log.debug("Schema migration: quizzes.source_type already varchar(60) or not PostgreSQL – {}", e.getMessage());
        }

        // 2. Add user_category column to documents if absent
        try {
            jdbcTemplate.execute("ALTER TABLE documents ADD COLUMN IF NOT EXISTS user_category varchar(30) DEFAULT 'COURSE_MATERIAL';");
            log.info("Schema migration: ensured documents.user_category column exists");
        } catch (Exception e) {
            log.debug("Schema migration: failed to add documents.user_category – {}", e.getMessage());
        }
    }
}
