import base64
from datetime import timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.conf import settings
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .gemini import analyze_complaint
from .models import Complaint, UploadedMedia

VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
    b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)
VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
VALID_WEBP_BYTES = b"RIFF\x18\x00\x00\x00WEBP\x56\x50\x38\x20\x0c\x00\x00\x00"


def make_ticket(ticket_id, severity="Medium", created_at=None, **extra):
    now = created_at or timezone.now()
    defaults = {
        "ticket_id": ticket_id,
        "original_description": "Street pothole",
        "location": "Maple Avenue",
        "complaint_summary": "Pothole on the street",
        "detected_language": "English",
        "category": "Roads",
        "severity": severity,
        "severity_reason": "Road hazard",
        "risk_factors": ["Traffic risk"],
        "department": "Roads Department",
        "recommended_action": "Inspect and repair",
        "duplicate_candidates": [],
        "confidence": 0.9,
        "status": "Submitted",
        "created_at": now,
        "updated_at": now,
    }
    defaults.update(extra)
    return Complaint.objects.create(**defaults)


class ComplaintApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.older = make_ticket(
            "CL-2026-0001", "High", timezone.now() - timedelta(hours=1)
        )
        self.newer = make_ticket("CL-2026-0002", "High")
        make_ticket("CL-2026-0003", "Critical")

    def test_health_and_stats_keep_frontend_contract(self):
        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["database"], "connected")

        stats = self.client.get("/api/stats").json()
        self.assertEqual(stats["total"], 3)
        self.assertEqual(stats["bySeverity"]["Critical"], 1)
        self.assertIn("recentComplaints", stats)
        self.assertIn("byCategory", stats)
        self.assertIn("byDepartment", stats)
        self.assertIn("byStatus", stats)

    def test_priority_sort_and_search_and_filters(self):
        rows = self.client.get("/api/complaints").json()["complaints"]
        self.assertEqual(
            [x["ticket_id"] for x in rows],
            ["CL-2026-0003", "CL-2026-0002", "CL-2026-0001"],
        )
        filtered = self.client.get(
            "/api/complaints?search=Maple&severity=High"
        ).json()["complaints"]
        self.assertEqual(len(filtered), 2)

        # Search with special SQL/regex characters safely returns empty list, never 500
        special = self.client.get("/api/complaints?search=%25_[]'\"--").json()["complaints"]
        self.assertEqual(special, [])

    def test_detail_and_patch_write_audit_entries(self):
        response = self.client.patch(
            "/api/complaints/CL-2026-0001",
            {
                "status": "In Progress",
                "department": "Drainage Department",
                "actor": "Officer A",
                "note": "Crew dispatched",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        result = response.json()["complaint"]
        self.assertEqual(result["status"], "In Progress")
        self.assertEqual(result["department"], "Drainage Department")
        self.assertEqual(
            {h["action_type"] for h in result["history"]},
            {"STATUS_CHANGE", "DEPARTMENT_REASSIGNED"},
        )
        self.assertEqual(self.client.get("/api/complaints/CL-2026-0001").status_code, 200)

    def test_note_only_patch_writes_note_history(self):
        response = self.client.patch(
            "/api/complaints/CL-2026-0001",
            {"note": "Field team requested cones", "actor": "Dispatch Desk"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        history = response.json()["complaint"]["history"]
        self.assertEqual(history[0]["action_type"], "NOTE")
        self.assertEqual(history[0]["note"], "Field team requested cones")

    def test_invalid_updates_and_ticket_ids_are_rejected(self):
        self.assertEqual(self.client.get("/api/complaints/not-a-ticket").status_code, 400)
        self.assertEqual(self.client.get("/api/complaints/CL-2026-9999").status_code, 404)
        self.assertEqual(
            self.client.patch(
                "/api/complaints/CL-2026-0001", {"status": "Unknown"}, format="json"
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.patch(
                "/api/complaints/CL-2026-0001",
                {"department": "Space Department"},
                format="json",
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.patch("/api/complaints/CL-2026-0001", {}, format="json").status_code,
            400,
        )

    def test_input_boundary_and_malformed_submission_validation(self):
        # Empty / whitespace-only
        self.assertEqual(
            self.client.post(
                "/api/complaints", {"description": "   ", "location": ""}, format="json"
            ).status_code,
            400,
        )
        # Wrong JSON field types (int instead of string) without image
        self.assertEqual(
            self.client.post(
                "/api/complaints", {"description": 12345}, format="json"
            ).status_code,
            400,
        )
        # Exceeds 4000 characters
        self.assertEqual(
            self.client.post(
                "/api/complaints", {"description": "a" * 4001}, format="json"
            ).status_code,
            400,
        )
        # Image without MIME type
        self.assertEqual(
            self.client.post(
                "/api/complaints",
                {"description": "Photo", "imageBase64": "YWJj"},
                format="json",
            ).status_code,
            400,
        )
        # Unsupported MIME type
        self.assertEqual(
            self.client.post(
                "/api/complaints",
                {"description": "Photo", "imageBase64": "YWJj", "imageMimeType": "image/svg+xml"},
                format="json",
            ).status_code,
            400,
        )
        # Corrupted base64
        self.assertEqual(
            self.client.post(
                "/api/complaints",
                {"description": "Photo", "imageBase64": "!!!not-base64!!!", "imageMimeType": "image/png"},
                format="json",
            ).status_code,
            400,
        )
        # Oversized > 5MB image
        oversized = base64.b64encode(b"\x89PNG\r\n\x1a\n" + (b"\x00" * (5 * 1024 * 1024))).decode("ascii")
        res_big = self.client.post(
            "/api/complaints",
            {"description": "Too big", "imageBase64": oversized, "imageMimeType": "image/png"},
            format="json",
        )
        self.assertEqual(res_big.status_code, 400)
        self.assertIn("5 MB", res_big.json()["error"])

    def test_image_upload_rejects_bytes_that_do_not_match_the_mime_type(self):
        response = self.client.post(
            "/api/complaints",
            {
                "description": "A damaged road",
                "imageBase64": "YWJj",
                "imageMimeType": "image/jpeg",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("bytes do not match", response.json()["error"])

    def test_upload_endpoint_blocks_path_traversal_and_invalid_filenames(self):
        self.assertEqual(self.client.get("/api/uploads/..%2F..%2Fsettings.py").status_code, 400)
        self.assertEqual(self.client.get("/api/uploads/not-a-uuid.txt").status_code, 400)
        self.assertEqual(
            self.client.get("/api/uploads/11111111-1111-1111-1111-111111111111.jpg").status_code,
            404,
        )
        unknown = self.client.get("/api/does-not-exist")
        self.assertEqual(unknown.status_code, 404)
        self.assertIn("error", unknown.json())

    @patch("backend.civiclens.views.analyze_complaint")
    def test_submission_supports_unicode_max_length_and_image_only_formats(self, analyze):
        analyze.return_value = {
            "complaint_summary": "Multilingual issue reported near school.",
            "detected_language": "Hindi (Devanagari)",
            "category": "Electricity",
            "severity": "Critical",
            "severity_reason": "Exposed live wire near school.",
            "risk_factors": ["Electrocution risk"],
            "visual_observations": "Visible damaged pole.",
            "department": "Electricity Department",
            "recommended_action": "Isolate feeder immediately.",
            "duplicate_candidates": [],
            "confidence": 0.94,
            "uncertainty_note": None,
        }
        unicode_desc = ("सड़क पर बिजली का खुला तार लटक रहा है। " * 80)[:4000].strip()
        res_unicode = self.client.post(
            "/api/complaints",
            {"description": unicode_desc, "location": "वार्ड 4, मुख्य बाज़ार"},
            format="json",
        )
        self.assertEqual(res_unicode.status_code, 201)
        self.assertEqual(res_unicode.json()["complaint"]["original_description"], unicode_desc)

        # Image-only JPEG and WebP submissions
        for mime, raw_bytes in [("image/jpeg", VALID_JPEG_BYTES), ("image/webp", VALID_WEBP_BYTES)]:
            encoded = base64.b64encode(raw_bytes).decode("ascii")
            res_img = self.client.post(
                "/api/complaints",
                {"description": "", "imageBase64": encoded, "imageMimeType": mime},
                format="json",
            )
            self.assertEqual(res_img.status_code, 201)
            self.assertIn("Image-only", res_img.json()["complaint"]["original_description"])

    @patch("backend.civiclens.views.analyze_complaint")
    def test_failed_ai_call_cleans_up_orphaned_uploads_and_db_records(self, analyze):
        analyze.side_effect = RuntimeError("503 UNAVAILABLE")
        before_count = Complaint.objects.count()
        before_media = UploadedMedia.objects.count()
        encoded = base64.b64encode(VALID_PNG_BYTES).decode("ascii")
        res = self.client.post(
            "/api/complaints",
            {"description": "Pipe leak", "imageBase64": encoded, "imageMimeType": "image/png"},
            format="json",
        )
        self.assertEqual(res.status_code, 503)
        self.assertEqual(Complaint.objects.count(), before_count)
        self.assertEqual(UploadedMedia.objects.count(), before_media)

    @patch("backend.civiclens.gemini.genai.Client")
    @patch.dict("os.environ", {"GEMINI_API_KEY": "test-fake-key-for-unit-test"})
    def test_gemini_failover_and_hallucinated_duplicate_guardrail(self, mock_client_cls):
        client = MagicMock()
        mock_client_cls.return_value = client

        fallback_json = (
            '```json\n'
            '{"complaint_summary": "Flooded crosswalk", "detected_language": "Hindi", '
            '"category": "InvalidCat", "severity": "Critical", "severity_reason": "Life safety", '
            '"risk_factors": ["Skidding"], "visual_observations": "Standing water", '
            '"department": "UnknownDept", "recommended_action": "Place cones", '
            '"duplicate_candidates": ['
            '{"ticket_id": "CL-2026-0002", "similarity_score": 0.93, "reason": "Same spot"}, '
            '{"ticket_id": "CL-9999-0000", "similarity_score": 0.99, "reason": "Invented"}'
            '], "confidence": 1.4, "uncertainty_note": ""}'
            '\n```'
        )
        client.models.generate_content.side_effect = [
            RuntimeError("503 UNAVAILABLE"),
            SimpleNamespace(text=fallback_json),
        ]

        result = analyze_complaint(
            "Paani bhara hai",
            "Market Street",
            "Hindi",
            None,
            None,
            [{"ticket_id": "CL-2026-0002", "category": "Roads", "location": "Maple", "status": "Submitted", "complaint_summary": "Pothole"}],
        )
        self.assertEqual(client.models.generate_content.call_count, 2)
        self.assertEqual(result["category"], "Other")
        self.assertEqual(result["department"], "General Civic Services")
        self.assertEqual(result["confidence"], 1.0)
        self.assertEqual(len(result["duplicate_candidates"]), 1)
        self.assertEqual(result["duplicate_candidates"][0]["ticket_id"], "CL-2026-0002")

    @patch("backend.civiclens.views.analyze_complaint")
    def test_submission_persists_analysis_and_initial_audit(self, analyze):
        analyze.return_value = {
            "complaint_summary": "A damaged road needs inspection.",
            "detected_language": "English",
            "category": "Roads",
            "severity": "Medium",
            "severity_reason": "Scheduled road repair is needed.",
            "risk_factors": ["Traffic disruption"],
            "visual_observations": None,
            "department": "Roads Department",
            "recommended_action": "Inspect and repair the road.",
            "duplicate_candidates": [
                {
                    "ticket_id": "CL-2026-0002",
                    "similarity_score": 0.91,
                    "reason": "Same street pothole",
                }
            ],
            "confidence": 0.9,
            "uncertainty_note": None,
        }
        response = self.client.post(
            "/api/complaints",
            {"description": "There is a pothole", "location": "Maple Avenue"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        payload = response.json()["complaint"]
        ticket_id = payload["ticket_id"]
        stored = Complaint.objects.get(ticket_id=ticket_id)
        self.assertEqual(stored.original_description, "There is a pothole")
        self.assertEqual(stored.history.count(), 1)
        self.assertEqual(stored.history.first().action_type, "CREATED")
        self.assertEqual(payload["duplicate_candidates"][0]["status"], "Submitted")
        analyze.assert_called_once()

    @patch("backend.civiclens.views.analyze_complaint")
    def test_ticket_sequence_increments_past_9999(self, analyze):
        make_ticket("CL-2026-9999", "Low")
        analyze.return_value = {
            "complaint_summary": "Broken streetlight.",
            "detected_language": "English",
            "category": "Electricity",
            "severity": "High",
            "severity_reason": "Dark walkway",
            "risk_factors": ["Pedestrian safety"],
            "visual_observations": None,
            "department": "Electricity Department",
            "recommended_action": "Inspect luminaire.",
            "duplicate_candidates": [],
            "confidence": 0.87,
            "uncertainty_note": None,
        }
        response = self.client.post(
            "/api/complaints",
            {"description": "Streetlight out near park"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["complaint"]["ticket_id"], "CL-2026-10000")

    @patch("backend.civiclens.views.analyze_complaint")
    def test_uploaded_image_survives_ephemeral_disk_loss_via_db_fallback(self, analyze):
        analyze.return_value = {
            "complaint_summary": "Flooded sidewalk near main.",
            "detected_language": "English",
            "category": "Water",
            "severity": "High",
            "severity_reason": "Active leak",
            "risk_factors": ["Slippery walkway"],
            "visual_observations": "Water pooling on pavement.",
            "department": "Water Supply Department",
            "recommended_action": "Isolate lateral valve.",
            "duplicate_candidates": [],
            "confidence": 0.92,
            "uncertainty_note": None,
        }
        encoded = base64.b64encode(VALID_PNG_BYTES).decode("ascii")
        response = self.client.post(
            "/api/complaints",
            {
                "description": "Pipe leak",
                "imageBase64": f"data:image/png;base64,{encoded}",
                "imageMimeType": "image/png",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        image_url = response.json()["complaint"]["image_url"]
        filename = image_url.rsplit("/", 1)[-1]
        self.assertTrue(UploadedMedia.objects.filter(filename=filename).exists())

        disk_file = Path(settings.MEDIA_ROOT) / filename
        if disk_file.exists():
            disk_file.unlink()

        fetched = self.client.get(image_url)
        self.assertEqual(fetched.status_code, 200)
        self.assertEqual(fetched["Content-Type"], "image/png")
        self.assertEqual(fetched["Content-Security-Policy"], "default-src 'none'")
        self.assertEqual(fetched["X-Content-Type-Options"], "nosniff")
        self.assertEqual(fetched.content, VALID_PNG_BYTES)

        fetched_upper = self.client.get(f"/api/uploads/{filename.upper()}")
        self.assertEqual(fetched_upper.status_code, 200)

    @override_settings(CORS_ALLOWED_ORIGINS=["https://civiclens.vercel.app"])
    def test_cors_headers_returned_for_allowed_origin(self):
        res = self.client.get(
            "/api/health", HTTP_ORIGIN="https://civiclens.vercel.app"
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(
            res.headers.get("Access-Control-Allow-Origin"),
            "https://civiclens.vercel.app",
        )

    def test_seed_demo_is_idempotent(self):
        Complaint.objects.all().delete()
        call_command("seed_demo")
        self.assertEqual(Complaint.objects.count(), 6)
        call_command("seed_demo")
        self.assertEqual(Complaint.objects.count(), 6)
