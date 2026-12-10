"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { api, errorMessage } from "@/lib/api";
import { password } from "@/lib/validation";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const [state, setState] = useState<{ email?: string; invalid?: string } | null>(null);

  useEffect(() => {
    api
      .get("/auth/verify-reset-password-request", { params: { token } })
      .then(({ data }) => setState({ email: data.email }))
      .catch((e) => setState({ invalid: errorMessage(e, "Холбоос хүчингүй байна") }));
  }, [token]);

  if (!state) return <Loader2 className="mx-auto size-6 animate-spin text-gray-400" />;
  if (state.invalid) {
    return (
      <>
        <h1 className="mb-2 text-xl font-bold">Холбоос хүчингүй</h1>
        <p className="text-sm text-gray-600">{state.invalid}</p>
        <Link href="/forgot-password" className="mt-6 block text-center text-sm font-medium text-primary-ink hover:underline">
          Шинэ холбоос авах
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Шинэ нууц үг</h1>
      <p className="mb-6 text-sm text-gray-500">{state.email}</p>
      <Formik
        initialValues={{ password: "", confirm: "" }}
        validationSchema={Yup.object({
          password,
          confirm: Yup.string().oneOf([Yup.ref("password")], "Нууц үг таарахгүй байна").required("Нууц үгээ давтан оруулна уу"),
        })}
        onSubmit={async (values) => {
          try {
            await api.post("/auth/reset-password", { token, password: values.password });
            toast.success("Нууц үг шинэчлэгдлээ. Нэвтэрнэ үү.");
            router.replace("/signin");
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <Field name="password" label="Шинэ нууц үг" type="password" autoComplete="new-password" />
            <Field name="confirm" label="Нууц үг давтах" type="password" autoComplete="new-password" />
            <SubmitButton loading={isSubmitting}>Хадгалах</SubmitButton>
          </Form>
        )}
      </Formik>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
