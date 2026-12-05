package com.revget.api.feature.user.model;

import com.revget.api.core.config.BaseAuditableEntity;
import jakarta.persistence.*;

import java.util.UUID;

@Entity
@Table(
    name = "users",
    indexes = {
        @Index(name = "idx_users_public_id", columnList = "public_id", unique = true),
        @Index(name = "idx_users_google_id", columnList = "google_id", unique = true),
        @Index(name = "idx_users_email", columnList = "email")
    }
)
public class User extends BaseAuditableEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", nullable = false, updatable = false)
    private Long id;

    @Column(name = "public_id", nullable = false, unique = true, updatable = false)
    private UUID publicId;

    @Column(name = "google_id", nullable = false, unique = true, updatable = false)
    private String googleId;

    @Column(name = "email", nullable = false)
    private String email;

    @Column(name = "full_name")
    private String fullName;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "xp_total", nullable = false)
    private long xpTotal;

    @Column(name = "current_level", nullable = false)
    private int currentLevel;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false)
    private Role role;

    @Column(name = "daily_generation_count", columnDefinition = "integer default 0")
    private Integer dailyGenerationCount = 0;

    @Column(name = "last_generation_date")
    private java.time.LocalDate lastGenerationDate = java.time.LocalDate.now();

    public User() {
    }

    public User(String googleId, String email, String fullName, String avatarUrl, Role role) {
        this.publicId = UUID.randomUUID();
        this.googleId = googleId;
        this.email = email;
        this.fullName = fullName;
        this.avatarUrl = avatarUrl;
        this.role = role != null ? role : Role.USER;
        this.xpTotal = 0L;
        this.currentLevel = 1;
        this.dailyGenerationCount = 0;
        this.lastGenerationDate = java.time.LocalDate.now();
    }

    @PrePersist
    public void ensurePublicId() {
        if (this.publicId == null) {
            this.publicId = UUID.randomUUID();
        }
        if (this.role == null) {
            this.role = Role.USER;
        }
    }

    public Long getId() {
        return id;
    }

    public UUID getPublicId() {
        return publicId;
    }

    public void setPublicId(UUID publicId) {
        this.publicId = publicId;
    }

    public String getGoogleId() {
        return googleId;
    }

    public void setGoogleId(String googleId) {
        this.googleId = googleId;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
    }

    public long getXpTotal() {
        return xpTotal;
    }

    public void setXpTotal(long xpTotal) {
        this.xpTotal = xpTotal;
    }

    public int getCurrentLevel() {
        return currentLevel;
    }

    public void setCurrentLevel(int currentLevel) {
        this.currentLevel = currentLevel;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public int getDailyGenerationCount() {
        resetDailyQuotaIfNewDay();
        return dailyGenerationCount != null ? dailyGenerationCount : 0;
    }

    public void setDailyGenerationCount(Integer dailyGenerationCount) {
        this.dailyGenerationCount = dailyGenerationCount != null ? dailyGenerationCount : 0;
    }

    public java.time.LocalDate getLastGenerationDate() {
        return lastGenerationDate;
    }

    public void setLastGenerationDate(java.time.LocalDate lastGenerationDate) {
        this.lastGenerationDate = lastGenerationDate;
    }

    public boolean canGenerate(int dailyLimit) {
        resetDailyQuotaIfNewDay();
        int count = this.dailyGenerationCount != null ? this.dailyGenerationCount : 0;
        return count < dailyLimit;
    }

    public void incrementDailyGeneration() {
        resetDailyQuotaIfNewDay();
        int count = this.dailyGenerationCount != null ? this.dailyGenerationCount : 0;
        this.dailyGenerationCount = count + 1;
    }

    public int getRemainingGenerations(int dailyLimit) {
        resetDailyQuotaIfNewDay();
        int count = this.dailyGenerationCount != null ? this.dailyGenerationCount : 0;
        return Math.max(0, dailyLimit - count);
    }

    public void resetDailyQuotaIfNewDay() {
        java.time.LocalDate today = java.time.LocalDate.now();
        if (this.dailyGenerationCount == null) {
            this.dailyGenerationCount = 0;
        }
        if (this.lastGenerationDate == null || !this.lastGenerationDate.isEqual(today)) {
            this.dailyGenerationCount = 0;
            this.lastGenerationDate = today;
        }
    }
}
