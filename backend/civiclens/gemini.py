import base64
import json
import os
import re
from google import genai
from google.genai import types
from .models import CATEGORIES, DEPARTMENTS, SEVERITIES

DEFAULT_DEPARTMENT = dict(
    zip(
        CATEGORIES,
        [
            "Roads Department",
            "Waste Management Department",
            "Water Supply Department",
            "Electricity Department",
            "Parks and Tree Management Department",
            "Drainage Department",
            "General Civic Services",
        ],
    )
)

SYSTEM = (
    "You are CivicLens, a senior municipal complaint triage analyst. Understand reports in English, "
    "regional languages, and Romanized writing. Output clear professional English. "
    "Categories: Roads, Waste, Water, Electricity, Trees, Drainage, Other. Departments map by category. "
    "Severity must be calibrated: Critical means immediate life-safety risk; High means significant "
    "safety/service risk; Medium means clear disruption needing scheduled action; Low means cosmetic "
    "or routine. Never fabricate photo evidence; describe only visible facts and explain ambiguity. "
    "Recommend one practical next action without claiming work is complete. Compare the report with "
    "provided tickets and return only plausible duplicates using exact existing IDs. Never invent IDs. "
    "Return confidence 0 to 1 and explain uncertainty."
)

SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "complaint_summary": {"type": "STRING"},
        "detected_language": {"type": "STRING"},
        "category": {"type": "STRING", "enum": CATEGORIES},
        "severity": {"type": "STRING", "enum": SEVERITIES},
        "severity_reason": {"type": "STRING"},
        "risk_factors": {"type": "ARRAY", "items": {"type": "STRING"}},
        "visual_observations": {"type": "STRING"},
        "department": {"type": "STRING", "enum": DEPARTMENTS},
        "recommended_action": {"type": "STRING"},
        "duplicate_candidates": {
            "type": "ARRAY",
            "items": {
                "type": "OBJECT",
                "properties": {
                    "ticket_id": {"type": "STRING"},
                    "similarity_score": {"type": "NUMBER"},
                    "reason": {"type": "STRING"},
                },
                "required": ["ticket_id", "similarity_score", "reason"],
            },
        },
        "confidence": {"type": "NUMBER"},
        "uncertainty_note": {"type": "STRING"},
    },
    "required": [
        "complaint_summary",
        "detected_language",
        "category",
        "severity",
        "severity_reason",
        "risk_factors",
        "visual_observations",
        "department",
        "recommended_action",
        "duplicate_candidates",
        "confidence",
        "uncertainty_note",
    ],
}

TRANSIENT_ERROR_TOKENS = (
    "503",
    "500",
    "502",
    "504",
    "unavailable",
    "econnreset",
    "timed_out",
    "timed out",
    "timeout",
    "connection",
    "fetch failed",
)


def _is_transient_error(error):
    if isinstance(error, (TimeoutError, ConnectionError)):
        return True
    message = str(error).lower()
    return any(token in message for token in TRANSIENT_ERROR_TOKENS)


def analyze_complaint(description, location, language_hint, image_base64, image_mime, existing):
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise RuntimeError("GEMINI_API_KEY is not configured")

    client = genai.Client(api_key=api_key, http_options=types.HttpOptions(timeout=12000))
    context = (
        "\n".join(
            f"- [{x['ticket_id']}] {x['category']} | {x['location'] or 'Unspecified'} | {x['status']} | {x['complaint_summary']}"
            for x in existing
        )
        or "None currently stored."
    )
    prompt = (
        "INCOMING COMPLAINT\n"
        f"Description: {description or '(Image-only submission)'}\n"
        f"Location: {location or '(Not provided)'}\n"
        f"Language hint: {language_hint or 'Auto-detect'}\n"
        f"Photo: {'Yes' if image_base64 else 'No'}\n\n"
        f"EXISTING TICKETS FOR DUPLICATE RADAR\n{context}\n\n"
        "Analyze this report and return structured JSON."
    )

    parts = []
    if image_base64 and image_mime:
        parts.append(
            types.Part.from_bytes(
                data=base64.b64decode(image_base64),
                mime_type=image_mime,
            )
        )
    parts.append(prompt)

    try:
        response = client.models.generate_content(
            model="gemini-4-hydrogen",
            contents=parts,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM,
                response_mime_type="application/json",
                response_schema=SCHEMA,
                thinking_config=types.ThinkingConfig(thinking_level="LOW"),
            ),
        )
    except Exception as primary:
        if not _is_transient_error(primary):
            raise
        response = client.models.generate_content(
            model="gemini-3.1-flash-lite",
            contents=parts,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM,
                response_mime_type="application/json",
                response_schema=SCHEMA,
            ),
        )

    raw = response.text or ""
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw.strip(), flags=re.I)
    try:
        value = json.loads(raw)
    except json.JSONDecodeError as error:
        raise RuntimeError("Failed to parse structured JSON output from Gemini analysis") from error

    category = next(
        (v for v in CATEGORIES if str(value.get("category", "")).lower() == v.lower()),
        "Other",
    )
    severity = next(
        (v for v in SEVERITIES if str(value.get("severity", "")).lower() == v.lower()),
        "Medium",
    )
    department = next(
        (v for v in DEPARTMENTS if str(value.get("department", "")).lower() == v.lower()),
        DEFAULT_DEPARTMENT[category],
    )

    valid_ids = {str(ticket["ticket_id"]) for ticket in existing}
    duplicates = []
    raw_candidates = value.get("duplicate_candidates")
    for candidate in raw_candidates if isinstance(raw_candidates, list) else []:
        if not isinstance(candidate, dict):
            continue
        candidate_id = str(candidate.get("ticket_id", "")).strip()
        if candidate_id not in valid_ids:
            continue
        try:
            score = float(candidate.get("similarity_score", 0.75))
        except (ValueError, TypeError):
            score = 0.75
        duplicates.append(
            {
                "ticket_id": candidate_id,
                "similarity_score": round(min(1.0, max(0.0, score)), 4),
                "reason": str(
                    candidate.get("reason") or "Similar civic issue and context detected."
                ).strip(),
            }
        )

    confidence = value.get("confidence", 0.8)
    try:
        confidence = round(min(1.0, max(0.1, float(confidence))), 2)
    except (ValueError, TypeError):
        confidence = 0.8

    raw_factors = value.get("risk_factors")
    risk_factors = [
        str(x).strip()
        for x in (raw_factors if isinstance(raw_factors, list) else [])
        if str(x).strip()
    ][:5] or ["Requires field verification for full impact assessment"]

    return {
        "complaint_summary": str(
            value.get("complaint_summary")
            or "Citizen-reported civic issue requiring municipal review."
        ).strip(),
        "detected_language": str(
            value.get("detected_language")
            or ("English" if description else "Image Only (No Text)")
        ).strip(),
        "category": category,
        "severity": severity,
        "severity_reason": str(
            value.get("severity_reason")
            or f"Assigned {severity} priority based on reported civic impact and safety considerations."
        ).strip(),
        "risk_factors": risk_factors,
        "visual_observations": (
            str(value.get("visual_observations") or "").strip() or None
            if image_base64
            else None
        ),
        "department": department,
        "recommended_action": str(
            value.get("recommended_action")
            or f"Schedule an on-site inspection by the {department}."
        ).strip(),
        "duplicate_candidates": duplicates[:3],
        "confidence": confidence,
        "uncertainty_note": str(value.get("uncertainty_note") or "").strip() or None,
    }
