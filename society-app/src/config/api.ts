// const rawUrl = process.env.EXPO_PUBLIC_API_URL || "";

// const isLocalIp =
//   rawUrl.includes("localhost") ||
//   rawUrl.includes("127.0.0.1") ||
//   rawUrl.includes("192.168.");

// export const API_BASE_URL = (
//   !rawUrl || isLocalIp ? "https://dc-krishna.onrender.com/api" : rawUrl
// ).replace(/\/+$/, "");
export const API_BASE_URL = "https://dc-krishna.onrender.com/api";

export async function authFetch(
  url: string,
  token: string,
  options: RequestInit = {},
) {
  return fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
}
