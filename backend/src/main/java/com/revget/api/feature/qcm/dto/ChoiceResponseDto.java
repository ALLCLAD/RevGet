package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.Choice;

import java.util.UUID;

public record ChoiceResponseDto(
    UUID publicId,
    String content,
    Boolean isCorrect,
    String feedback,
    Integer orderIndex
) {
    public static ChoiceResponseDto fromEntity(Choice choice) {
        return new ChoiceResponseDto(
            choice.getPublicId(),
            choice.getContent(),
            choice.getIsCorrect(),
            choice.getFeedback(),
            choice.getOrderIndex()
        );
    }
}
