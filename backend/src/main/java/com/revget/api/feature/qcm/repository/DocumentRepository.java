package com.revget.api.feature.qcm.repository;

import com.revget.api.feature.qcm.model.Document;
import com.revget.api.feature.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DocumentRepository extends JpaRepository<Document, Long> {

    Optional<Document> findByPublicId(UUID publicId);

    List<Document> findByOwnerOrderByCreatedAtDesc(User owner);

    Optional<Document> findByOwnerAndChecksumSha256(User owner, String checksumSha256);

    long countByOwner(User owner);
}
