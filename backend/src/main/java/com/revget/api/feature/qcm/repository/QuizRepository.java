package com.revget.api.feature.qcm.repository;

import com.revget.api.feature.qcm.model.Quiz;
import com.revget.api.feature.user.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface QuizRepository extends JpaRepository<Quiz, Long> {

    Optional<Quiz> findByPublicId(UUID publicId);

    List<Quiz> findByOwnerOrderByCreatedAtDesc(User owner);

    List<Quiz> findByDocumentOrderByCreatedAtDesc(com.revget.api.feature.qcm.model.Document document);

    Optional<Quiz> findFirstByDocumentOrderByCreatedAtDesc(com.revget.api.feature.qcm.model.Document document);

    long countByOwner(User owner);
}
