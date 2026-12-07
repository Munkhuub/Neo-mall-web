export const formatMnt = (amount: number) => `${amount.toLocaleString("en-US")}₮`;

/** Mongolia is UTC+8 with no DST. */
export const UB_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Start of the current day / month in Ulaanbaatar time, as UTC Date objects. */
export const ubDayStart = (date = new Date()) => {
  const local = new Date(date.getTime() + UB_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - UB_OFFSET_MS);
};
export const ubMonthStart = (date = new Date()) => {
  const local = new Date(date.getTime() + UB_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - UB_OFFSET_MS);
};
