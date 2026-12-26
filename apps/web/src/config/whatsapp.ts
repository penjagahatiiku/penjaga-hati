/**
 * WhatsApp Contact Numbers Configuration
 * 
 * Target phone numbers should be in international format without '+' or spaces.
 * Example: '6281234567890' (Indonesia country code: 62)
 */
export const WHATSAPP_CONTACTS = {
  // List of Customer Service / Admin numbers that receive notification when a user orders a service
  CS_NUMBERS: [
    "628112889959",
    "628112889959"
  ],
  
  // Owner number for payout approvals or analytical updates
  OWNER_NUMBER: "628112889959",
  
  // CS display contact (used for user support links in dashboard)
  CS_DEFAULT_DISPLAY: "CS Penjaga Hati"
};

/** Tautan WhatsApp admin dengan pesan awal, satu sumber nomor. */
export function waAdminHref(message: string): string {
  return `https://wa.me/${WHATSAPP_CONTACTS.CS_NUMBERS[0]}?text=${encodeURIComponent(message)}`;
}
