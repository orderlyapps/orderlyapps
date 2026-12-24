export function sanitizeMessagePhoneNumber(phoneNumber: string): string {
  return phoneNumber.replace(/[^\d+]/g, "");
}

export function smsUriWithBody(
  phoneNumber: string | undefined,
  body: string,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
): string {
  const sanitized = phoneNumber ? sanitizeMessagePhoneNumber(phoneNumber) : "";
  const separator = /iPad|iPhone|iPod/.test(userAgent) ? "&" : "?";
  return `sms:${sanitized}${separator}body=${encodeURIComponent(body)}`;
}
