package com.revget.api.feature.qcm.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.revget.api.feature.qcm.model.QcmSourceType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class DocumentParsingServiceTest {

    private DocumentParsingService parsingService;

    @BeforeEach
    void setUp() {
        parsingService = new DocumentParsingService(new ObjectMapper(), null, null);
    }

    @Test
    @DisplayName("Devrait détecter un document de cours standard sans QCM")
    void shouldDetectCourseMaterial() {
        String text = """
            Chapitre 1 : Introduction à l'algorithmique
            Les algorithmes sont des suites d'instructions précises.
            La complexité temporelle s'exprime généralement à l'aide de la notation grand O.
            Par exemple, le parcours d'une liste de taille n nécessite un temps O(n).
            """;

        DocumentParsingService.DocumentNatureDetection detection = parsingService.detectDocumentNature(text);

        assertEquals(QcmSourceType.COURSE_MATERIAL, detection.detectedType());
        assertEquals(0, detection.questionCount());
    }

    @Test
    @DisplayName("Devrait détecter un recueil de QCMs sans corrigé")
    void shouldDetectExistingMcqWithoutAnswers() {
        String text = """
            Examen Blanc 2024 - Session 1
            
            Question 1 : Quelle est la complexité d'un tri fusion ?
            A) O(n)
            B) O(n log n)
            C) O(n^2)
            D) O(log n)
            
            Question 2 : Le protocole TCP est-il orienté connexion ?
            A) Vrai
            B) Faux
            C) Uniquement en IPv6
            D) Dépend du port
            
            Question 3 : Quelle structure de données suit le principe FIFO ?
            A) Pile
            B) File
            C) Arbre binaire
            D) Table de hachage
            """;

        DocumentParsingService.DocumentNatureDetection detection = parsingService.detectDocumentNature(text);

        assertEquals(QcmSourceType.EXISTING_MCQ_WITHOUT_ANSWERS, detection.detectedType());
        assertEquals(3, detection.questionCount());
    }

    @Test
    @DisplayName("Devrait détecter un recueil de QCMs avec corrigé")
    void shouldDetectExistingMcqWithAnswers() {
        String text = """
            Annales de Pharmacologie
            
            Question 1 : Quel est l'antidote du paracétamol ?
            A) N-acétylcystéine
            B) Naloxone
            C) Flumazénil
            D) Atropine
            
            Question 2 : La morphine agit principalement sur les récepteurs :
            A) Mu
            B) Kappa
            C) Delta
            D) Sigma
            
            Question 3 : L'amoxicilline est un antibiotique de la famille des :
            A) Macrolides
            B) Bêta-lactamines
            C) Aminosides
            D) Quinolones
            
            Corrigé officiel :
            Bonne réponse Question 1 : A
            Bonne réponse Question 2 : A
            Bonne réponse Question 3 : B
            """;

        DocumentParsingService.DocumentNatureDetection detection = parsingService.detectDocumentNature(text);

        assertEquals(QcmSourceType.EXISTING_MCQ_WITH_ANSWERS, detection.detectedType());
        assertEquals(3, detection.questionCount());
    }

    @Test
    @DisplayName("Devrait détecter un recueil complet avec corrigé et explications")
    void shouldDetectExistingMcqWithAnswersAndExplanations() {
        String text = """
            QCM Droit Constitutionnel
            
            Q1. Selon l'article 49 alinéa 3 de la Constitution :
            A) Le Premier ministre peut engager la responsabilité du Gouvernement.
            B) Le Président de la République promulgue la loi.
            C) Le Sénat peut renverser le Gouvernement.
            D) L'Assemblée nationale est dissoute d'office.
            Réponse : A
            Explication : L'article 49 alinéa 3 permet au Premier ministre d'engager la responsabilité sur le vote d'un texte.
            
            Q2. Qui nomme le Premier ministre ?
            A) Le Président de l'Assemblée nationale
            B) Le Conseil constitutionnel
            C) Le Président de la République
            D) Le Congrès
            Réponse : C
            Justification : En vertu de l'article 8 de la Constitution, le Président nomme le Premier ministre.
            
            Q3. Quelle est la durée du mandat présidentiel ?
            A) 7 ans
            B) 5 ans
            C) 4 ans
            D) 6 ans
            Réponse : B
            Explication : Le quinquennat a été instauré par le référendum constitutionnel de 2000.
            """;

        DocumentParsingService.DocumentNatureDetection detection = parsingService.detectDocumentNature(text);

        assertEquals(QcmSourceType.EXISTING_MCQ_WITH_ANSWERS_AND_EXPLANATIONS, detection.detectedType());
        assertEquals(3, detection.questionCount());
    }
}
