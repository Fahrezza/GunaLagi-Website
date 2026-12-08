
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import AuthCard from "../components/AuthCard.jsx";
import InputField from "../components/InputField.jsx";
import Button from "../components/Button.jsx";
import GoogleButton from "../components/GoogleButton.jsx";

import useForm from "../hooks/useForm.js";
import {
  login,
  googleLogin,
} from "../services/authService.js";

const validate = (v) => {
  const e = {};

  if (!v.identifier.trim()) {
    e.identifier = "Username atau email wajib diisi";
  }

  if (v.password.length < 8) {
    e.password = "Kata sandi minimal 8 karakter";
  }

  return e;
};

export default function Login() {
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
      identifier: "",
      password: "",
      remember: false,
    },
    validate
  );

  const onValid = async (v) => {
    setFormError("");

    const result = await login(
      v.identifier,
      v.password
    );

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    navigate(tujuan, { replace: true });
  };

  const onGoogleSuccess = async (credential) => {
    setFormError("");

    const result = await googleLogin(credential);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    navigate(tujuan, { replace: true });
  };

  return (
    <AuthCard title="Login ke akun anda">
      <form
        onSubmit={handleSubmit(onValid)}
        noValidate
      >
        <InputField
          label="Username atau Email"
          name="identifier"
          type="text"
          placeholder="Masukkan username atau email"
          value={values.identifier}
          onChange={handleChange}
          error={errors.identifier}
        />

        <InputField
          label="Kata Sandi"
          name="password"
          type="password"
          placeholder="Masukkan kata sandi"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
        />

        <div className="flex items-center justify-between gap-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="remember"
              checked={values.remember}
              onChange={handleChange}
            />
            <span>Ingat saya</span>
          </label>

          <Link
            to="/lupa-password"
            className="text-sm text-green-600 hover:underline"
          >
            Lupa kata sandi?
          </Link>
        </div>

        {formError && (
          <p className="text-sm text-red-500 mt-3">
            {formError}
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
        >
          Login
        </Button>

        <div className="flex items-center gap-3 my-4">
          <div className="flex-1 border-t border-gray-300" />
          <span className="text-sm text-gray-500">
            atau
          </span>
          <div className="flex-1 border-t border-gray-300" />
        </div>

        <GoogleButton
          onSuccess={onGoogleSuccess}
        />
      </form>

      <p className="text-sm text-center mt-5">
        Belum punya akun?{" "}
        <Link
          to="/daftar"
          className="text-green-600 hover:underline"
        >
          Daftar sekarang
        </Link>
      </p>
    </AuthCard>
  );
}
