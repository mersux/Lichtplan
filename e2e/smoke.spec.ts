import { test, expect } from '@playwright/test';

test('Plan anlegen, abhaken und offline weiterarbeiten', async ({ page, context }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Neue Produktion' }).click();
  await page.getByLabel('Name').fill('Faust');
  await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.getByRole('heading', { name: 'Faust' }).click();

  await page.getByRole('link', { name: 'Positionen anlegen' }).click();
  await page.getByLabel('Neue Position').fill('1. Zug');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText('0 Geräte')).toBeVisible();
  await page.getByRole('link', { name: 'Zurück' }).click();

  await page.getByRole('link', { name: 'Mehrere anlegen' }).click();
  await page.getByLabel('Anzahl').fill('3');
  await page.getByLabel('Start-Kanal').fill('11');
  await page.getByRole('button', { name: 'Anlegen' }).click();

  await expect(page.getByText('0/3 gerichtet')).toBeVisible();
  const row = page.locator('.fx', { hasText: 'K 11' });
  // Schnelles Abhaken darf nicht zoomen (iOS Doppeltipp-Zoom)
  const check = row.getByRole('button', { name: 'gerichtet' });
  expect(await check.evaluate((el) => getComputedStyle(el).touchAction)).toBe('manipulation');
  expect(await page.locator('body').evaluate((el) => getComputedStyle(el).touchAction)).toBe('manipulation');
  await check.click();
  await expect(page.getByText('1/3 gerichtet')).toBeVisible();

  // Offline: Service Worker muss aktiv sein
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('1/3 gerichtet')).toBeVisible();
  await expect(page.locator('.fx', { hasText: 'K 13' })).toBeVisible();
});
