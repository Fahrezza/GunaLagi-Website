
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AuthCard from "../components/AuthCard.jsx";
import InputField from "../components/InputField.jsx";
import Button from "../components/Button.jsx";
import GoogleButton from "../components/GoogleButton.jsx";

import useForm from "../hooks/useForm.js";
import {
  register,
  googleLogin,
} from "../services/authService.js";

const validate = (v) => {
  const e = {};

  if (!v.nama.trim()) {
    e.nama = "Nama lengkap wajib diisi";
  }

  if (!/^\S+@\S+\.\S+$/.test(v.email)) {
    e.email = "Format email tidak valid";
  }

  if (!/^[a-zA-Z0-9._-]{3,30}$/.test(v.username)) {
    e.username =
      "Username harus 3-30 karakter dan hanya berisi huruf, angka, titik, _ atau -";
  }

  if (v.password.length < 8) {
    e.password = "Password minimal 8 karakter";
  }

  if (v.konfirmasi !== v.password) {
    e.konfirmasi = "Konfirmasi password tidak sama";
  }

  if (!v.setuju) {
    e.setuju = "Anda harus menyetujui Syarat & Ketentuan";
  }

  return e;
};

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();

  const [formError, setFormError] = useState("");

  const tujuan = location.state?.from ?? "/beranda";

  const {
    values,
    errors,
    handleChange,
    handleSubmit,
  } = useForm(
    {
      nama: "",
      email: "",
      username: "",
      password: "",
      konfirmasi: "",
      setuju: false,
    },
    validate
  );

  // Register menggunakan email dan password
  const onValid = async (v) => {
    setFormError("");

    const result = await register(v);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    navigate("/login", {
      replace: true,
      state: location.state,
    });
  };

  // Register atau login menggunakan Google
  const onGoogleSuccess = async (credential) => {
    setFormError("");

    const result = await googleLogin(credential);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    navigate(tujuan, {
      replace: true,
    });
  };

  return (
    <AuthCard title="Daftar akun baru">
      <form
        onSubmit={handleSubmit(onValid)}
        noValidate
      >
        <InputField
          label="Nama Lengkap"
          name="nama"
          placeholder="Cakrawala Halilintar"
          value={values.nama}
          onChange={handleChange}
          error={errors.nama}
        />

        <InputField
          label="Email"
          name="email"
          type="email"
          placeholder="cakrawala@id.com"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
        />

        <InputField
          label="Username"
          name="username"
          placeholder="Cakrawala"
          value={values.username}
          onChange={handleChange}
          error={errors.username}
        />

        <InputField
          label="Password"
          name="password"
          type="password"
          placeholder="••••••••"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
        />

        <InputField
          label="Konfirmasi Password"
          name="konfirmasi"
          type="password"
          placeholder="••••••••"
          value={values.konfirmasi}
          onChange={handleChange}
          error={errors.konfirmasi}
        />

        <label className="mb-1 flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            name="setuju"
            checked={values.setuju}
            onChange={handleChange}
          />

          Saya menyetujui{" "}
          <a
            href="#"
            className="font-semibold underline"
          >
            Syarat &amp; Ketentuan
          </a>
        </label>

        {errors.setuju && (
          <p className="text-xs text-red-600">
            {errors.setuju}
          </p>
        )}

        {formError && (
          <p
            className="mt-3 text-xs text-red-600"
            role="alert"
          >
            {formError}
          </p>
        )}

        <div className="mt-5 space-y-2">
          <Button type="submit">
            Daftar Sekarang
          </Button>

          <div className="flex items-center gap-3 py-2">
            <div className="flex-1 border-t border-gray-300" />

            <span className="text-xs text-gray-500">
              atau
            </span>

            <div className="flex-1 border-t border-gray-300" />
          </div>

          <GoogleButton
            onSuccess={onGoogleSuccess}
          />
        </div>
      </form>

      <p className="mt-4 text-xs text-neutral-600">
        Sudah punya akun?{" "}
        <Link
          to="/login"
          state={location.state}
          className="font-semibold underline"
        >
          Login.
        </Link>
      </p>
    </AuthCard>
  );
}
