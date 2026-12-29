const KEY = "nimbus-last-plan";

export function savePlan(plan, form) {
  localStorage.setItem(KEY, JSON.stringify({ plan, form, savedAt: new Date().toISOString() }));
}

export function loadPlan() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
