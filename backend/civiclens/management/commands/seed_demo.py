from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from backend.civiclens.models import Complaint, TicketHistory

class Command(BaseCommand):
    help = "Load a small CivicLens demo queue when the database is empty."
    def handle(self, *args, **options):
        if Complaint.objects.exists():
            self.stdout.write("Demo records were not added because the complaint table is not empty.")
            return
        now = timezone.now()
        samples = [
            ("A fallen branch is blocking a traffic lane near the school.", "412 Maple Avenue", "Large fallen tree limb obstructing a road near a school.", "English", "Trees", "Critical", "Parks and Tree Management Department", "In Progress", "/src/assets/images/sample_fallen_tree_1795238441262.jpg", "Dispatch a tree crew and traffic control to secure and clear the road."),
            ("A deep pothole filled with rainwater caused a scooter to fall at the crossing.", "Market Street crosswalk", "Deep water-filled pothole beside an active crosswalk.", "Hindi (Romanized)", "Roads", "Critical", "Roads Department", "Assigned", "/src/assets/images/sample_road_pothole_1795238442073.jpg", "Place safety cones and arrange urgent pavement repair."),
            ("A broken water pipe is flooding the sidewalk and flowing into the drain.", "218 Cedar Street", "Water pipe rupture flooding the sidewalk.", "Spanish", "Water", "High", "Water Supply Department", "Under Review", "/src/assets/images/sample_water_leak_1795238442339.jpg", "Inspect the line, isolate the valve, and restore the pavement."),
            ("Street lights are out along the pedestrian underpass.", "Central Station underpass", "Dark pedestrian underpass caused by failed street lighting.", "English", "Electricity", "High", "Electricity Department", "Submitted", None, "Inspect the lighting circuit and restore safe illumination."),
            ("Garbage has not been collected for three days near the clinic.", "Lake Road clinic", "Missed waste collection near a health facility.", "English", "Waste", "Medium", "Waste Management Department", "Assigned", None, "Dispatch a sanitation vehicle and check the collection schedule."),
            ("The storm drain is blocked with leaves and water is pooling on the road.", "Ward 4, Pine Street", "Blocked storm drain causing localized street pooling.", "English", "Drainage", "Medium", "Drainage Department", "Submitted", None, "Clear the drain grate and inspect downstream flow."),
        ]
        for index, row in enumerate(samples, 1):
            description, location, summary, language, category, severity, department, status, image, action = row
            created = now - timedelta(hours=9 - index)
            ticket = Complaint.objects.create(ticket_id=f"CL-{now.year}-{index:04d}", original_description=description,
                location=location, image_url=image, complaint_summary=summary, detected_language=language,
                category=category, severity=severity, severity_reason=f"{severity} priority based on the reported public safety and service impact.",
                risk_factors=["Requires municipal field assessment"], department=department, recommended_action=action,
                duplicate_candidates=[], confidence=.88, status=status, created_at=created, updated_at=created)
            TicketHistory.objects.create(ticket=ticket, action_type="CREATED", to_value="Submitted",
                note=f"Demo ticket routed to {department}.", actor="CivicLens Engine", created_at=created)
            progression = {"Under Review": [("Submitted", "Under Review")], "Assigned": [("Submitted", "Assigned")],
                "In Progress": [("Submitted", "Assigned"), ("Assigned", "In Progress")]}.get(status, [])
            for step, (previous, current) in enumerate(progression, 1):
                TicketHistory.objects.create(ticket=ticket, action_type="STATUS_CHANGE", from_value=previous,
                    to_value=current, note="Demo dispatch progress.", actor="Dispatch Officer", created_at=created + timedelta(minutes=step))
        self.stdout.write(self.style.SUCCESS("Added 6 demo complaints."))
