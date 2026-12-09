from django.urls import path, re_path
from . import views

urlpatterns = [
    path("health", views.health),
    path("stats", views.stats),
    path("complaints", views.complaints),
    path("complaints/<str:ticket_id>", views.complaint_detail),
    path("uploads/<path:filename>", views.upload),
    re_path(r"^.*$", views.api_not_found),
]
