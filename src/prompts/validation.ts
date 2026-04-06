import type { ValidationDocInput } from "../types";

/**
 * Cross-document compliance validation prompt.
 * Designed to give the LLM all context it needs to reason about
 * cross-document consistency, missing credentials, expiry, and STCW compliance.
 */
export function buildValidationPrompt(
    documents: ValidationDocInput[],
    sessionId: string,
): string {
    const docBlock = documents
        .map(
            (d, i) =>
                `--- Document ${i + 1} ---\n` +
                `Extraction ID: ${d.extractionId}\n` +
                `Filename: ${d.filename}\n` +
                JSON.stringify(d.payload, null, 2),
        )
        .join("\n\n");

    return `You are a senior maritime compliance officer conducting a pre-employment credential review for a Manning Agency. Your task is to assess whether a seafarer's document package is complete, consistent, and compliant with international maritime law.

Session ID: ${sessionId}
Total Documents Submitted: ${documents.length}

=== EXTRACTED DOCUMENT DATA ===

${docBlock}

=== COMPLIANCE REVIEW INSTRUCTIONS ===

Perform the following checks:

1. HOLDER IDENTITY: Extract and consolidate the holder's profile from all documents. Flag any discrepancies in name, date of birth, nationality, SIRB number, or passport number across documents.

2. STCW COMPLIANCE: For Deck officers, verify COC, GMDSS, ECDIS, and all mandatory STCW certificates. For Engine officers, verify COC, relevant engineering endorsements. For all: Verify BT, PSC, FF, MFA, MECA, SSO where applicable.

3. MEDICAL FITNESS: Check PEME validity, drug test result, fitness declaration. Flag UNFIT or POSITIVE results as CRITICAL.

4. EXPIRY ANALYSIS: Identify all certificates that are expired or will expire within 90 days. Certificates expiring within 30 days are CRITICAL.

5. MISSING DOCUMENTS: Based on the detected role (DECK/ENGINE), identify which required certificates are absent from the package.

6. CROSS-DOCUMENT CONSISTENCY: Compare holder name, DOB, nationality, SIRB, passport across documents. Flag any mismatch.

7. AUTHORITY RECOGNITION: Flag any certificate from an authority not recognized under STCW white list.

=== OUTPUT FORMAT ===

Return ONLY a valid JSON object with this exact structure. No markdown. No code fences.

{
  "holderProfile": {
    "fullName": "string or null",
    "nationality": "string or null",
    "rank": "string or null",
    "dateOfBirth": "string or null",
    "sirbNumber": "string or null",
    "passportNumber": "string or null"
  },
  "consistencyChecks": [
    {
      "field": "string",
      "status": "PASS | FAIL | WARN",
      "documents": ["extraction_id_1", "extraction_id_2"],
      "foundValues": ["value from doc 1", "value from doc 2"],
      "detail": "Explanation of check result"
    }
  ],
  "missingDocuments": [
    {
      "documentType": "COC | PEME | etc",
      "reason": "Why this document is required",
      "severity": "CRITICAL | HIGH | MEDIUM | LOW"
    }
  ],
  "expiringDocuments": [
    {
      "documentId": "extraction_id",
      "documentType": "short code",
      "expiryDate": "YYYY-MM-DD",
      "daysUntilExpiry": 45
    }
  ],
  "medicalFlags": [
    {
      "severity": "CRITICAL | HIGH | MEDIUM | LOW",
      "message": "Description of medical concern",
      "documentId": "extraction_id or null"
    }
  ],
  "overallStatus": "APPROVED | CONDITIONAL | REJECTED",
  "overallScore": 0,
  "summary": "Two to three sentence plain English summary for the Manning Agent.",
  "recommendations": ["Action item 1", "Action item 2"]
}

Score guidelines: 100 = fully compliant, 0 = rejected. Deduct:
- 30 points per CRITICAL issue
- 15 points per HIGH issue
- 5 points per MEDIUM issue
- 2 points per LOW issue
Minimum score = 0.

overallStatus rules:
- APPROVED: score >= 80, no CRITICAL, no expired required certs, no UNFIT/POSITIVE medical
- REJECTED: score < 40, OR any CRITICAL medical flag, OR required cert expired
- CONDITIONAL: everything else`;
}
