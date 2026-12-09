"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, errorMessage, request } from "@/lib/api";
import { Button, ErrorNote, Field, Input } from "@/components/ui";
import { AuthCard } from "../AuthCard";

// Hanya izinkan redirect ke path internal agar ?next= tidak bisa dipakai open redirect.
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export function LoginForm() {
  const params = useSearchParams();
  const justRegistered = params.get("registered") === "1";
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setFields({});
    try {
      await request("/api/auth/login", { method: "POST", body: { email, password } });
      // Muat ulang penuh agar proxy melihat cookie sesi yang baru.
      window.location.assign(safeNext(params.get("next")));
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to find and book a meeting room."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-semibold text-white underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      {justRegistered && (
        <p className="mb-5 rounded-xl bg-mint px-4 py-3 text-sm text-mint-ink">
          Your account is ready. Sign in to continue.
        </p>
      )}
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label="Email" htmlFor="email" error={fields.email}>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password" error={fields.password}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>
        {error && <ErrorNote message={error} />}
        <Button type="submit" loading={loading} className="mt-1 h-12">
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
