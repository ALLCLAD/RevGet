package com.revget.api.feature.qcm.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;
import com.revget.api.feature.qcm.model.QcmSourceType;

import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class DocumentParsingService {

    private static final Logger log = LoggerFactory.getLogger(DocumentParsingService.class);

    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final DynamicAiModelService dynamicAiModelService;

    @Value("${GEMINI_API_KEY:}")
    private String geminiApiKey;

    @org.springframework.beans.factory.annotation.Autowired
    public DocumentParsingService(ObjectMapper objectMapper, DynamicAiModelService dynamicAiModelService) {
        this(objectMapper, dynamicAiModelService, RestClient.builder()
            .requestFactory(new SimpleClientHttpRequestFactory())
            .build());
    }

    public DocumentParsingService(ObjectMapper objectMapper, DynamicAiModelService dynamicAiModelService, RestClient restClient) {
        this.objectMapper = objectMapper;
        this.dynamicAiModelService = dynamicAiModelService;
        this.restClient = restClient;
    }

    /**
     * Extrait le texte intégral propre depuis un fichier PDF, DOCX ou TXT.
     * Si le PDF est un scan ou contient peu de texte extractible, bascule automatiquement sur l'OCR multimodal Gemini.
     */
    public String extractText(MultipartFile file) {
        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null) {
            throw new IllegalArgumentException("Le nom du fichier est invalide.");
        }

        String lowerName = originalFilename.toLowerCase();
        try {
            if (lowerName.endsWith(".pdf")) {
                byte[] bytes = file.getBytes();
                String text = extractTextFromPdf(bytes);

                // Si le document extrait fait moins de 100 caractères (ex: scan pur ou images),
                // déclencher l'OCR multimodal intelligent Gemini
                if (text.length() < 100 && isGeminiAvailable()) {
                    log.info("PDF à faible densité textuelle détecté ({}), bascule sur l'OCR Multimodal Gemini Flash...", originalFilename);
                    String ocrResult = performGeminiOcr(bytes, "application/pdf");
                    if (!ocrResult.isBlank()) {
                        return cleanExtractedText(ocrResult);
                    }
                }
                return text;
            } else if (lowerName.endsWith(".docx")) {
                return extractTextFromDocx(file.getInputStream());
            } else if (lowerName.endsWith(".txt")) {
                return new String(file.getBytes()).trim();
            } else {
                throw new IllegalArgumentException("Format de fichier non supporté. Formats acceptés : .pdf, .docx, .txt");
            }
        } catch (Exception e) {
            log.error("Erreur lors de l'extraction du texte du fichier {}", originalFilename, e);
            throw new RuntimeException("Échec de lecture du document : " + e.getMessage(), e);
        }
    }

    private String extractTextFromPdf(byte[] pdfBytes) throws Exception {
        try (PDDocument document = Loader.loadPDF(pdfBytes)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String rawText = stripper.getText(document);
            return cleanExtractedText(rawText);
        }
    }

    private String extractTextFromDocx(InputStream inputStream) throws Exception {
        try (XWPFDocument docx = new XWPFDocument(inputStream)) {
            StringBuilder sb = new StringBuilder();
            for (XWPFParagraph paragraph : docx.getParagraphs()) {
                String text = paragraph.getText();
                if (text != null && !text.isBlank()) {
                    sb.append(text).append("\n");
                }
            }
            return cleanExtractedText(sb.toString());
        }
    }

    private boolean isGeminiAvailable() {
        return geminiApiKey != null && !geminiApiKey.isBlank() && !geminiApiKey.startsWith("AIzaxxxx");
    }

    /**
     * OCR Multimodal via Gemini 1.5 Flash pour PDF scannés et photocopies d'annales.
     */
    private String performGeminiOcr(byte[] fileBytes, String mimeType) {
        List<String> models = dynamicAiModelService.getAvailableGeminiModels();

        for (String model : models) {
            try {
                String base64Data = Base64.getEncoder().encodeToString(fileBytes);
                String promptText = """
                    Transcris fidèlement et intégralement tout le texte de ce document (scans, manuscrit, colonnes, tableaux, questions d'annales) en Markdown lisible.
                    Ne résume rien, préserve l'intégralité des énoncés et des choix de questions :
                    """;

                Map<String, Object> body = Map.of(
                    "contents", List.of(
                        Map.of("parts", List.of(
                            Map.of("text", promptText),
                            Map.of("inlineData", Map.of(
                                "mimeType", mimeType,
                                "data", base64Data
                            ))
                        ))
                    )
                );

                String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent?key=" + geminiApiKey;

                String response = restClient.post()
                    .uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

                JsonNode root = objectMapper.readTree(response);
                String result = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText();
                if (result != null && !result.isBlank()) {
                    log.info("OCR Multimodal Gemini réussi avec le modèle {}", model);
                    return result;
                }
            } catch (Exception e) {
                log.warn("Échec OCR Gemini avec le modèle {}, tentative sur le modèle suivant : {}", model, e.getMessage());
                dynamicAiModelService.markModelThrottled(model);
            }
        }
        return "";
    }

    /**
     * Calcule l'empreinte SHA-256 d'un fichier pour détection de doublons.
     */
    public String calculateChecksumSha256(byte[] data) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(data);
            return HexFormat.of().formatHex(hash);
        } catch (Exception e) {
            log.warn("Impossible de calculer le checksum SHA-256", e);
            return null;
        }
    }

    /**
     * Résultat structuré de la détection de nature du document.
     */
    public record DocumentNatureDetection(
        QcmSourceType detectedType,
        int questionCount
    ) {}

    /**
     * Analyse heuristique intelligente du texte extrait pour déterminer automatiquement :
     * 1. La nature du document (Support de cours vs QCMs existants avec/sans réponses et explications).
     * 2. Le nombre estimé de questions déjà présentes.
     */
    public DocumentNatureDetection detectDocumentNature(String text) {
        if (text == null || text.isBlank()) {
            return new DocumentNatureDetection(QcmSourceType.COURSE_MATERIAL, 0);
        }

        // 1. Détection des marqueurs de questions
        Pattern qExplicitPattern = Pattern.compile("(?im)^\\s*(?:Question|QCM|Item|Exercice)\\s*(\\d+)[\\s.:)-]");
        Pattern qShortPattern = Pattern.compile("(?im)^\\s*Q\\s*\\.?\\s*(\\d+)[\\s.:)-]");
        Pattern qNumberedPattern = Pattern.compile("(?im)^\\s*(\\d+)[.)-]\\s+[A-ZÀ-ÿ]");

        // Détection des choix multiples A, B, C, D...
        Pattern choicePattern = Pattern.compile("(?im)^\\s*[\\[(]?([A-Ea-e])[\\]).-]");

        Set<Integer> explicitNumbers = new TreeSet<>();
        Matcher m1 = qExplicitPattern.matcher(text);
        while (m1.find()) {
            try {
                explicitNumbers.add(Integer.parseInt(m1.group(1)));
            } catch (NumberFormatException ignored) {}
        }

        Matcher m2 = qShortPattern.matcher(text);
        while (m2.find()) {
            try {
                explicitNumbers.add(Integer.parseInt(m2.group(1)));
            } catch (NumberFormatException ignored) {}
        }

        int choiceCount = 0;
        Matcher mChoice = choicePattern.matcher(text);
        while (mChoice.find()) {
            choiceCount++;
        }

        int numberedCount = 0;
        Matcher m3 = qNumberedPattern.matcher(text);
        while (m3.find()) {
            numberedCount++;
        }

        int estimatedQuestions = 0;
        if (!explicitNumbers.isEmpty()) {
            int maxNum = explicitNumbers.stream().mapToInt(Integer::intValue).max().orElse(0);
            int count = explicitNumbers.size();
            estimatedQuestions = Math.max(count, (maxNum <= count * 2) ? maxNum : count);
        } else if (choiceCount >= 6 && numberedCount >= 3) {
            estimatedQuestions = numberedCount;
        }

        // Si moins de 3 questions ou pas assez de choix, c'est un cours ordinaire
        if (estimatedQuestions < 3 && choiceCount < 8) {
            return new DocumentNatureDetection(QcmSourceType.COURSE_MATERIAL, 0);
        }

        // Si le ratio choix / questions est trop faible, ce n'est pas un recueil de QCMs
        if (choiceCount < estimatedQuestions * 1.2 && choiceCount < 8) {
            return new DocumentNatureDetection(QcmSourceType.COURSE_MATERIAL, 0);
        }

        // 2. Détection des réponses officielles / corrigés
        Pattern answerHeaderPattern = Pattern.compile("(?imu)^\\s*(?:Corrigé|Correction|Grille\\s+de\\s+correction|Solutions?|Réponses?\\s+officielles?|Clé\\s+de\\s+réponse)");
        Pattern answerItemPattern = Pattern.compile("(?imu)(?:Bonne\\s*réponse|Réponse|Solution|Correct)(?:\\s+(?:de\\s+la\\s+|pour\\s+la\\s+|de\\s+l'|du\\s+)?(?:question|qcm|item|Q\\.?)\\s*\\d+)?\\s*[:=-]\\s*([A-E])\\b");
        Pattern answerKeyGridPattern = Pattern.compile("(?imu)(?:^|\\s)(?:Q\\.?\\s*)?\\d+\\s*[:.)-]\\s*([A-E])\\b");

        boolean hasAnswerHeader = answerHeaderPattern.matcher(text).find();
        int answerItemMatches = 0;
        Matcher mAnswer = answerItemPattern.matcher(text);
        while (mAnswer.find()) {
            answerItemMatches++;
        }

        int gridMatches = 0;
        Matcher mGrid = answerKeyGridPattern.matcher(text);
        while (mGrid.find()) {
            gridMatches++;
        }

        boolean hasAnswers = hasAnswerHeader || answerItemMatches >= 1 || (gridMatches >= 3 && gridMatches >= estimatedQuestions / 2);

        // 3. Détection des justifications / explications
        Pattern explanationPattern = Pattern.compile("(?imu)(?:Explications?|Justifications?|Pourquoi\\s*:|Commentaires?|Rationale)\\s*[:=-]?");
        int explanationMatches = 0;
        Matcher mExp = explanationPattern.matcher(text);
        while (mExp.find()) {
            explanationMatches++;
        }

        boolean hasExplanations = explanationMatches >= 2 || (hasAnswers && explanationMatches >= 1);

        QcmSourceType detectedType;
        if (hasAnswers && hasExplanations) {
            detectedType = QcmSourceType.EXISTING_MCQ_WITH_ANSWERS_AND_EXPLANATIONS;
        } else if (hasAnswers) {
            detectedType = QcmSourceType.EXISTING_MCQ_WITH_ANSWERS;
        } else {
            detectedType = QcmSourceType.EXISTING_MCQ_WITHOUT_ANSWERS;
        }

        return new DocumentNatureDetection(detectedType, Math.max(estimatedQuestions, 1));
    }

    /**
     * Nettoie les artefacts de numérisation et normalise les sauts de ligne.
     */
    private String cleanExtractedText(String text) {
        if (text == null) {
            return "";
        }
        return text
            .replaceAll("\r\n", "\n")
            .replaceAll("\r", "\n")
            .replaceAll("[ \t]+", " ")
            .replaceAll("\n{3,}", "\n\n")
            .trim();
    }
}
