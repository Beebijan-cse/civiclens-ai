import base64
import binascii
import re
import uuid
from django.conf import settings
from django.db import IntegrityError, connection, transaction
from django.db.models import Case, IntegerField, Q, Value, When
from django.http import FileResponse, Http404, HttpResponse
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from .gemini import analyze_complaint
from .models import (
    CATEGORIES,
    DEPARTMENTS,
    SEVERITIES,
    STATUSES,
    Complaint,
    TicketHistory,
    UploadedMedia,
)

TICKET_RE = re.compile(r"^CL-\d{4}-\d{4,}$", re.I)
IMAGE_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
EXT_TO_MIME = {"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024


def _collect_related_map(complaints_list):
    """Fetch all referenced duplicate candidate complaints in a single query to avoid N+1 reads."""
    candidate_ids = {
        str(candidate.get("ticket_id"))
        for item in complaints_list
        for candidate in (item.duplicate_candidates or [])
        if isinstance(candidate, dict) and candidate.get("ticket_id")
    }
    if not candidate_ids:
        return {}
    return {
        c.ticket_id: c
        for c in Complaint.objects.filter(ticket_id__in=candidate_ids).only(
            "ticket_id", "complaint_summary", "location", "status"
        )
    }


def serialize(item, history=False, related_map=None):
    candidates = [dict(c) for c in (item.duplicate_candidates or []) if isinstance(c, dict)]
    if candidates:
        if related_map is None:
            related_map = _collect_related_map([item])
        for candidate in candidates:
            related = related_map.get(candidate.get("ticket_id"))
            if related:
                candidate.update(
                    summary=related.complaint_summary,
                    location=related.location,
                    status=related.status,
                )

    result = {
        "id": item.id,
        "ticket_id": item.ticket_id,
        "original_description": item.original_description,
        "location": item.location,
        "image_url": item.image_url,
        "complaint_summary": item.complaint_summary,
        "detected_language": item.detected_language,
        "category": item.category,
        "severity": item.severity,
        "severity_reason": item.severity_reason,
        "risk_factors": item.risk_factors or [],
        "visual_observations": item.visual_observations,
        "department": item.department,
        "recommended_action": item.recommended_action,
        "duplicate_candidates": candidates,
        "confidence": item.confidence,
        "uncertainty_note": item.uncertainty_note,
        "status": item.status,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }
    if history:
        result["history"] = [
            {
                "id": h.id,
                "ticket_id": h.ticket_id,
                "action_type": h.action_type,
                "from_value": h.from_value,
                "to_value": h.to_value,
                "note": h.note,
                "actor": h.actor,
                "created_at": h.created_at.isoformat(),
            }
            for h in item.history.all()
        ]
    return result


def validate_and_decode_image(encoded, mime):
    mime = (mime or "").strip().lower()
    if mime not in IMAGE_TYPES:
        raise ValueError(
            "Unsupported image format. Please upload a JPEG, PNG, or WebP photograph."
        )
    if "," in encoded:
        encoded = encoded.split(",", 1)[1].strip()
    try:
        raw = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("Invalid image encoding.")
    if not raw:
        raise ValueError("Uploaded image file is empty.")
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValueError("Uploaded image exceeds the 5 MB size limit.")
    valid = (
        (mime == "image/jpeg" and raw.startswith(b"\xff\xd8\xff"))
        or (mime == "image/png" and raw.startswith(b"\x89PNG\r\n\x1a\n"))
        or (mime == "image/webp" and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP")
    )
    if not valid:
        raise ValueError(
            "Uploaded file bytes do not match a valid JPEG, PNG, or WebP image."
        )
    if len(raw) < 12:
        raise ValueError("Uploaded image is too small to be a valid photograph.")
    name = f"{uuid.uuid4()}.{IMAGE_TYPES[mime]}"
    return base64.b64encode(raw).decode("ascii"), mime, name, raw


def _write_image_file(name, raw):
    settings.MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
    target = (settings.MEDIA_ROOT / name).resolve()
    if settings.MEDIA_ROOT.resolve() not in target.parents:
        raise ValueError("Invalid upload destination path.")
    target.write_bytes(raw)
    return target


def _next_ticket_sequence(year):
    prefix = f"CL-{year}-"
    existing_ids = Complaint.objects.filter(ticket_id__startswith=prefix).values_list(
        "ticket_id", flat=True
    )
    max_seq = 0
    for tid in existing_ids:
        try:
            seq = int(tid.rsplit("-", 1)[1])
            if seq > max_seq:
                max_seq = seq
        except (IndexError, ValueError):
            continue
    return max_seq + 1


@api_view(["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"])
def api_not_found(_request, *_args, **_kwargs):
    return Response({"error": "API endpoint not found."}, status=404)


@api_view(["GET"])
def health(_request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        return Response(
            {
                "ok": False,
                "service": "civiclens-api",
                "database": "unavailable",
                "timestamp": timezone.now().isoformat(),
            },
            status=503,
        )
    return Response(
        {
            "ok": True,
            "service": "civiclens-api",
            "database": "connected",
            "timestamp": timezone.now().isoformat(),
        }
    )


@api_view(["GET"])
def upload(_request, filename):
    if not re.fullmatch(r"[a-f0-9-]+\.(jpg|png|webp)", filename, re.I):
        return Response({"error": "Invalid filename."}, status=400)
    normalized = filename.lower()
    target = (settings.MEDIA_ROOT / normalized).resolve()
    ext = target.suffix[1:].lower()
    content_type = EXT_TO_MIME[ext]

    if settings.MEDIA_ROOT.resolve() in target.parents and target.is_file():
        response = FileResponse(target.open("rb"), content_type=content_type)
    else:
        media = UploadedMedia.objects.filter(filename=normalized).first()
        if not media:
            raise Http404
        response = HttpResponse(bytes(media.data), content_type=media.content_type)

    response["Cache-Control"] = "public, max-age=31536000, immutable"
    response["Content-Security-Policy"] = "default-src 'none'"
    response["X-Content-Type-Options"] = "nosniff"
    return response


@api_view(["GET", "POST"])
def complaints(request):
    if request.method == "GET":
        rows = Complaint.objects.all()
        allowed = {
            "severity": SEVERITIES,
            "category": CATEGORIES,
            "department": DEPARTMENTS,
            "status": STATUSES,
        }
        for key, options in allowed.items():
            value = request.query_params.get(key)
            if value and value != "All" and value in options:
                rows = rows.filter(**{key: value})
        term = request.query_params.get("search", "").strip()[:200]
        if term:
            rows = rows.filter(
                Q(ticket_id__icontains=term)
                | Q(complaint_summary__icontains=term)
                | Q(original_description__icontains=term)
                | Q(location__icontains=term)
                | Q(department__icontains=term)
                | Q(category__icontains=term)
                | Q(detected_language__icontains=term)
            )
        priority = Case(
            *[When(severity=value, then=Value(index)) for index, value in enumerate(SEVERITIES)],
            default=Value(99),
            output_field=IntegerField(),
        )
        items = list(rows.order_by(priority, "-created_at"))
        related_map = _collect_related_map(items)
        return Response(
            {"complaints": [serialize(row, related_map=related_map) for row in items]}
        )

    data = request.data
    description = data.get("description", "") if isinstance(data.get("description", ""), str) else ""
    description = description.strip()
    location = data.get("location", "") if isinstance(data.get("location", ""), str) else ""
    location = location.strip()[:300]
    encoded = data.get("imageBase64") if isinstance(data.get("imageBase64"), str) else None

    if not description and not encoded:
        return Response(
            {"error": "Please provide a complaint description, a photograph of the issue, or both."},
            status=400,
        )
    if len(description) > 4000:
        return Response(
            {"error": "Complaint description must be 4,000 characters or fewer."},
            status=400,
        )

    decoded_image = None
    if encoded:
        if not data.get("imageMimeType"):
            return Response(
                {"error": "Image MIME type is required when uploading a photo."},
                status=400,
            )
        try:
            decoded_image = validate_and_decode_image(encoded, data.get("imageMimeType"))
        except ValueError as error:
            return Response({"error": str(error)}, status=400)

    existing = list(
        Complaint.objects.order_by("-created_at").values(
            "ticket_id",
            "complaint_summary",
            "original_description",
            "category",
            "location",
            "status",
            "created_at",
        )[:30]
    )
    for row in existing:
        row["created_at"] = row["created_at"].isoformat()

    saved_file_path = None
    try:
        language_hint = (
            data.get("languageHint") if isinstance(data.get("languageHint"), str) else ""
        )
        analysis = analyze_complaint(
            description,
            location,
            language_hint[:60],
            decoded_image[0] if decoded_image else None,
            decoded_image[1] if decoded_image else None,
            existing,
        )
        now = timezone.now()
        image_url = f"/api/uploads/{decoded_image[2]}" if decoded_image else None
        if decoded_image:
            saved_file_path = _write_image_file(decoded_image[2], decoded_image[3])

        item = None
        for attempt in range(5):
            try:
                with transaction.atomic():
                    seq = _next_ticket_sequence(now.year) + attempt
                    ticket_id = f"CL-{now.year}-{seq:04d}"
                    if decoded_image:
                        UploadedMedia.objects.create(
                            filename=decoded_image[2],
                            content_type=decoded_image[1],
                            data=decoded_image[3],
                            size_bytes=len(decoded_image[3]),
                        )
                    item = Complaint.objects.create(
                        ticket_id=ticket_id,
                        original_description=description
                        or "(Image-only citizen submission — see attached photograph)",
                        location=location,
                        image_url=image_url,
                        status="Submitted",
                        created_at=now,
                        updated_at=now,
                        **analysis,
                    )
                    duplicates = analysis["duplicate_candidates"]
                    suffix = (
                        f" Duplicate Radar flagged {len(duplicates)} related ticket(s)."
                        if duplicates
                        else ""
                    )
                    TicketHistory.objects.create(
                        ticket=item,
                        action_type="CREATED",
                        to_value="Submitted",
                        note=(
                            f"Classified as {analysis['category']} ({analysis['severity']}) "
                            f"and routed to {analysis['department']}.{suffix}"
                        ),
                        actor="CivicLens Intelligence Engine",
                        created_at=now,
                    )
                break
            except IntegrityError:
                if attempt == 4:
                    raise

        return Response({"complaint": serialize(item, True)}, status=201)
    except Exception as error:
        if saved_file_path and saved_file_path.exists():
            saved_file_path.unlink()
        message = str(error)
        if any(code in message for code in ("API_KEY_INVALID", "PERMISSION_DENIED", "GEMINI_API_KEY")):
            return Response(
                {
                    "error": "Gemini AI analysis is unavailable because the server API key is missing or invalid. Check the server environment."
                },
                status=503,
            )
        if "RESOURCE_EXHAUSTED" in message or "429" in message:
            return Response(
                {
                    "error": "AI analysis quota was temporarily exceeded. Please wait a moment and try again."
                },
                status=429,
            )
        if any(code in message.upper() for code in ("503", "UNAVAILABLE", "TIMED_OUT", "TIMEOUT")):
            return Response(
                {
                    "error": "The Gemini AI service is experiencing temporary high demand. Please retry your submission in a few seconds."
                },
                status=503,
            )
        return Response(
            {"error": "AI analysis could not be completed. Please try again shortly."},
            status=502,
        )


@api_view(["GET", "PATCH"])
def complaint_detail(request, ticket_id):
    clean = ticket_id.strip().upper()
    if not TICKET_RE.fullmatch(clean):
        return Response({"error": "Invalid ticket ID format."}, status=400)
    try:
        item = Complaint.objects.get(ticket_id=clean)
    except Complaint.DoesNotExist:
        return Response({"error": f"Ticket {clean} was not found."}, status=404)
    if request.method == "GET":
        return Response({"complaint": serialize(item, True)})

    data = request.data
    status = data.get("status") if isinstance(data.get("status"), str) else None
    dept = data.get("department") if isinstance(data.get("department"), str) else None
    note = data.get("note", "") if isinstance(data.get("note", ""), str) else ""
    note = note.strip()[:500] or None
    actor = data.get("actor", "") if isinstance(data.get("actor", ""), str) else ""
    actor = actor.strip()[:100] or "Municipal Officer"

    if status and status not in STATUSES:
        return Response({"error": f"Invalid ticket status: {status}"}, status=400)
    if dept and dept not in DEPARTMENTS:
        return Response({"error": f"Invalid municipal department: {dept}"}, status=400)
    if not status and not dept and not note:
        return Response(
            {"error": "Provide a status update, department reassignment, or officer note."},
            status=400,
        )

    now = timezone.now()
    with transaction.atomic():
        prev_status, prev_dept = item.status, item.department
        item.status = status or item.status
        item.department = dept or item.department
        item.updated_at = now
        item.save(update_fields=["status", "department", "updated_at"])
        if status and status != prev_status:
            TicketHistory.objects.create(
                ticket=item,
                action_type="STATUS_CHANGE",
                from_value=prev_status,
                to_value=status,
                note=note,
                actor=actor,
                created_at=now,
            )
        if dept and dept != prev_dept:
            TicketHistory.objects.create(
                ticket=item,
                action_type="DEPARTMENT_REASSIGNED",
                from_value=prev_dept,
                to_value=dept,
                note=note,
                actor=actor,
                created_at=now,
            )
        if note and (not status or status == prev_status) and (not dept or dept == prev_dept):
            TicketHistory.objects.create(
                ticket=item,
                action_type="NOTE",
                note=note,
                actor=actor,
                created_at=now,
            )
    return Response({"complaint": serialize(item, True)})


@api_view(["GET"])
def stats(_request):
    light_rows = list(
        Complaint.objects.values(
            "severity",
            "category",
            "department",
            "status",
            "duplicate_candidates",
            "detected_language",
            "image_url",
        )
    )
    by_severity = {v: sum(r["severity"] == v for r in light_rows) for v in SEVERITIES}
    by_category = [
        {"name": v, "count": sum(r["category"] == v for r in light_rows)} for v in CATEGORIES
    ]
    by_category.sort(key=lambda x: -x["count"])
    by_department = [
        {
            "name": v,
            "count": sum(r["department"] == v for r in light_rows),
            "criticalHigh": sum(
                r["department"] == v and r["severity"] in ("Critical", "High")
                for r in light_rows
            ),
        }
        for v in DEPARTMENTS
    ]
    by_department.sort(key=lambda x: -x["count"])
    by_status = {v: sum(r["status"] == v for r in light_rows) for v in STATUSES}

    recent = list(Complaint.objects.order_by("-created_at")[:5])
    related_map = _collect_related_map(recent)

    return Response(
        {
            "total": len(light_rows),
            "bySeverity": by_severity,
            "byCategory": by_category,
            "byDepartment": by_department,
            "byStatus": by_status,
            "duplicateFlaggedCount": sum(bool(r["duplicate_candidates"]) for r in light_rows),
            "multilingualCount": sum(
                bool(r["detected_language"])
                and not r["detected_language"].lower().startswith("english")
                and "image only" not in r["detected_language"].lower()
                for r in light_rows
            ),
            "withPhotoCount": sum(bool(r["image_url"]) for r in light_rows),
            "recentComplaints": [serialize(r, related_map=related_map) for r in recent],
        }
    )
