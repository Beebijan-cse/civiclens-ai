import django.db.models.deletion
from django.db import migrations, models

class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(name="Complaint", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("ticket_id", models.CharField(max_length=32, unique=True)),
            ("original_description", models.TextField()),
            ("location", models.CharField(blank=True, default="", max_length=300)),
            ("image_url", models.CharField(blank=True, max_length=300, null=True)),
            ("complaint_summary", models.TextField()),
            ("detected_language", models.CharField(max_length=100)),
            ("category", models.CharField(db_index=True, max_length=32)),
            ("severity", models.CharField(db_index=True, max_length=16)),
            ("severity_reason", models.TextField()),
            ("risk_factors", models.JSONField(default=list)),
            ("visual_observations", models.TextField(blank=True, null=True)),
            ("department", models.CharField(db_index=True, max_length=100)),
            ("recommended_action", models.TextField()),
            ("duplicate_candidates", models.JSONField(default=list)),
            ("confidence", models.FloatField(default=0.85)),
            ("uncertainty_note", models.TextField(blank=True, null=True)),
            ("status", models.CharField(db_index=True, default="Submitted", max_length=32)),
            ("created_at", models.DateTimeField()),
            ("updated_at", models.DateTimeField()),
        ], options={"ordering": ["-created_at"]}),
        migrations.CreateModel(name="TicketHistory", fields=[
            ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
            ("action_type", models.CharField(max_length=32)),
            ("from_value", models.TextField(blank=True, null=True)),
            ("to_value", models.TextField(blank=True, null=True)),
            ("note", models.TextField(blank=True, null=True)),
            ("actor", models.CharField(default="Municipal Officer", max_length=100)),
            ("created_at", models.DateTimeField()),
            ("ticket", models.ForeignKey(db_column="ticket_id", on_delete=django.db.models.deletion.CASCADE, related_name="history", to="civiclens.complaint", to_field="ticket_id")),
        ], options={"ordering": ["-created_at", "-id"]}),
    ]
