// QPay's error keys with their Mongolian text, generated from the "error_message" sheet of QPay's spec
// "2026.3.17 V2 API with Ebarimt 3.0". Fixed there: a tab in AUTHENTICATION_FAILED and the missing "буруу"
// in CUSTOMER_REGISTER_INVALID, and the HTTP-level keys (VALIDATION_ERROR…) lose their "… үед гарах алдаа" ending
// so they read as messages. PAYMENT_SETTLED comes from the spec's refund examples.
export const qpayErrorText: Record<string, string> = {
  ACCOUNT_BANK_DUPLICATED: "Банкны данс давхацсан байна",
  ACCOUNT_SELECTION_INVALID: "Дансны сонголт буруу",
  AUTHENTICATION_FAILED: "Нэвтрэх нэр, нууц үг буруу",
  BANK_ACCOUNT_NOTFOUND: "Банкны данс олдсонгүй",
  BANK_MCC_ALREADY_ADDED: "Банкны MCC кодыг нэмчихсэн байна",
  BANK_MCC_NOT_FOUND: "Банкны MCC код олдсонгүй",
  CARD_TERMINAL_NOTFOUND: "Картын терминал бүртгэлгүй байна",
  CLIENT_NOTFOUND: "Клиентийн бүртгэл олдсонгүй",
  CLIENT_USERNAME_DUPLICATED: "Клиентийн хэрэглэгчийн нэр давхацсан",
  CUSTOMER_DUPLICATE: "Харилцагчийн регистрийн дугаар давхацсан байна!",
  CUSTOMER_NOTFOUND: "Харилцагч бүртгэгдээгүй байна!",
  CUSTOMER_REGISTER_INVALID: "Харилцагчийн регистрийн дугаар буруу байна!",
  EBARIMT_CANCEL_NOTSUPPERDED: "qPay үйлчилгээ и-баримтыг цуцлах боломжгүй байна.",
  EBARIMT_NOT_REGISTERED: "и-Баримт үүсээгүй байна.",
  EBARIMT_QR_CODE_INVALID: "Төлбөр хүлээн авагчийн илгээсэн и-баримт-ын QR код буруу байна.",
  FORBIDDEN_ERROR: "Хандах эрх хүрээгүй",
  INFORM_NOTFOUND: "Мэдэгдэлийн хаяг олдсонгүй",
  INPUT_CODE_REGISTERED: "Input code бүртгэгдсэн байна",
  INPUT_NOTFOUND: "Input олдсонгүй",
  INTERNAL_ERROR: "Системийн дотоод алдаа",
  INVALID_AMOUNT: "Үнийн дүн буруу",
  INVALID_OBJECT_TYPE: "object_type буруу",
  INVOICE_ALREADY_CANCELED: "Нэхэмжлэл цуцлагдсан байна",
  INVOICE_CODE_INVALID: "Нэхэмжлэлийн код буруу",
  INVOICE_CODE_REGISTERED: "Нэхэмжлэлийн код бүртгэгдсэн байна",
  INVOICE_LINE_REQUIRED: "Нэхэмжлэлийн мөр шаардлагатай",
  INVOICE_NOTFOUND: "Нэхэмжлэл олдсонгүй",
  INVOICE_PAID: "Нэхэмжлэл төлөгдсөн",
  INVOICE_RECEIVER_DATA_ADDRESS_REQUIRED: "Нэхэмжлэл хүлээн авагчийн хаягийн мэдээлэл шаардлагатай",
  INVOICE_RECEIVER_DATA_EMAIL_REQUIRED: "Нэхэмжлэл хүлээн авагчийн имэйл хаяг шаардлагатай",
  INVOICE_RECEIVER_DATA_PHONE_REQUIRED: "Нэхэмжлэл хүлээн авагчийн утасны дугаар шаардлагатай",
  INVOICE_RECEIVER_DATA_REQUIRED: "Нэхэмжлэл хүлээн авагчийн мэдээлэл шаардлагатай",
  MAX_AMOUNT_ERR: "Үнийн дүн хэт их байна",
  MCC_NOTFOUND: "MCC код олдсонгүй",
  MERCHANT_ALREADY_REGISTERED: "Мерчантын бүртгэл давхацсан",
  MERCHANT_INACTIVE: "Мерчант идэвхигүй",
  MERCHANT_NOTFOUND: "Мерчант бүртгэлгүй байна",
  MIN_AMOUNT_ERR: "Үнийн дүн хэт бага байна",
  NOT_FOUND_ERROR: "Мэдээлэл олдоогүй",
  NO_CREDENDIALS: "Хандах эрхгүй байна. Нэвтрэнэ үү.",
  OBJECT_DATA_ERROR: "object_data алдаа",
  P2P_TERMINAL_NOTFOUND: "P2P терминал бүртгэлгүй байна",
  PAYMENT_ALREADY_CANCELED: "Төлбөр цуцлагдсан байна",
  PAYMENT_NOTFOUND: "Төлбөр олдсонгүй",
  PAYMENT_NOT_PAID: "Төлбөр төлөлт хийгдээгүй байна",
  PAYMENT_SETTLED: "Гүйлгээний хаалт хийгдсэн тул буцаах боломжгүй",
  PERMISSION_DENIED: "Хандах эрх хүрэхгүй байна",
  QRACCOUNT_INACTIVE: "QR данс идэвхигүй",
  QRACCOUNT_NOTFOUND: "QR данс олдсонгүй",
  QRCODE_NOTFOUND: "QR код олдсонгүй",
  QRCODE_USED: "QR код ашиглагдаж байна",
  SENDER_BRANCH_DATA_REQUIRED: "Илгээгчийн салбарын мэдээлэл шаардлагатай",
  TAX_LINE_REQUIRED: "Татварын мөр шаардлагатай",
  TAX_PRODUCT_CODE_REQUIRED: "Татварын бүтээгдэхүүний код шаардлагатай",
  TRANSACTION_NOT_APPROVED: "Гүйлгээний мөр зөвшөөрөгдөөгүй байна",
  TRANSACTION_REQUIRED: "Гүйлгээний мөр шаардлагатай байна",
  UNAUTHORIZED_ERROR: "Нэвтрэлгүй дуудсан",
  UNIQUE_ERROR: "Бүртгэлийн мэдээлэл давхацсан",
  VALIDATION_ERROR: "Параметр буруу илгээсэн",
};

/** QPay error bodies look like {"error": "INVOICE_CODE_INVALID", "message": "..."}; some are the bare key. */
const errorKey = (body: unknown): string | undefined => {
  const raw =
    typeof body === "string"
      ? body
      : body && typeof body === "object"
        ? ((body as { error?: unknown; message?: unknown }).error ?? (body as { message?: unknown }).message)
        : undefined;
  const key = typeof raw === "string" ? raw.trim() : "";
  return /^[A-Z0-9_]+$/.test(key) ? key : undefined;
};

/** "Нэхэмжлэлийн код буруу (INVOICE_CODE_INVALID)" for a QPay error body; the bare key if QPay's list lacks it. */
export const describeQpayError = (body: unknown): string | undefined => {
  const key = errorKey(body);
  if (!key) return undefined;
  const text = qpayErrorText[key];
  return text ? `${text} (${key})` : key;
};
