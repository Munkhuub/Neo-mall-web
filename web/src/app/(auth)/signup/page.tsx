"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { api, errorMessage } from "@/lib/api";
import { email, password, phone } from "@/lib/validation";

export default function SignUpPage() {
  const router = useRouter();
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <div className="text-center">
        <MailCheck className="mx-auto mb-4 size-12 text-primary-ink" />
        <h1 className="text-xl font-bold">Имэйлээ шалгана уу</h1>
        <p className="mt-2 text-sm text-gray-600">
          <b>{sentTo}</b> хаяг руу баталгаажуулах холбоос илгээлээ. Холбоос дээр дарж бүртгэлээ идэвхжүүлнэ үү.
        </p>
        <Link href="/signin" className="mt-6 inline-block text-sm font-medium text-primary-ink hover:underline">
          Нэвтрэх хуудас руу
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="mb-1 text-xl font-bold">Бүртгүүлэх</h1>
      <p className="mb-6 text-sm text-gray-500">Шинэ бүртгэл үүсгэх</p>
      <GoogleButton onDone={() => router.replace("/")} divider="эсвэл имэйлээр бүртгүүлэх" />
      <Formik
        initialValues={{ name: "", email: "", phoneNumber: "", password: "", confirm: "" }}
        validationSchema={Yup.object({
          name: Yup.string().max(100),
          email,
          phoneNumber: phone,
          password,
          confirm: Yup.string()
            .oneOf([Yup.ref("password")], "Нууц үг таарахгүй байна")
            .required("Нууц үгээ давтан оруулна уу"),
        })}
        onSubmit={async ({ name, email, phoneNumber, password }) => {
          const values = { name, email, phoneNumber, password };
          try {
            const { data } = await api.post<{ verificationRequired?: boolean }>("/auth/sign-up", values);
            if (data.verificationRequired === false) {
              toast.success("Бүртгэл үүслээ. Нэвтэрнэ үү.");
              router.push(`/signin?email=${encodeURIComponent(values.email)}`);
            } else {
              setSentTo(values.email);
            }
          } catch (e) {
            toast.error(errorMessage(e, "Бүртгэл үүсгэж чадсангүй"));
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <Field name="name" label="Нэр" autoComplete="name" />
            <Field name="email" label="Имэйл" type="email" autoComplete="email" />
            <Field name="phoneNumber" label="Утасны дугаар" inputMode="tel" autoComplete="tel" />
            <Field name="password" label="Нууц үг" type="password" autoComplete="new-password" hint="Хамгийн багадаа 8 тэмдэгт" />
            <Field name="confirm" label="Нууц үг давтах" type="password" autoComplete="new-password" />
            <SubmitButton loading={isSubmitting}>Бүртгүүлэх</SubmitButton>
          </Form>
        )}
      </Formik>
      <p className="mt-6 text-center text-sm text-gray-600">
        Бүртгэлтэй юу?{" "}
        <Link href="/signin" className="font-medium text-primary-ink hover:underline">
          Нэвтрэх
        </Link>
      </p>
    </>
  );
}
