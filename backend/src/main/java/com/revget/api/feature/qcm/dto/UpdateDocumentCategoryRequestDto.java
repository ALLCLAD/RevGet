package com.revget.api.feature.qcm.dto;

import com.revget.api.feature.qcm.model.DocumentCategory;
import jakarta.validation.constraints.NotNull;

public record UpdateDocumentCategoryRequestDto(
    @NotNull(message = "La catégorie est obligatoire")
    DocumentCategory category
) {}
