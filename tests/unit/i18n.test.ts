import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { english } from '../../src/lib/i18n/en';
import { parseLanguage, translate } from '../../src/lib/i18n/translate';

const placeholders = (text: string) => [...text.matchAll(/\{\d\}/g)].map(([match]) => match).sort();

/** Every literal passed to `t()`, with `${…}` written as `{0}`, `{1}`… */
function interfaceText(): string[] {
  const found = new Set<string>();
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(join('src', file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === 't') {
        const [argument] = node.arguments;
        if (ts.isStringLiteralLike(argument)) found.add(argument.text.trim());
        if (ts.isTemplateExpression(argument)) {
          found.add((argument.head.text + argument.templateSpans.map((span, index) => `{${index}}${span.literal.text}`).join('')).trim());
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return [...found];
}

describe('English interface', () => {
  it('has an entry for every Uzbek interface string', () => {
    const sameInBoth = /^(?:[\s{}\d/·.:]|ShifoHalqa|Telegram(?: Mini App)?|Demo|Android|Supabase Auth|Kuala Lumpur|mmHg|MB|s|\/bugun|\/holat)*$/;
    expect(interfaceText().filter((text) => !Object.hasOwn(english, text) && !sameInBoth.test(text) && text !== '{0}/{1} mm sim. ust.')).toEqual([]);
  });

  it('keeps every value of a sentence', () => {
    for (const [source, output] of Object.entries(english)) expect(placeholders(output), source).toEqual(placeholders(source));
  });

  it('translates sentences with values, nested labels and outer spaces', () => {
    expect(translate('en', 'Bemor 3 kundan beri javob bermayapti')).toBe('No answer from the patient for 3 days');
    expect(translate('en', 'Icha olmadim · Dori tugadi')).toBe('Could not take it · Ran out of medicine');
    expect(translate('en', ' · 2 chala')).toBe(' · 2 partial');
    expect(translate('en', '150/95 mm sim. ust.')).toBe('150/95 mmHg');
  });

  it('translates lowercase labels and joined rule notes inside a sentence', () => {
    expect(translate('en', 'Mashq rejasi: o‘tirib-turish (5 takror), hali qayd yo‘q.')).toBe('Exercise plan: sit-to-stand (5 reps), no records yet.');
    expect(translate('en', 'O‘tirib-turish: gavda og‘ishi 12°; tez sur’at (1.1 s/sikl) (texnika 70/100).'))
      .toBe('Sit-to-stand: trunk lean 12°; fast pace (1.1 s per rep) (technique 70/100).');
  });

  it('leaves Uzbek, patient text and drug names alone', () => {
    expect(translate('uz', 'Dori tugadi')).toBe('Dori tugadi');
    expect(translate('en', 'Namuna dori')).toBe('Namuna dori');
    expect(translate('en', 'kechadan beri boshim og‘riyapti')).toBe('kechadan beri boshim og‘riyapti');
    expect(translate('en', 'constructor')).toBe('constructor');
    expect(parseLanguage('en')).toBe('en');
    expect(parseLanguage('de')).toBe('uz');
  });
});
