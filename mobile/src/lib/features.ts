/**
 * Features that are built but switched off for now. The code stays in place so a feature can come back by
 * flipping its flag; nothing that is switched off shows on any screen.
 */

/** Saving chapters (text and chanting) on the phone, the Downloads screen and every "save offline" control. */
export const OFFLINE_DOWNLOADS = false;

/**
 * Share-card colours and frames marked `premium` (components/shareStyles.ts). True while everything is free;
 * set it from the purchase state once a paid plan exists and those styles lock themselves.
 */
export const PREMIUM_UNLOCKED = true;

/** Gujarati meaning on the verse, Home, Explore and search. It is still offered when sharing a verse. */
export const GUJARATI_MEANING = false;
