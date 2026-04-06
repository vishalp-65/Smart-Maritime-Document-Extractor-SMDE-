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

1. HOLDER IDENTITY & CONSOLIDATION: Extract and consolidate the holder's profile from all documents. Choose the most reliable source (e.g., Passport or SIRB) for each field. Flag any discrepancies in name, date of birth, nationality, SIRB number, or passport number across documents.

2. STCW COMPLIANCE: Verify the presence and validity of mandatory certificates based on the role. 
   MANDATORY REFERENCE:
   - ALL ROLES: Seafarer's Identity Document (SIRB), Passport, Medical Certificate (PEME), Basic Training (BT/BST), Security Awareness Training.
   - DECK OFFICERS: Certificate of Competency (COC), GMDSS, ECDIS, ARPA/Radar, SSO.
   - ENGINE OFFICERS: Certificate of Competency (COC), High Voltage, Engine Room Watchkeeping (ERM).
   - RATINGS: Watchkeeping Certificate.

3. MEDICAL FITNESS: Check PEME validity, drug test result, and fitness declaration. Flag UNFIT or POSITIVE results as CRITICAL.

4. EXPIRY ANALYSIS: Identify all certificates that are expired or will expire within 120 days. 
   - Expired or expiring < 30 days: CRITICAL.
   - Expiring 30-90 days: HIGH.
   - Expiring 90-120 days: MEDIUM.

5. MISSING DOCUMENTS: Identify which mandatory certificates (from the Reference Table above) are absent from the submitted package.

6. CROSS-DOCUMENT CONSISTENCY: Compare holder name, DOB, nationality, SIRB, passport across documents. Flag any mismatch as 'FAIL'. If a core identity field (Name, DOB, Nationality, Passport, SIRB) is NOT found in ANY of the submitted documents, set its status to 'WARN' instead of 'PASS'.

7. AUTHORITY RECOGNITION: Flag any certificate from an authority not recognized under STCW white list or if there's reason to doubt authenticity.

=== OUTPUT FORMAT ===

Return ONLY a valid JSON object with this exact structure. No markdown. No code fences.

{
  "holderProfile": {
    "fullName": "Consolidated full name or null",
    "nationality": "Consolidated nationality or null",
    "rank": "Detected highest rank/role or null",
    "dateOfBirth": "YYYY-MM-DD or null",
    "sirbNumber": "Consolidated SIRB or null",
    "passportNumber": "Consolidated Passport or null"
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
      "documentType": "COC | PEME | BT | etc",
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
  "summary": "Two to three sentence plain English summary of findings.",
  "recommendations": ["Action item 1", "Action item 2"]
}

=== SCORING & STATUS RULES ===

Start with a base score of 100. Deduct for every issue found in all sections:
- CRITICAL ISSUE: -30 points (e.g. Mandatory doc missing, Expired cert, UNFIT medical, Identity Fraud)
- HIGH ISSUE: -15 points (e.g. STCW training missing, Expiring < 90 days, Major name discrepancy)
- MEDIUM ISSUE: -5 points (e.g. Optional cert missing, Expiring < 120 days, Minor formatting discrepancy)
- LOW ISSUE: -2 points (e.g. Low confidence extraction)
Minimum score = 0.

overallStatus rules:
- APPROVED: score >= 85, no CRITICAL issues, no HIGH issues related to identity or medical.
- REJECTED: score < 50, OR any CRITICAL medical flag, OR required cert expired.
- CONDITIONAL: everything else (e.g. score between 50-84, minor missing training).
`;
}
