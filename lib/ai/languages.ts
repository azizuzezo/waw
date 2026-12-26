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

/** Sarvam Translate writes these too, but Bulbul has no voice for them yet. */
export const WRITTEN_ONLY = [
  { code: 'as-IN', name: 'Assamese', own: 'অসমীয়া' },
  { code: 'ur-IN', name: 'Urdu', own: 'اردو' },
  { code: 'ne-IN', name: 'Nepali', own: 'नेपाली' },
  { code: 'kok-IN', name: 'Konkani', own: 'कोंकणी' },
  { code: 'ks-IN', name: 'Kashmiri', own: 'کٲشُر' },
  { code: 'sd-IN', name: 'Sindhi', own: 'सिन्धी' },
  { code: 'sa-IN', name: 'Sanskrit', own: 'संस्कृतम्' },
  { code: 'sat-IN', name: 'Santali', own: 'ᱥᱟᱱᱛᱟᱲᱤ' },
  { code: 'mni-IN', name: 'Manipuri', own: 'ꯃꯤꯇꯩꯂꯣꯟ' },
  { code: 'brx-IN', name: 'Bodo', own: 'बर\'' },
  { code: 'mai-IN', name: 'Maithili', own: 'मैथिली' },
  { code: 'doi-IN', name: 'Dogri', own: 'डोगरी' },
] as const;

/** English and the 22 scheduled languages of India. */
export const LANGUAGES = [...SPOKEN, ...WRITTEN_ONLY];

/** Languages a voice message can be turned into: Dubbing also speaks Assamese. */
export const DUBBED = [...SPOKEN, WRITTEN_ONLY[0]];

const has = (list: readonly { code: string }[]) => (code: unknown): code is string => list.some((l) => l.code === code);
export const isSpoken = has(SPOKEN);
export const isLanguage = has(LANGUAGES);
export const isDubbed = has(DUBBED);
export const languageCode = (name: string): string | undefined => LANGUAGES.find((l) => l.name === name)?.code;
