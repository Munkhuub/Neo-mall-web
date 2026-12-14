"use client";

import { useField } from "formik";
import { Label } from "@/components/ui/label";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  hint?: string;
  as?: "input" | "textarea" | "select";
  children?: React.ReactNode;
};

const control =
  "w-full rounded-md border bg-white px-3 text-base outline-none sm:text-sm focus:border-primary focus:ring-2 focus:ring-primary/20 aria-[invalid=true]:border-red-500";

/** Formik-bound field with label and error message. */
export function Field({ name, label, hint, as = "input", children, className, ...rest }: Props) {
  const [field, meta] = useField(name);
  const invalid = meta.touched && !!meta.error;
  const id = `f-${name}`;
  const common = { id, ...field, value: field.value ?? "", "aria-invalid": invalid, "aria-describedby": invalid ? `${id}-err` : undefined };
  return (
    <div className={className}>
      {label && (
        <Label htmlFor={id} className="mb-1.5 block text-sm">
          {label}
        </Label>
      )}
      {as === "textarea" ? (
        <textarea {...common} rows={4} className={`${control} py-2`} placeholder={rest.placeholder} />
      ) : as === "select" ? (
        <select {...common} className={`${control} h-10`}>
          {children}
        </select>
      ) : (
        <input {...common} {...rest} className={`${control} h-10`} />
      )}
      {hint && !invalid && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      {invalid && (
        <p id={`${id}-err`} className="mt-1 text-xs text-red-600">
          {meta.error}
        </p>
      )}
    </div>
  );
}
