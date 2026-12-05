package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.QuizAttempt;

import java.time.Instant;
import java.util.UUID;

public record QuizAttemptResponseDto(
    UUID publicId,
    UUID quizPublicId,
    String quizTitle,
    int score,
    int totalQuestions,
    int correctAnswersCount,
    int accuracyPercentage,
    int durationSeconds,
    int xpEarned,
    Instant completedAt
) {
    public static QuizAttemptResponseDto fromEntity(QuizAttempt attempt) {
        return new QuizAttemptResponseDto(
            attempt.getPublicId(),
            attempt.getQuiz().getPublicId(),
            attempt.getQuiz().getTitle(),
            attempt.getScore(),
            attempt.getTotalQuestions(),
            attempt.getCorrectAnswersCount(),
            attempt.getAccuracyPercentage(),
            attempt.getDurationSeconds(),
            attempt.getXpEarned(),
            attempt.getCreatedAt()
        );
    }
}
