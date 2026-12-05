package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.DifficultyLevel;
import com.revget.api.feature.qcm.model.QcmSourceType;
import com.revget.api.feature.qcm.model.QuizMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record GenerateQuizRequestDto(
    @NotBlank(message = "Le sujet ou thème est obligatoire")
    String topic,

    String courseContent,

    UUID documentPublicId,

    @NotNull(message = "Le niveau de difficulté est obligatoire")
    DifficultyLevel difficulty,

    @NotNull(message = "Le mode de quiz est obligatoire")
    QuizMode mode,

    QcmSourceType sourceType,

    Integer sessionDurationMinutes,

    @Min(value = 10, message = "Le nombre de questions minimum est 10")
    @Max(value = 300, message = "Le nombre de questions maximum est 300")
    int questionCount
) {
    public GenerateQuizRequestDto {
        if (questionCount <= 0) {
            questionCount = 20;
        }
        if (difficulty == null) {
            difficulty = DifficultyLevel.MOYEN;
        }
        if (mode == null) {
            mode = QuizMode.ENTRAINEMENT;
        }
        if (sourceType == null) {
            sourceType = QcmSourceType.COURSE_MATERIAL;
        }
        if (sessionDurationMinutes != null && sessionDurationMinutes > 0) {
            // Arrondir au multiple de 5 le plus proche et borner entre 10 et 180 min
            int rounded = Math.round(sessionDurationMinutes / 5.0f) * 5;
            sessionDurationMinutes = Math.clamp(rounded, 10, 180);
        }
    }
}
