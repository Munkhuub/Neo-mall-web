import * as Yup from "yup";

export const phone = Yup.string()
  .trim()
  .matches(/^(\+?976)?[0-9]{8}$/, "Утасны дугаар 8 оронтой байна")
  .required("Утасны дугаар оруулна уу");
export const email = Yup.string().trim().email("Имэйл буруу байна").required("Имэйл оруулна уу");
export const password = Yup.string().min(8, "Нууц үг хамгийн багадаа 8 тэмдэгт").max(72).required("Нууц үг оруулна уу");
