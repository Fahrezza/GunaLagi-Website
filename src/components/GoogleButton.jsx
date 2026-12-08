
import { useEffect, useRef, useCallback } from "react";

const GOOGLE_SCRIPT =
  "https://accounts.google.com/gsi/client";

let googleScriptPromise;

function loadGoogleScript() {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  if (!googleScriptPromise) {
    googleScriptPromise = new Promise((resolve, reject) => {
      let script = document.querySelector(
        `script[src="${GOOGLE_SCRIPT}"]`
      );

      if (!script) {
        script = document.createElement("script");
        script.src = GOOGLE_SCRIPT;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }

      script.addEventListener("load", resolve, { once: true });
      script.addEventListener(
        "error",
        () => reject(new Error("Gagal memuat Google Identity Services")),
        { once: true }
      );

      if (window.google?.accounts?.id) {
        resolve();
      }
    });
  }

  return googleScriptPromise;
}

export default function GoogleButton({
  onSuccess,
  disabled = false,
}) {
  const buttonRef = useRef(null);
  const onSuccessRef = useRef(onSuccess);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  const handleCredential = useCallback((response) => {
    if (response?.credential) {
      onSuccessRef.current?.(response.credential);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const initializeGoogle = async () => {
      try {
        const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

        if (!clientId) {
          throw new Error("VITE_GOOGLE_CLIENT_ID belum diatur");
        }

        await loadGoogleScript();

        if (!active || !buttonRef.current) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleCredential,
        });

        const width = Math.floor(
          buttonRef.current.getBoundingClientRect().width
        );

        window.google.accounts.id.renderButton(
          buttonRef.current,
          {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "rectangular",
            width: Math.max(width, 200),
            logo_alignment: "left",
          }
        );
      } catch (error) {
        console.error("Google Login:", error);
      }
    };

    if (!disabled) {
      initializeGoogle();
    }

    return () => {
      active = false;

      if (buttonRef.current) {
        buttonRef.current.innerHTML = "";
      }
    };
  }, [disabled, handleCredential]);

  return (
    <div
      ref={buttonRef}
      className="w-full flex justify-center"
    />
  );
}
