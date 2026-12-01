const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// true = frontend saja (akun disimulasikan di localStorage)
// false = memakai backend Express
const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH === "true";

const TOKEN_KEY = "token";
const SESSION_KEY = "user";
const MOCK_USERS_KEY = "mock_users";
const PROFIL_KEY = "gunalagi_profil"; // data profil tambahan, per email

const DEFAULT_MOCK_USERS = [
  { id: 1, nama: "Demo User", username: "demo", email: "demo@gmail.com", password: "12345678" },
];

function bacaJson(kunci, awal) {
  try {
    return JSON.parse(localStorage.getItem(kunci)) ?? awal;
  } catch {
    return awal;
  }
}

function getMockUsers() {
  const users = bacaJson(MOCK_USERS_KEY, null);
  return Array.isArray(users) ? users : DEFAULT_MOCK_USERS;
}

function saveMockUsers(users) {
  localStorage.setItem(MOCK_USERS_KEY, JSON.stringify(users));
}

function saveSession(user, token) {
  const sessionUser = {
    id: user.id,
    name: user.nama,
    nama: user.nama,
    username: user.username,
    email: user.email,
  };
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
  return sessionUser;
}

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Terjadi kesalahan pada server");
  return data;
}

// ===== Akun =====

export async function register({ nama, email, username, password }) {
  try {
    if (USE_MOCK_AUTH) {
      const users = getMockUsers();
      const ada = users.some(
        (u) =>
          u.email.toLowerCase() === email.toLowerCase() ||
          u.username.toLowerCase() === username.toLowerCase()
      );
      if (ada) throw new Error("Email atau username sudah digunakan");

      saveMockUsers([...users, { id: Date.now(), nama, email, username, password }]);
      return { ok: true };
    }

    await request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ nama, email, username, password }),
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export async function login(identifier, password) {
  try {
    if (USE_MOCK_AUTH) {
      const kunci = identifier.toLowerCase();
      const user = getMockUsers().find(
        (u) => u.email.toLowerCase() === kunci || u.username.toLowerCase() === kunci
      );
      if (!user || user.password !== password) {
        throw new Error("Username/email atau password salah");
      }
      return { ok: true, user: saveSession(user, "mock-token") };
    }

    const data = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    return { ok: true, user: saveSession(data.user, data.token) };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

// Sesi dasar digabung dengan profil tambahan (kota, provinsi, foto, nama baru).
export function getSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const user = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (!token || !user) return null;

    // Token simulasi tidak berlaku saat memakai backend asli.
    if (!USE_MOCK_AUTH && token === "mock-token") return null;

    const tambahan = bacaJson(PROFIL_KEY, {})[user.email] ?? {};
    const gabungan = { ...user, ...tambahan };
    if (tambahan.name) gabungan.nama = tambahan.name;
    return gabungan;
  } catch {
    return null;
  }
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESSION_KEY);
}

// ===== Profil =====
// Saat backend punya endpoint profil, ganti isi dua fungsi ini dengan fetch.

export function getProfil() {
  const sesi = getSession();
  if (!sesi) return null;

  // Akun lama diberi tanggal bergabung saat pertama kali dibuka.
  let dibuat = sesi.dibuat;
  if (!dibuat) {
    dibuat = new Date().toISOString();
    const semua = bacaJson(PROFIL_KEY, {});
    semua[sesi.email] = { ...semua[sesi.email], dibuat };
    localStorage.setItem(PROFIL_KEY, JSON.stringify(semua));
  }

  return { kota: "", provinsi: "", picture: "", ...sesi, dibuat };
}

export async function perbaruiProfil(patch) {
  const sesi = getSession();
  if (!sesi) throw new Error("Belum login");

  const boleh = {};
  for (const k of ["name", "kota", "provinsi", "picture"]) {
    if (k in patch) boleh[k] = patch[k];
  }

  const semua = bacaJson(PROFIL_KEY, {});
  semua[sesi.email] = { ...semua[sesi.email], ...boleh };
  localStorage.setItem(PROFIL_KEY, JSON.stringify(semua));
  return getSession();
}