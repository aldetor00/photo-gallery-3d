import { CONFIG } from './config.js';
import en from './locales/en.js';
import it from './locales/it.js';

const LOCALES = { en, it };
export const t = LOCALES[CONFIG.language] ?? en;
