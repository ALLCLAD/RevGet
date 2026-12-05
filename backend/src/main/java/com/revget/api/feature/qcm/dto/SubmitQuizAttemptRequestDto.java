package com.revget.api.feature.qcm.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record SubmitQuizAttemptRequestDto(
    @NotNull(message = "Le score est requis")
    @Min(0)
    int score,

    @NotNull(message = "Le total des questions est requis")
    @Min(1)
    int totalQuestions,

    @NotNull(message = "Le nombre de bonnes réponses est requis")
    @Min(0)
    int correctAnswersCount,

    @Min(0)
    @Max(100)
    int accuracyPercentage,

    @Min(0)
    int durationSeconds,

    @Min(0)
    int xpEarned
) {
    public SubmitQuizAttemptRequestDto {
        if (totalQuestions > 0 && accuracyPercentage <= 0) {
            accuracyPercentage = Math.round(((float) correctAnswersCount / totalQuestions) * 100);
        }
    }
}
