package com.revget.api.feature.qcm.model;

/**
 * Type de support source utilisé pour la génération du questionnaire QCM.
 */
public enum QcmSourceType {
    /**
     * Support de cours (polycopié, diapos, fiches) :
     * L'IA identifie les notions fondamentales et crée entièrement les questions, 4 choix et justifications.
     */
    COURSE_MATERIAL,

    /**
     * Annales ou questionnaire d'examen sans corrigé :
     * L'IA extrait les questions existantes, détermine la bonne réponse et rédige les explications.
     */
    EXISTING_MCQ_WITHOUT_ANSWERS,

    /**
     * Annales ou questionnaire d'examen avec corrigé fourni :
     * L'IA extrait questions et réponses officielles, valide la cohérence et rédige les explications si manquantes.
     */
    EXISTING_MCQ_WITH_ANSWERS,

    /**
     * Annales ou recueil de QCMs complet avec corrigé et explications détaillées :
     * L'IA extrait les questions, réponses officielles et explications fournies pour les indexer fidèlement.
     */
    EXISTING_MCQ_WITH_ANSWERS_AND_EXPLANATIONS
}
