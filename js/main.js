import { apiRequest } from "./api.js";

export const ROUTES = {
  visitor: "/",
  student: "/student",
  teacher: "/lecturer",
  admin: "/admin",
  arcade: "/arcade",
  login: "/login",
  register: "/register",
};

export async function checkSession() {
  return apiRequest("/api/bootstrap", "GET");
}
