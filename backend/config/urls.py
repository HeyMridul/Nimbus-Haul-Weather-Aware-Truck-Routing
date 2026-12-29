from django.urls import include, path
from routing.views import root_view

urlpatterns = [
    path("", root_view),
    path("api/", include("routing.urls")),
]
