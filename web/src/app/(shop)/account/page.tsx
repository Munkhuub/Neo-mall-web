"use client";

import { Form, Formik } from "formik";
import * as Yup from "yup";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { AccountNav } from "@/components/layout/AccountNav";
import { RequireAuth } from "@/components/common/RequireAuth";
import { api, errorMessage } from "@/lib/api";
import type { User } from "@/lib/types";
import { phone } from "@/lib/validation";
import { useAuthStore } from "@/stores/auth";

function ProfileForm() {
  const { user, setUser } = useAuthStore();
  if (!user) return null;
  return (
    <Formik
      initialValues={{ name: user.name ?? "", phoneNumber: user.phoneNumber, address: user.address ?? "" }}
      validationSchema={Yup.object({ name: Yup.string().max(100), phoneNumber: phone, address: Yup.string().max(500) })}
      onSubmit={async (values) => {
        try {
          const { data } = await api.patch<User>("/user/me", values);
          setUser(data);
          toast.success("Мэдээлэл шинэчлэгдлээ");
        } catch (e) {
          toast.error(errorMessage(e));
        }
      }}
    >
      {({ isSubmitting, dirty }) => (
        <Form className="max-w-lg space-y-4 rounded-xl border bg-white p-5">
          <div>
            <p className="text-sm text-gray-500">Имэйл</p>
            <p className="font-medium">{user.email}</p>
          </div>
          <Field name="name" label="Нэр" />
          <Field name="phoneNumber" label="Утасны дугаар" inputMode="tel" />
          <Field as="textarea" name="address" label="Хүргэлтийн хаяг" hint="Захиалга хийхэд санал болгоно" />
          <button type="submit" disabled={isSubmitting || !dirty} className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            Хадгалах
          </button>
        </Form>
      )}
    </Formik>
  );
}

export default function AccountPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Миний бүртгэл</h1>
      <AccountNav />
      <RequireAuth>
        <ProfileForm />
      </RequireAuth>
    </div>
  );
}
