
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// true = frontend saja (akun disimulasikan di localStorage)
// false = memakai backend Express
const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH === "true";

const TOKEN_KEY = "token";
const SESSION_KEY = "user";
const MOCK_USERS_KEY = "mock_users";
const PROFIL_KEY = "gunalagi_profil";

const DEFAULT_MOCK_USERS = [
  {
    id: 1,
    nama: "Demo User",
    username: "demo",
    email: "demo@gmail.com",
    password: "12345678",
  },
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

// Request API
async function request(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Terjadi kesalahan pada server");
  }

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

      if (ada) {
        throw new Error("Email atau username sudah digunakan");
      }

      saveMockUsers([
        ...users,
        { id: Date.now(), nama, email, username, password },
      ]);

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
        (u) =>
          u.email.toLowerCase() === kunci ||
          u.username.toLowerCase() === kunci
      );

      if (!user || user.password !== password) {
        throw new Error("Username/email atau password salah");
      }

      return {
        ok: true,
        user: saveSession(user, "mock-token"),
      };
    }

    const data = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });

    return {
      ok: true,
      user: saveSession(data.user, data.token),
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

// ===== Google Login =====

export async function googleLogin(credential) {
  try {
    if (USE_MOCK_AUTH) {
      throw new Error(
        "Google Login tidak tersedia dalam mode mock"
      );
    }

    const data = await request("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    });

    return {
      ok: true,
      user: saveSession(data.user, data.token),
    };
  } catch (error) {
    return {
      ok: false,
      error: error.message,
    };
  }
}

// ===== Sesi =====

export function getSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const user = JSON.parse(localStorage.getItem(SESSION_KEY));

    if (!token || !user) return null;

    if (!USE_MOCK_AUTH && token === "mock-token") {
      return null;
    }

    return user;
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

// Mengambil profil dari backend MySQL
export async function getProfil() {
  const token = getToken();

  if (!token) {
    throw new Error("Belum login");
  }

  if (USE_MOCK_AUTH) {
    const sesi = getSession();

    if (!sesi) return null;

    const tambahan = bacaJson(PROFIL_KEY, {})[sesi.email] ?? {};

    return {
      ...sesi,
      ...tambahan,
      name: tambahan.name || sesi.name || sesi.nama,
      picture: tambahan.picture || "",
      kota: tambahan.kota || "",
      provinsi: tambahan.provinsi || "",
    };
  }

  const data = await request("/profil", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const user = data.user;

  saveSession(user, token);

  return {
    ...user,
    name: user.nama,
    picture: user.foto_profil || "",
    kota: user.kota || "",
    provinsi: user.provinsi || "",
  };
}

// Memperbarui profil ke backend MySQL
export async function perbaruiProfil(patch) {
  const token = getToken();

  if (!token) {
    throw new Error("Belum login");
  }

  if (USE_MOCK_AUTH) {
    const sesi = getSession();

    if (!sesi) {
      throw new Error("Belum login");
    }

    const semua = bacaJson(PROFIL_KEY, {});

    semua[sesi.email] = {
      ...semua[sesi.email],
      ...patch,
    };

    localStorage.setItem(PROFIL_KEY, JSON.stringify(semua));

    return {
      ...sesi,
      ...semua[sesi.email],
    };
  }

  const payload = {
    nama: patch.name,
    kota: patch.kota,
    provinsi: patch.provinsi,
  };

  const data = await request("/profil", {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const user = data.user;

  saveSession(user, token);

  return {
    ...user,
    name: user.nama,
    picture: user.foto_profil || "",
    kota: user.kota || "",
    provinsi: user.provinsi || "",
  };
}

export async function uploadFotoProfil(file) {
  const token = getToken();

  if (!token) {
    throw new Error("Belum login");
  }

  const formData = new FormData();
  formData.append("foto", file);

  const response = await fetch(`${API_URL}/profil/foto`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Gagal mengunggah foto profil");
  }

  return data;
}
