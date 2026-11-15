import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/app/logo";
import { GoogleIcon } from "@/components/app/google-icon";
import { safeRedirect } from "@/lib/redirect";
import { errorMessage } from "@/lib/party-data";
import heroImg from "@/assets/party-hero.jpg";

const REDIRECT_KEY = "confetti_post_auth";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string | undefined } => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Sign in — Confetti HQ" },
      { name: "description", content: "Sign in or create your Confetti HQ account to plan and track parties." },
      { property: "og:title", content: "Sign in — Confetti HQ" },
      { property: "og:description", content: "Sign in or create your Confetti HQ account to plan and track parties." },
    ],
  }),
  component: AuthPage,
});

const emailSchema = z.string().trim().email("Enter a valid email").max(255);
const passwordSchema = z.string().min(8, "At least 8 characters").max(72, "Too long");
const nameSchema = z.string().trim().min(2, "Tell us your name").max(100);

type Mode = "signin" | "signup" | "forgot";
type FieldErrors = { name?: string; email?: string; password?: string };

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});

  const destination = () => {
    const stored = typeof window !== "undefined" ? sessionStorage.getItem(REDIRECT_KEY) : null;
    sessionStorage.removeItem(REDIRECT_KEY);
    return safeRedirect(search.redirect ?? stored);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: destination(), replace: true });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const validate = () => {
    const next: FieldErrors = {};
    const e = emailSchema.safeParse(email);
    if (!e.success) next.email = e.error.issues[0]?.message ?? "Invalid email";
    if (mode !== "forgot") {
      const p = passwordSchema.safeParse(password);
      if (!p.success) next.password = p.error.issues[0]?.message ?? "Invalid password";
    }
    if (mode === "signup") {
      const n = nameSchema.safeParse(name);
      if (!n.success) next.name = n.error.issues[0]?.message ?? "Invalid name";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setNotice(null);
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        toast.success("Welcome back!");
        navigate({ to: destination(), replace: true });
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin + "/auth", data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (data.session) {
          navigate({ to: destination(), replace: true });
        } else {
          setNotice("Check your inbox to confirm your email, then come back to sign in.");
          setMode("signin");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("If that email has an account, a reset link is on its way.");
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    sessionStorage.setItem(REDIRECT_KEY, safeRedirect(search.redirect));
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (result.error) {
      setBusy(false);
      toast.error(errorMessage(result.error));
      return;
    }
    if (result.redirected) return;
    navigate({ to: destination(), replace: true });
  };

  const title = { signin: "Welcome back", signup: "Join the party", forgot: "Reset your password" }[mode];

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden border-r-2 border-ink lg:block">
        <img src={heroImg} alt="Party table with balloons, cake and sparklers" className="h-full w-full object-cover" width={1600} height={1104} />
        <div className="absolute inset-x-8 bottom-8 card-pop p-6">
          <p className="font-display text-2xl font-extrabold">From idea to confetti.</p>
          <p className="mt-1 text-sm text-muted-foreground">Request a party, get it approved, and track every step.</p>
        </div>
      </div>
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-sm py-10">
          <h1 className="text-4xl font-extrabold">{title}</h1>
          <p className="mt-2 text-muted-foreground">
            {mode === "forgot" ? "We'll email you a link to set a new one." : "Plan, approve and track every celebration."}
          </p>

          {notice && (
            <div className="mt-6 rounded-xl border-2 border-ink bg-accent p-3 text-sm font-semibold text-accent-foreground">
              {notice}
            </div>
          )}

          {mode !== "forgot" && (
            <>
              <Button variant="google" className="mt-6 h-11 w-full font-medium" onClick={handleGoogle} disabled={busy}>
                <GoogleIcon /> Continue with Google
              </Button>
              <div className="my-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className={mode === "forgot" ? "mt-6 grid gap-4" : "grid gap-4"} noValidate>
            {mode === "signup" && (
              <div>
                <Label htmlFor="name">Your name</Label>
                <Input id="name" className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                {errors.name && <p className="mt-1 text-xs font-semibold text-destructive">{errors.name}</p>}
              </div>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" className="mt-1.5" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              {errors.email && <p className="mt-1 text-xs font-semibold text-destructive">{errors.email}</p>}
            </div>
            {mode !== "forgot" && (
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  {mode === "signin" && (
                    <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => setMode("forgot")}>
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input
                  id="password"
                  type="password"
                  className="mt-1.5"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                />
                {errors.password && <p className="mt-1 text-xs font-semibold text-destructive">{errors.password}</p>}
              </div>
            )}
            <Button type="submit" size="lg" className="mt-2 w-full" disabled={busy}>
              {mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? (
              <>
                New here?{" "}
                <button className="font-semibold text-primary hover:underline" onClick={() => { setMode("signup"); setErrors({}); }}>
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button className="font-semibold text-primary hover:underline" onClick={() => { setMode("signin"); setErrors({}); }}>
                  Sign in
                </button>
              </>
            )}
          </p>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            <Link to="/" className="hover:underline">Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
