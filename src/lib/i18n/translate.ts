import { english } from './en';

export type Language = 'uz' | 'en';
export type Translate = (text: string) => string;

export const LANGUAGE_COOKIE = 'shifo_lang';

export function parseLanguage(value: string | undefined): Language {
  return value === 'en' ? 'en' : 'uz';
}

type Template = { pattern: RegExp; output: string; weight: number };
let templates: Template[] | null = null;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** `{0} kundan beri` becomes a pattern, so rule text with values in it can be translated at the edge. */
function loadTemplates(): Template[] {
  templates ??= Object.entries(english)
    .filter(([source]) => /\{\d\}/.test(source))
    .map(([source, output]) => ({
      pattern: new RegExp(`^${source.split(/\{\d\}/).map(escapeRegExp).join('(.*?)')}$`, 's'),
      output,
      weight: source.replace(/\{\d\}/g, '').length,
    }))
    .sort((a, b) => b.weight - a.weight);
  return templates;
}

/** Exact entry, or the capitalised one when the label stands inside a sentence. */
function lookUp(text: string): string | undefined {
  if (Object.hasOwn(english, text)) return english[text];
  const capitalised = text[0].toUpperCase() + text.slice(1);
  if (capitalised === text || !Object.hasOwn(english, capitalised)) return undefined;
  return english[capitalised][0].toLowerCase() + english[capitalised].slice(1);
}

function toEnglish(source: string): string {
  const text = source.trim();
  if (text !== source) return text ? source.replace(text, () => toEnglish(text)) : source;
  if (!/\p{L}/u.test(text)) return text;
  const exact = lookUp(text);
  if (exact !== undefined) return exact;

  // Rule notes are joined with "; ". Split them only when every part is a known sentence.
  const notes = text.split('; ');
  if (notes.length > 1) {
    const translated = notes.map(toEnglish);
    if (translated.every((note, index) => note !== notes[index])) return translated.join('; ');
  }

  for (const template of loadTemplates()) {
    const match = template.pattern.exec(text);
    if (match) return template.output.replace(/\{(\d)\}/g, (_, index) => toEnglish(match[Number(index) + 1] ?? ''));
  }
  return text;
}

/**
 * Uzbek is the source language. Text without an English entry stays as written, which keeps
 * patient notes, drug names and doctor replies untouched.
 */
export function translate(language: Language, text: string): string {
  return language === 'en' ? toEnglish(text) : text;
}
