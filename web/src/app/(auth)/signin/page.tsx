"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import axios from "axios";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { api, errorMessage } from "@/lib/api";
import { email } from "@/lib/validation";
import { useAuthStore } from "@/stores/auth";

/**
 * Only allow redirects within this site. "//evil.com" and "/\evil.com" look relative but browsers open
 * another site, so resolve the value and compare origins instead of checking its first characters.
 */
const safeNext = (next: string | null) => {
  if (!next || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : "/";
  } catch {
    return "/";
  }
};

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useAuthStore((s) => s.setSession);
  const [unverified, setUnverified] = useState<string | null>(null);

  useEffect(() => {
    const v = params.get("verified");
    if (v === "1") toast.success("Имэйл баталгаажлаа. Одоо нэвтэрнэ үү.");
    if (v === "0") toast.error("Баталгаажуулах холбоос хүчингүй эсвэл хугацаа дууссан байна.");
  }, [params]);

  const resend = async () => {
    await api.post("/auth/resend-verification", { email: unverified }).catch(() => {});
    toast.success("Баталгаажуулах имэйл дахин илгээлээ");
  };

  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Нэвтрэх</h1>
      <p className="mb-6 text-sm text-gray-500">Neo Mall бүртгэлээрээ нэвтэрнэ үү</p>
      <GoogleButton onDone={() => router.replace(safeNext(params.get("next")))} divider="эсвэл имэйлээр" />
      <Formik
        initialValues={{ email: params.get("email") ?? "", password: "" }}
        validationSchema={Yup.object({ email, password: Yup.string().required("Нууц үг оруулна уу") })}
        onSubmit={async (values) => {
          setUnverified(null);
          try {
            const { data } = await api.post("/auth/sign-in", values);
            setSession(data.accessToken, data.user);
            toast.success("Амжилттай нэвтэрлээ");
            router.replace(safeNext(params.get("next")));
          } catch (e) {
            if (axios.isAxiosError(e) && e.response?.status === 403) setUnverified(values.email);
            toast.error(errorMessage(e, "Нэвтэрч чадсангүй"));
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <Field name="email" label="Имэйл" type="email" autoComplete="email" />
            <Field name="password" label="Нууц үг" type="password" autoComplete="current-password" />
            <div className="text-right">
              <Link href="/forgot-password" className="text-sm text-primary-ink hover:underline">
                Нууц үгээ мартсан?
              </Link>
            </div>
            {unverified && (
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Имэйл хаяг баталгаажаагүй байна.{" "}
                <button type="button" onClick={resend} className="font-medium underline">
                  Дахин илгээх
                </button>
              </p>
            )}
            <SubmitButton loading={isSubmitting}>Нэвтрэх</SubmitButton>
          </Form>
        )}
      </Formik>
      <p className="mt-6 text-center text-sm text-gray-600">
        Бүртгэлгүй юу?{" "}
        <Link href="/signup" className="font-medium text-primary-ink hover:underline">
          Бүртгүүлэх
        </Link>
      </p>
    </>
  );
}

export default function SignInPage() {
  return (
    <Suspense>
      <SignInForm />
    </Suspense>
  );
}
