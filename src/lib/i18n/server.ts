import { cookies } from 'next/headers';
import { LANGUAGE_COOKIE, parseLanguage, translate, type Language, type Translate } from './translate';

export async function getLanguage(): Promise<Language> {
  return parseLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
}

export async function getT(): Promise<Translate> {
  const language = await getLanguage();
  return (text) => translate(language, text);
}
