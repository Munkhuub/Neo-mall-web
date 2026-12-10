"use client";

import Link from "next/link";
import { useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { api, errorMessage } from "@/lib/api";
import { email } from "@/lib/validation";

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Нууц үг сэргээх</h1>
      {sent ? (
        <p className="mt-4 text-sm text-gray-600">
          Хэрэв энэ имэйлээр бүртгэл байгаа бол сэргээх холбоос илгээлээ. Холбоос 15 минутын дотор хүчинтэй.
        </p>
      ) : (
        <>
          <p className="mb-6 text-sm text-gray-500">Бүртгэлтэй имэйлээ оруулна уу</p>
          <Formik
            initialValues={{ email: "" }}
            validationSchema={Yup.object({ email })}
            onSubmit={async (values) => {
              try {
                await api.post("/auth/reset-password-request", values);
                setSent(true);
              } catch (e) {
                toast.error(errorMessage(e));
              }
            }}
          >
            {({ isSubmitting }) => (
              <Form className="space-y-4">
                <Field name="email" label="Имэйл" type="email" autoComplete="email" />
                <SubmitButton loading={isSubmitting}>Холбоос илгээх</SubmitButton>
              </Form>
            )}
          </Formik>
        </>
      )}
      <Link href="/signin" className="mt-6 block text-center text-sm text-primary-ink hover:underline">
        Нэвтрэх хуудас руу буцах
      </Link>
    </>
  );
}
