/** Guests get a real account with a made-up address, so every feature works the same. */
export const GUEST_DOMAIN = 'guest.waw.ai.id';
export const GUEST_DAYS = 7;

export const isGuest = (email?: string | null) => !!email?.toLowerCase().endsWith(`@${GUEST_DOMAIN}`);
