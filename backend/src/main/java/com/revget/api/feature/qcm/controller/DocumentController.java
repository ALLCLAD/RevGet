package com.revget.api.feature.qcm.controller;

import com.revget.api.feature.qcm.dto.DocumentResponseDto;
import com.revget.api.feature.qcm.service.DocumentService;
import com.revget.api.feature.user.model.User;
import com.revget.api.feature.user.service.UserService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import com.revget.api.feature.qcm.dto.UpdateDocumentCategoryRequestDto;
import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DocumentService documentService;
    private final UserService userService;

    public DocumentController(DocumentService documentService, UserService userService) {
        this.documentService = documentService;
        this.userService = userService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentResponseDto> uploadDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "category", required = false) String category,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        DocumentResponseDto response = documentService.uploadAndParseDocument(file, category, user);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<DocumentResponseDto>> getUserDocuments(
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        List<DocumentResponseDto> response = documentService.getUserDocuments(user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{publicId}")
    public ResponseEntity<DocumentResponseDto> getDocument(
            @PathVariable java.util.UUID publicId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        com.revget.api.feature.qcm.model.Document doc = documentService.getDocumentByPublicId(publicId, user);
        return ResponseEntity.ok(documentService.mapToDto(doc));
    }

    @PatchMapping("/{publicId}/title")
    public ResponseEntity<DocumentResponseDto> updateDocumentTitle(
            @PathVariable java.util.UUID publicId,
            @jakarta.validation.Valid @RequestBody com.revget.api.feature.qcm.dto.UpdateDocumentTitleRequestDto request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        User user = userService.processGoogleUser(jwt);
        DocumentResponseDto response = documentService.updateDocumentTitle(publicId, request.title(), user);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{publicId}/category")
    public ResponseEntity<DocumentResponseDto> updateDocumentCategory(
            @PathVariable java.util.UUID publicId,
            @Valid @RequestBody UpdateDocumentCategoryRequestDto request,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.processGoogleUser(jwt);
        DocumentResponseDto response = documentService.updateDocumentCategory(publicId, request.category(), user);
        return ResponseEntity.ok(response);
    }

    @DeleteMapping("/{publicId}")
    public ResponseEntity<Void> deleteDocument(
            @PathVariable java.util.UUID publicId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.processGoogleUser(jwt);
        documentService.deleteDocument(publicId, user);
        return ResponseEntity.noContent().build();
    }
}
