import { expect, test, type Page } from 'playwright/test';

test.describe.configure({ timeout: 90_000 });

/** Uzbek Latin letters o‘ and g‘ appear in most Uzbek sentences and in no English text. */
async function uzbekText(page: Page): Promise<string[]> {
  const text = await page.locator('main').innerText();
  return text.split('\n').filter((line) => /[og]‘/i.test(line));
}

test('runs the doctor and patient loop in English and switches back to Uzbek', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Home treatment and rehab exercise in one loop');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await uzbekText(page)).toEqual([]);

  await page.getByRole('button', { name: 'Enter as doctor' }).click();
  await page.getByRole('button', { name: 'Assign plan' }).click();
  await expect(page.getByRole('heading', { name: 'Assigned plan' })).toBeVisible();
  expect(await uzbekText(page)).toEqual([]);

  await page.getByRole('button', { name: /View as patient/ }).click();
  await page.getByText('Could not take it', { exact: true }).click();
  await page.getByLabel('Why could you not take it?').selectOption('out_of_supply');
  await page.getByRole('button', { name: 'Send reason' }).click();
  await expect(page.getByText('Could not take it · Ran out of medicine')).toBeVisible();
  await page.getByLabel('Systolic').fill('185');
  await page.getByLabel('Diastolic').fill('112');
  await expect(page.getByText(/Above the high limit/)).toBeVisible();
  await page.getByRole('button', { name: 'Send record' }).click();
  await expect(page.getByText('185/112 mmHg', { exact: true })).toBeVisible();
  expect(await uzbekText(page)).toEqual([]);

  await page.getByRole('button', { name: /View as doctor/ }).click();
  await expect(page.getByRole('article', { name: 'Ran out of medicine' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Blood pressure reached the plan limit' })).toBeVisible();

  await page.getByRole('button', { name: 'O‘zbekchaga o‘tish' }).click();
  await expect(page.getByRole('heading', { name: 'Biriktirilgan reja' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uz');
});
