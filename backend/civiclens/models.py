from django.db import models

CATEGORIES = ["Roads", "Waste", "Water", "Electricity", "Trees", "Drainage", "Other"]
SEVERITIES = ["Critical", "High", "Medium", "Low"]
DEPARTMENTS = [
    "Roads Department",
    "Waste Management Department",
    "Water Supply Department",
    "Electricity Department",
    "Parks and Tree Management Department",
    "Drainage Department",
    "General Civic Services",
]
STATUSES = ["Submitted", "Under Review", "Assigned", "In Progress", "Resolved"]


class Complaint(models.Model):
    ticket_id = models.CharField(max_length=32, unique=True)
    original_description = models.TextField()
    location = models.CharField(max_length=300, blank=True, default="")
    image_url = models.CharField(max_length=300, null=True, blank=True)
    complaint_summary = models.TextField()
    detected_language = models.CharField(max_length=100)
    category = models.CharField(max_length=32, db_index=True)
    severity = models.CharField(max_length=16, db_index=True)
    severity_reason = models.TextField()
    risk_factors = models.JSONField(default=list)
    visual_observations = models.TextField(null=True, blank=True)
    department = models.CharField(max_length=100, db_index=True)
    recommended_action = models.TextField()
    duplicate_candidates = models.JSONField(default=list)
    confidence = models.FloatField(default=0.85)
    uncertainty_note = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=32, default="Submitted", db_index=True)
    created_at = models.DateTimeField()
    updated_at = models.DateTimeField()

    class Meta:
        ordering = ["-created_at"]


class TicketHistory(models.Model):
    ticket = models.ForeignKey(
        Complaint,
        to_field="ticket_id",
        db_column="ticket_id",
        related_name="history",
        on_delete=models.CASCADE,
    )
    action_type = models.CharField(max_length=32)
    from_value = models.TextField(null=True, blank=True)
    to_value = models.TextField(null=True, blank=True)
    note = models.TextField(null=True, blank=True)
    actor = models.CharField(max_length=100, default="Municipal Officer")
    created_at = models.DateTimeField()

    class Meta:
        ordering = ["-created_at", "-id"]


class UploadedMedia(models.Model):
    """Database-backed storage for verified complaint images so uploads survive ephemeral container restarts."""

    filename = models.CharField(max_length=128, unique=True)
    content_type = models.CharField(max_length=64)
    data = models.BinaryField()
    size_bytes = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
