import { test, expect } from '@playwright/test';

test('mit Notch: keine Lücke über der ersten Position, Fokus-Zeile beschriftet', async ({ page }) => {
  await page.goto('./');
  // Notch simulieren (Chromium kennt keine safe-area)
  await page.evaluate(() => document.documentElement.style.setProperty('--safe-top', '47px'));
  await page.getByRole('button', { name: 'Neue Produktion' }).click();
  await page.getByLabel('Name').fill('Pippi');
  await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.getByRole('heading', { name: 'Pippi' }).click();
  await page.getByRole('link', { name: 'Positionen anlegen' }).click();
  await page.getByLabel('Neue Position').fill('1. Rang');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByText('0 Geräte')).toBeVisible();
  await page.getByRole('link', { name: 'Zurück' }).click();
  await page.getByRole('link', { name: 'Mehrere anlegen' }).click();
  await page.getByLabel('Anzahl').fill('2');
  await page.getByRole('button', { name: 'Anlegen' }).click();
  await page.evaluate(() => document.documentElement.style.setProperty('--safe-top', '47px'));

  const toolbar = await page.locator('.toolbar').boundingBox();
  const heading = await page.getByRole('heading', { name: '1. Rang' }).boundingBox();
  expect(heading!.y - (toolbar!.y + toolbar!.height)).toBeLessThan(30);

  await expect(page.locator('.fx-focus').first()).toHaveText('Fokus: –');

  // Alle Tasten der Leiste vollständig sichtbar, nichts abgeschnitten
  const width = page.viewportSize()!.width;
  for (const el of await page.locator('.toolbar > *').all()) {
    const box = (await el.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }
});
