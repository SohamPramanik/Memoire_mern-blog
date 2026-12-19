import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "");
const API = axios.create({ baseURL, timeout: 45000 });

export function clearSession() {
  for (const key of ["token", "user", "userId"]) localStorage.removeItem(key);
  window.dispatchEvent(new Event("auth-change"));
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

// Repair sessions saved by the prior client, which expected user._id.
if (localStorage.getItem("token") && !localStorage.getItem("userId")) {
  const user = getUser();
  const id = user?.id || user?._id;
  if (id) localStorage.setItem("userId", id);
  else clearSession();
}

export function mediaUrl(media) {
  const value = typeof media === "string" ? media : media?.url;
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  const name = value.replace(/^\/?(uploads\/)?/, "");
  return baseURL.replace(/\/api$/, "") + "/uploads/" + name;
}

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token && !["/auth/login","/auth/register"].includes(config.url)) {
    config.headers.Authorization = "Bearer " + token;
  }
  if (config.data instanceof FormData) config.timeout = 90000;
  return config;
});

API.interceptors.response.use(
  (response) => {
    if (typeof response.data === "string") throw new Error("Unexpected API response.");
    return response;
  },
  (error) => {
    const token = localStorage.getItem("token");
    if (error.response?.status === 401 && token &&
        error.config?.headers?.Authorization === "Bearer " + token) {
      clearSession();
      window.location.replace("/login?expired=1");
    }
    return Promise.reject(error);
  },
);

export function requestError(error, fallback) {
  if (error.code === "ECONNABORTED") return "The request timed out. Check your connection and try again.";
  if (!error.response) return "Unable to reach Memoire. Please try again shortly.";
  return error.response.data?.message || fallback;
}

export default API;
