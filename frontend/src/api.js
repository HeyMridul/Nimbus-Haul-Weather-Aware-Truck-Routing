import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || "/api",
  timeout: 60000,
});

export async function searchLocations(query) {
  const { data } = await client.get("/geocode", { params: { q: query } });
  return data.results || [];
}

export async function planRoute(payload) {
  const { data } = await client.post("/plan-route", payload);
  return data;
}

export async function fetchHealth() {
  const { data } = await client.get("/health");
  return data;
}
