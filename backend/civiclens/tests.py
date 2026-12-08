from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from unittest.mock import patch
from .models import Complaint

def make_ticket(ticket_id, severity="Medium", created_at=None):
    now = created_at or timezone.now()
    return Complaint.objects.create(ticket_id=ticket_id, original_description="Street pothole", location="Maple Avenue",
        complaint_summary="Pothole on the street", detected_language="English", category="Roads", severity=severity,
        severity_reason="Road hazard", risk_factors=["Traffic risk"], department="Roads Department",
        recommended_action="Inspect and repair", duplicate_candidates=[], confidence=.9, status="Submitted",
        created_at=now, updated_at=now)

class ComplaintApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.older = make_ticket("CL-2026-0001", "High", timezone.now() - timedelta(hours=1))
        self.newer = make_ticket("CL-2026-0002", "High")
        make_ticket("CL-2026-0003", "Critical")
    def test_health_and_stats_keep_frontend_contract(self):
        self.assertEqual(self.client.get("/api/health").status_code, 200)
        stats = self.client.get("/api/stats").json()
        self.assertEqual(stats["total"], 3)
        self.assertEqual(stats["bySeverity"]["Critical"], 1)
        self.assertIn("recentComplaints", stats)
    def test_priority_sort_and_search(self):
        rows = self.client.get("/api/complaints").json()["complaints"]
        self.assertEqual([x["ticket_id"] for x in rows], ["CL-2026-0003", "CL-2026-0002", "CL-2026-0001"])
        filtered = self.client.get("/api/complaints?search=Maple&severity=High").json()["complaints"]
        self.assertEqual(len(filtered), 2)
    def test_detail_and_patch_write_audit_entries(self):
        response = self.client.patch("/api/complaints/CL-2026-0001", {"status": "In Progress", "department": "Drainage Department", "actor": "Officer A", "note": "Crew dispatched"}, format="json")
        self.assertEqual(response.status_code, 200)
        result = response.json()["complaint"]
        self.assertEqual(result["status"], "In Progress")
        self.assertEqual(result["department"], "Drainage Department")
        self.assertEqual({h["action_type"] for h in result["history"]}, {"STATUS_CHANGE", "DEPARTMENT_REASSIGNED"})
        self.assertEqual(self.client.get("/api/complaints/CL-2026-0001").status_code, 200)
    def test_invalid_updates_and_ticket_ids_are_rejected(self):
        self.assertEqual(self.client.get("/api/complaints/not-a-ticket").status_code, 400)
        response = self.client.patch("/api/complaints/CL-2026-0001", {"status": "Unknown"}, format="json")
        self.assertEqual(response.status_code, 400)
    def test_empty_submission_is_rejected_before_ai_call(self):
        response = self.client.post("/api/complaints", {"description": "", "location": ""}, format="json")
        self.assertEqual(response.status_code, 400)
    def test_image_upload_rejects_bytes_that_do_not_match_the_mime_type(self):
        response = self.client.post("/api/complaints", {"description": "A damaged road", "imageBase64": "YWJj", "imageMimeType": "image/jpeg"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("bytes do not match", response.json()["error"])
    @patch("backend.civiclens.views.analyze_complaint")
    def test_submission_persists_analysis_and_initial_audit(self, analyze):
        analyze.return_value = {"complaint_summary": "A damaged road needs inspection.", "detected_language": "English",
            "category": "Roads", "severity": "Medium", "severity_reason": "Scheduled road repair is needed.",
            "risk_factors": ["Traffic disruption"], "visual_observations": None, "department": "Roads Department",
            "recommended_action": "Inspect and repair the road.", "duplicate_candidates": [], "confidence": .9,
            "uncertainty_note": None}
        response = self.client.post("/api/complaints", {"description": "There is a pothole", "location": "Maple Avenue"}, format="json")
        self.assertEqual(response.status_code, 201)
        ticket_id = response.json()["complaint"]["ticket_id"]
        stored = Complaint.objects.get(ticket_id=ticket_id)
        self.assertEqual(stored.original_description, "There is a pothole")
        self.assertEqual(stored.history.count(), 1)
        self.assertEqual(stored.history.first().action_type, "CREATED")
        analyze.assert_called_once()
