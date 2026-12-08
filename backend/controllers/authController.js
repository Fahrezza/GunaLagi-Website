
const db = require("../config/database");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

const createToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      username: user.username,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// Membuat username unik untuk pengguna Google
function buatUsername(email) {
  const bagianEmail = email.split("@")[0];

  const dasar =
    bagianEmail
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, "")
      .replace(/^[._-]+|[._-]+$/g, "")
      .slice(0, 21) || "pengguna";

  const suffix = crypto.randomBytes(4).toString("hex");

  return `${dasar}.${suffix}`;
}

// REGISTER
const register = async (req, res) => {
  try {
    const { nama, email, username, password } = req.body;

    if (
      typeof nama !== "string" ||
      typeof email !== "string" ||
      typeof username !== "string" ||
      typeof password !== "string" ||
      !nama.trim() ||
      !email.trim() ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Semua field wajib diisi",
      });
    }

    const namaBersih = nama.trim();
    const emailBersih = email.trim().toLowerCase();
    const usernameBersih = username.trim().toLowerCase();

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const usernameValid = /^[a-zA-Z0-9._-]{3,30}$/;

    if (namaBersih.length > 100 || emailBersih.length > 150) {
      return res.status(400).json({
        message: "Nama atau email terlalu panjang",
      });
    }

    if (!emailValid.test(emailBersih)) {
      return res.status(400).json({
        message: "Format email tidak valid",
      });
    }

    if (!usernameValid.test(usernameBersih)) {
      return res.status(400).json({
        message:
          "Username harus 3-30 karakter dan hanya berisi huruf, angka, titik, _ atau -",
      });
    }

    if (
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Password harus minimal 8 karakter",
      });
    }

    const [existing] = await db.execute(
      `SELECT id, email, username
       FROM users
       WHERE email = ? OR username = ?`,
      [emailBersih, usernameBersih]
    );

    if (existing.some((user) => user.email === emailBersih)) {
      return res.status(409).json({
        message: "Email sudah terdaftar",
      });
    }

    if (existing.some((user) => user.username === usernameBersih)) {
      return res.status(409).json({
        message: "Username sudah digunakan",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
      `INSERT INTO users
        (nama, username, email, password, auth_provider)
       VALUES (?, ?, ?, ?, 'local')`,
      [namaBersih, usernameBersih, emailBersih, hashedPassword]
    );

    const user = {
      id: result.insertId,
      nama: namaBersih,
      username: usernameBersih,
      email: emailBersih,
    };

    const token = createToken(user);

    return res.status(201).json({
      message: "Registrasi berhasil",
      token,
      user,
    });

  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "Email atau username sudah digunakan",
      });
    }

    console.error("Register error:", error.message);

    return res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
};

// LOGIN EMAIL / USERNAME
const login = async (req, res) => {
  try {
    const identifier = req.body.identifier ?? req.body.email;
    const { password } = req.body;

    if (
      typeof identifier !== "string" ||
      typeof password !== "string" ||
      !identifier.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Username/email dan password wajib diisi",
      });
    }

    const idBersih = identifier.trim().toLowerCase();

    const [rows] = await db.execute(
      `SELECT id, nama, username, email, password
       FROM users
       WHERE email = ? OR username = ?
       LIMIT 1`,
      [idBersih, idBersih]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        message: "Username/email atau password salah",
      });
    }

    const userDB = rows[0];

    // Akun Google tidak memiliki password lokal
    if (!userDB.password) {
      return res.status(401).json({
        message:
          "Akun ini menggunakan Google Login. Silakan masuk dengan Google.",
      });
    }

    const passwordCocok = await bcrypt.compare(
      password,
      userDB.password
    );

    if (!passwordCocok) {
      return res.status(401).json({
        message: "Username/email atau password salah",
      });
    }

    const user = {
      id: userDB.id,
      nama: userDB.nama,
      username: userDB.username,
      email: userDB.email,
    };

    const token = createToken(user);

    return res.status(200).json({
      message: "Login berhasil",
      token,
      user,
    });

  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
};

// GOOGLE LOGIN
const googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential || typeof credential !== "string") {
      return res.status(400).json({
        message: "Google credential tidak ditemukan",
      });
    }

    if (!process.env.GOOGLE_CLIENT_ID) {
      console.error("GOOGLE_CLIENT_ID belum dikonfigurasi");

      return res.status(500).json({
        message: "Konfigurasi Google Login belum tersedia",
      });
    }

    // Verifikasi token langsung ke Google
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (
      !payload ||
      !payload.sub ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      return res.status(401).json({
        message: "Identitas Google tidak valid atau belum terverifikasi",
      });
    }

    const googleId = payload.sub;
    const email = payload.email.trim().toLowerCase();
    const nama = (payload.name || email.split("@")[0]).trim();
    const fotoProfil = payload.picture || null;

    // 1. Cari akun berdasarkan Google ID
    const [googleRows] = await db.execute(
      `SELECT id, nama, username, email
       FROM users
       WHERE google_id = ?
       LIMIT 1`,
      [googleId]
    );

    let user;

    if (googleRows.length > 0) {
      // Akun Google sudah terdaftar
      user = googleRows[0];

    } else {
      // 2. Cek apakah email sudah digunakan akun lokal
      const [emailRows] = await db.execute(
        `SELECT id
         FROM users
         WHERE email = ?
         LIMIT 1`,
        [email]
      );

      if (emailRows.length > 0) {
        return res.status(409).json({
          message:
            "Email ini sudah terdaftar menggunakan akun biasa. Silakan login dengan email dan password terlebih dahulu.",
        });
      }

      // 3. Buat akun Google baru
      let username = buatUsername(email);
      let result;

      try {
        [result] = await db.execute(
          `INSERT INTO users
            (
              nama,
              username,
              email,
              password,
              foto_profil,
              google_id,
              auth_provider
            )
           VALUES (?, ?, ?, NULL, ?, ?, 'google')`,
          [
            nama.slice(0, 100),
            username,
            email,
            fotoProfil,
            googleId,
          ]
        );

      } catch (error) {
        // Jika terjadi tabrakan username atau login bersamaan,
        // periksa apakah akun Google sudah berhasil dibuat.
        if (error.code === "ER_DUP_ENTRY") {
          const [existingGoogle] = await db.execute(
            `SELECT id, nama, username, email
             FROM users
             WHERE google_id = ?
             LIMIT 1`,
            [googleId]
          );

          if (existingGoogle.length > 0) {
            user = existingGoogle[0];
          } else {
            throw error;
          }
        } else {
          throw error;
        }
      }

      if (!user) {
        user = {
          id: result.insertId,
          nama: nama.slice(0, 100),
          username,
          email,
        };
      }
    }

    // 4. Buat JWT GunaLagi
    const token = createToken(user);

    return res.status(200).json({
      message: "Login Google berhasil",
      token,
      user,
    });

  } catch (error) {
    console.error("Google Login error:", error.message);

    if (
      error.message?.includes("Token used too late") ||
      error.message?.includes("Invalid token")
    ) {
      return res.status(401).json({
        message: "Google token tidak valid atau sudah kedaluwarsa",
      });
    }

    return res.status(500).json({
      message: "Gagal melakukan Google Login",
    });
  }
};

// GET PROFILE
const getMe = async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT id, nama, username, email, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        message: "Pengguna tidak ditemukan",
      });
    }

    return res.status(200).json({
      user: rows[0],
    });

  } catch (error) {
    console.error("Profile error:", error.message);

    return res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
};

module.exports = {
  register,
  login,
  googleLogin,
  getMe,
};
