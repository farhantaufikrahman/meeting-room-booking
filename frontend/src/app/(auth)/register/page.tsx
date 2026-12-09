"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ApiError, errorMessage, request } from "@/lib/api";
import { Button, ErrorNote, Field, Input } from "@/components/ui";
import { AuthCard } from "../AuthCard";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    // Aturan sama dengan backend: nama ≤ 100 karakter, password 8–72 karakter.
    const local: Record<string, string> = {};
    if (!form.name.trim()) local.name = "Enter your name.";
    if (!form.email.trim()) local.email = "Enter your email.";
    if (form.password.length < 8) local.password = "Use at least 8 characters.";
    if (form.password.length > 72) local.password = "Use at most 72 characters.";
    setFields(local);
    setError("");
    if (Object.keys(local).length) return;

    setLoading(true);
    try {
      await request("/api/auth/register", { method: "POST", body: { ...form, name: form.name.trim() } });
      router.push(`/login?registered=1&email=${encodeURIComponent(form.email)}`);
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError) setFields(err.fields);
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Create your account"
      subtitle="Book rooms, check in, and get reminders before meetings start."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-white underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label="Full name" htmlFor="name" error={fields.name}>
          <Input id="name" autoComplete="name" maxLength={100} value={form.name} onChange={set("name")} required />
        </Field>
        <Field label="Email" htmlFor="email" error={fields.email}>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} required />
        </Field>
        <Field label="Password" htmlFor="password" error={fields.password} hint="8 to 72 characters.">
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            maxLength={72}
            value={form.password}
            onChange={set("password")}
            required
          />
        </Field>
        {error && <ErrorNote message={error} />}
        <Button type="submit" loading={loading} className="mt-1 h-12">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
