import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Sparkles } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — My 5-Minute Club" },
      {
        name: "description",
        content: "Sign in or create a free account to start your daily 5-minute challenge.",
      },
    ],
  }),
  component: AuthPage,
});

const RegisterSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(40),
  email: z.string().trim().email("Enter a valid email"),
  mobile: z.string().trim().min(6, "Enter your mobile number").max(20),
  age: z.coerce.number().int().min(5, "Age must be 5+").max(20, "Age must be 20 or less"),
  password: z.string().min(6, "Use at least 6 characters"),
});

const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
    });
  }, [navigate]);

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = RegisterSchema.safeParse({
      firstName: fd.get("firstName"),
      email: fd.get("email"),
      mobile: fd.get("mobile"),
      age: fd.get("age"),
      password: fd.get("password"),
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            first_name: parsed.data.firstName,
            mobile_number: parsed.data.mobile,
            age: parsed.data.age,
          },
        },
      });
      if (error) throw error;
      toast.success(`Welcome, ${parsed.data.firstName}!`);
      navigate({ to: "/home", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not register");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = LoginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword(parsed.data);
      if (error) throw error;
      navigate({ to: "/home", replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-br from-primary via-primary to-accent text-foreground">
      <div
        className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-accent/30 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-white/10 blur-3xl"
        aria-hidden
      />
      <div className="relative mx-auto flex min-h-screen max-w-md flex-col px-5 pt-12 pb-10">
        <div className="text-center text-white">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-medium backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            Daily brain workout
          </div>
          <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight">
            My 5-Minute Club
          </h1>
          <p className="mt-2 text-sm text-white/80">5 minutes. 6 questions. Every day at 7 PM.</p>
        </div>

        <div className="mt-8 rounded-3xl bg-card p-6 shadow-2xl shadow-primary/20">
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Create account</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4 pt-4">
                <Field label="Email" name="email" type="email" autoComplete="email" />
                <Field
                  label="Password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                />
                <SubmitButton loading={loading}>Sign in</SubmitButton>
              </form>
            </TabsContent>
            <TabsContent value="register">
              <form onSubmit={handleRegister} className="space-y-4 pt-4">
                <Field label="First name" name="firstName" autoComplete="given-name" />
                <Field label="Email" name="email" type="email" autoComplete="email" />
                <Field label="Mobile number" name="mobile" type="tel" autoComplete="tel" />
                <Field label="Age" name="age" type="number" min={5} max={20} inputMode="numeric" />
                <Field
                  label="Password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                />
                <SubmitButton loading={loading}>Join the club</SubmitButton>
                <p className="text-center text-xs text-muted-foreground">
                  For ages 5–20. By joining you agree to play fair and have fun.
                </p>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </main>
  );
}

function Field({
  label,
  name,
  type = "text",
  ...rest
}: { label: string; name: string; type?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} type={type} required className="h-11 rounded-xl" {...rest} />
    </div>
  );
}

function SubmitButton({ loading, children }: { loading: boolean; children: React.ReactNode }) {
  return (
    <Button
      type="submit"
      disabled={loading}
      className="h-11 w-full rounded-xl text-base font-semibold"
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </Button>
  );
}
