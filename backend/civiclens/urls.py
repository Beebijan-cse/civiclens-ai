from django.urls import path
from . import views
urlpatterns = [path("health", views.health), path("stats", views.stats), path("complaints", views.complaints), path("complaints/<str:ticket_id>", views.complaint_detail), path("uploads/<str:filename>", views.upload)]
