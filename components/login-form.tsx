"use client";

import Image from "next/image";
import { LanguageSwitcher, useI18n } from "./i18n-provider";
import type { MessageKey } from "../lib/i18n/messages";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { CreditCard, Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react";
import { useRef, useState } from "react";
import { useHydrated } from "./use-hydrated";
import { safeRedirectPath } from "../lib/auth/safe-redirect";

const digits = (value: string) => value.replace(/\D/g,"").slice(0, 12);

export function LoginForm() {
  const { t } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  // The browser keeps these values, so what is typed or autofilled before the page is ready is not lost.
  const iinField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const ready = useHydrated();
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<MessageKey | "">("");

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const iin = digits(iinField.current?.value ?? ""), password = passwordField.current?.value ?? "";
    if(!/^\d{12}$/.test(iin)){setError("iinError");return}
    setLoading(true);
    try {
      const result = await signIn("credentials", { iin, password, redirect: false });
      if (result?.error) { setError("loginError"); return; }
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      const session = await response.json();
      const roleHome = session?.user?.role ? `/${String(session.user.role).toLowerCase()}` : "/login";
      const callback = search.get("callbackUrl");
      router.replace(safeRedirectPath(callback, roleHome));
      router.refresh();
    } catch { setError("connectionError"); }
    finally { setLoading(false); }
  }

  return <main className="login-page"><section className="login-card"><div className="login-language"><LanguageSwitcher /></div><div className="login-brand"><Image src="/images/happy-town-logo.png" width={112} height={112} alt="Happy Town" priority unoptimized/><span>{t("diary")}</span><h1>{t("welcome")}</h1><p>{t("loginIntro")}</p></div><form onSubmit={submit}><label><span>{t("iin")}</span><div><CreditCard size={18}/><input type="text" inputMode="numeric" maxLength={12} autoComplete="username" ref={iinField} onChange={event=>{const value=digits(event.target.value);if(value!==event.target.value)event.target.value=value}} required autoFocus placeholder={t("iinPlaceholder")} aria-describedby="iin-help"/></div><small id="iin-help">{t("iinHelp")}</small></label><label><span>{t("password")}</span><div><LockKeyhole size={18}/><input type={show?"text":"password"} autoComplete="current-password" ref={passwordField} required placeholder={t("passwordPlaceholder")}/><button type="button" onClick={()=>setShow(value=>!value)} aria-label={show?t("hidePassword"):t("showPassword")}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>{error&&<p className="login-error" role="alert">{t(error)}</p>}<button className="btn login-submit" disabled={loading||!ready}>{loading?<><LoaderCircle className="spin" size={18}/>{t("signingIn")}</>:t("signIn")}</button></form><small>{t("accounts")}</small></section></main>;
}
