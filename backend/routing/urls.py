from django.urls import path

from routing import views

urlpatterns = [
    path("geocode", views.geocode_view),
    path("plan-route", views.plan_route_view),
    path("health", views.health_view),
]
