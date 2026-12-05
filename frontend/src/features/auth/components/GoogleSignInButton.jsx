import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useI18n } from "@/shared/i18n/i18nContext";
import * as authApi from "../api";
import { useAuth } from "../authContext";

const GIS_SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let gsiScriptPromise = null;

function loadGsiScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window is unavailable"));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google.accounts.id);
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.accounts?.id) {
          resolve(window.google.accounts.id);
        } else {
          gsiScriptPromise = null;
          reject(new Error("Google Identity Services failed to initialize"));
        }
      });
      existing.addEventListener("error", () => {
        gsiScriptPromise = null;
        reject(new Error("Failed to load Google Identity Services"));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.id) {
        resolve(window.google.accounts.id);
      } else {
        gsiScriptPromise = null;
        reject(new Error("Google Identity Services failed to initialize"));
      }
    };
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error("Failed to load Google Identity Services"));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

export default function GoogleSignInButton({
  text = "continue_with",
  disabled = false,
  onError,
}) {
  const { loginWithGoogle } = useAuth();
  const { t, lang } = useI18n();
  const buttonContainerRef = useRef(null);
  const disabledRef = useRef(disabled);
  const onErrorRef = useRef(onError);
  const loginWithGoogleRef = useRef(loginWithGoogle);
  const [pending, setPending] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);

  useEffect(() => {
    disabledRef.current = disabled;
    onErrorRef.current = onError;
    loginWithGoogleRef.current = loginWithGoogle;
  }, [disabled, onError, loginWithGoogle]);

  const { data } = useQuery({
    queryKey: ["auth", "providers"],
    queryFn: authApi.getAuthProviders,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const googleProvider = data?.google;
  const enabled = Boolean(googleProvider?.enabled && googleProvider?.client_id);
  const clientId = googleProvider?.client_id ?? null;

  useEffect(() => {
    if (!enabled || !clientId) return undefined;
    let cancelled = false;

    loadGsiScript()
      .then((googleId) => {
        if (cancelled || !buttonContainerRef.current) return;
        setScriptFailed(false);

        googleId.initialize({
          client_id: clientId,
          callback: async (response) => {
            if (disabledRef.current) return;
            const credential = response?.credential;
            if (!credential) {
              onErrorRef.current?.({ status: 401 });
              return;
            }
            setPending(true);
            try {
              await loginWithGoogleRef.current(credential);
            } catch (err) {
              onErrorRef.current?.(err);
              setPending(false);
            }
          },
        });

        const container = buttonContainerRef.current;
        container.innerHTML = "";
        const width = Math.min(400, Math.max(240, Math.floor(container.clientWidth || 360)));

        googleId.renderButton(container, {
          theme: "outline",
          size: "large",
          width,
          text,
          locale: lang === "en" ? "en" : "vi",
        });
      })
      .catch(() => {
        if (!cancelled) setScriptFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, clientId, lang, text]);

  if (!enabled || scriptFailed) return null;

  const isLocked = disabled || pending;

  return (
    <div className="mt-5">
      <div className="relative my-4 flex items-center">
        <div className="flex-1 border-t border-border-soft" />
        <span className="px-3 text-xs font-medium text-ink-muted">
          {t("auth.orContinueWith")}
        </span>
        <div className="flex-1 border-t border-border-soft" />
      </div>

      <div
        className={`flex justify-center transition-opacity ${
          isLocked ? "pointer-events-none opacity-60" : ""
        }`}
        aria-busy={pending}
      >
        <div ref={buttonContainerRef} className="flex w-full justify-center" />
      </div>

      {pending && (
        <p className="mt-2 text-center text-xs text-ink-muted">
          {t("auth.googleSigningIn")}
        </p>
      )}
    </div>
  );
}
