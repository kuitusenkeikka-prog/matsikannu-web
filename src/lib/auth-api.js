export const AUTH_API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV
    ? "http://localhost:8080"
    : "https://matsikannu-server.onrender.com")
).replace(/\/+$/, "");
