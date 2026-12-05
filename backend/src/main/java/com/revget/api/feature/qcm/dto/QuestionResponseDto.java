package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.Question;

import java.util.List;
import java.util.UUID;

public record QuestionResponseDto(
    UUID publicId,
    String prompt,
    String explanation,
    Integer orderIndex,
    List<ChoiceResponseDto> choices
) {
    public static QuestionResponseDto fromEntity(Question q) {
        List<ChoiceResponseDto> choiceDtos = q.getChoices().stream()
            .map(ChoiceResponseDto::fromEntity)
            .toList();
        return new QuestionResponseDto(
            q.getPublicId(),
            q.getPrompt(),
            q.getExplanation(),
            q.getOrderIndex(),
            choiceDtos
        );
    }
}
