/** A conversation with the store. The phone is Brazilian, without the 55. */
export const whatsappAddress = (phone: string, message?: string): string =>
  `https://wa.me/55${phone}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
