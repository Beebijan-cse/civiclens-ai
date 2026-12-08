from django.urls import include, path
from django.views.generic import TemplateView

frontend = TemplateView.as_view(template_name="index.html")

urlpatterns = [
    path("api/", include("backend.civiclens.urls")),
    path("", frontend, name="frontend"),
    path("<path:frontend_path>", frontend, name="frontend-route"),
]
