/** Indian languages Waw reads, writes and speaks, by Sarvam language code. */
export const INDIAN_LANGUAGES = [
  { code: 'hi-IN', name: 'Hindi', own: 'हिन्दी' },
  { code: 'bn-IN', name: 'Bengali', own: 'বাংলা' },
  { code: 'ta-IN', name: 'Tamil', own: 'தமிழ்' },
  { code: 'te-IN', name: 'Telugu', own: 'తెలుగు' },
  { code: 'mr-IN', name: 'Marathi', own: 'मराठी' },
  { code: 'gu-IN', name: 'Gujarati', own: 'ગુજરાતી' },
  { code: 'kn-IN', name: 'Kannada', own: 'ಕನ್ನಡ' },
  { code: 'ml-IN', name: 'Malayalam', own: 'മലയാളം' },
  { code: 'pa-IN', name: 'Punjabi', own: 'ਪੰਜਾਬੀ' },
  { code: 'od-IN', name: 'Odia', own: 'ଓଡ଼ିଆ' },
] as const;

export const ENGLISH = { code: 'en-IN', name: 'English', own: 'English' } as const;

/** Languages with a voice. */
export const SPOKEN = [ENGLISH, ...INDIAN_LANGUAGES];

/** Sarvam Translate writes these too, but there is no voice for them yet. */
export const WRITTEN_ONLY = [
  { code: 'as-IN', name: 'Assamese' }, { code: 'ur-IN', name: 'Urdu' }, { code: 'ne-IN', name: 'Nepali' },
  { code: 'kok-IN', name: 'Konkani' }, { code: 'ks-IN', name: 'Kashmiri' }, { code: 'sd-IN', name: 'Sindhi' },
  { code: 'sa-IN', name: 'Sanskrit' }, { code: 'sat-IN', name: 'Santali' }, { code: 'mni-IN', name: 'Manipuri' },
  { code: 'brx-IN', name: 'Bodo' }, { code: 'mai-IN', name: 'Maithili' }, { code: 'doi-IN', name: 'Dogri' },
] as const;

export const isSpoken = (code: unknown): code is string => SPOKEN.some((l) => l.code === code);
export const languageCode = (name: string): string | undefined =>
  [...SPOKEN, ...WRITTEN_ONLY].find((l) => l.name === name)?.code;
