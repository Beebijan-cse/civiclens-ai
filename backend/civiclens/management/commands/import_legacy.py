import json
import sqlite3
from datetime import datetime
from pathlib import Path
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.dateparse import parse_datetime
from backend.civiclens.models import Complaint, TicketHistory

class Command(BaseCommand):
    help = "Copy existing data/civiclens.db records into the Django database without changing the legacy database."
    def handle(self, *args, **options):
        source = Path(__file__).resolve().parents[4] / "data" / "civiclens.db"
        if not source.exists():
            raise CommandError(f"Legacy database was not found: {source}")
        if Complaint.objects.exists():
            raise CommandError("The Django complaint table is not empty; import was stopped to avoid duplicate records.")
        connection = sqlite3.connect(f"file:{source.as_posix()}?mode=ro", uri=True)
        connection.row_factory = sqlite3.Row
        try:
            old_complaints = connection.execute("SELECT * FROM complaints ORDER BY id").fetchall()
            with transaction.atomic():
                for row in old_complaints:
                    def date_value(value):
                        result = parse_datetime(value) if value else None
                        return result or datetime.fromisoformat(value.replace("Z", "+00:00"))
                    ticket = Complaint.objects.create(ticket_id=row["ticket_id"], original_description=row["original_description"],
                        location=row["location"] or "", image_url=row["image_url"], complaint_summary=row["complaint_summary"],
                        detected_language=row["detected_language"], category=row["category"], severity=row["severity"],
                        severity_reason=row["severity_reason"], risk_factors=json.loads(row["risk_factors_json"] or "[]"),
                        visual_observations=row["visual_observations"], department=row["department"],
                        recommended_action=row["recommended_action"], duplicate_candidates=json.loads(row["duplicate_candidates_json"] or "[]"),
                        confidence=row["confidence"], uncertainty_note=row["uncertainty_note"], status=row["status"],
                        created_at=date_value(row["created_at"]), updated_at=date_value(row["updated_at"]))
                    history = connection.execute("SELECT * FROM ticket_history WHERE ticket_id=? ORDER BY id", (ticket.ticket_id,)).fetchall()
                    TicketHistory.objects.bulk_create([TicketHistory(ticket=ticket, action_type=h["action_type"], from_value=h["from_value"],
                        to_value=h["to_value"], note=h["note"], actor=h["actor"], created_at=date_value(h["created_at"])) for h in history])
        finally:
            connection.close()
        self.stdout.write(self.style.SUCCESS(f"Imported {len(old_complaints)} tickets. The legacy database was left unchanged."))
