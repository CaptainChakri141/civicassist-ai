import { test, expect } from '@playwright/test';

test('CivicAssist AI V2.0 three-service user flow', async ({ page }) => {
  await page.goto('/');

  // 1. Homepage shows 3 primary services in Telugu
  await expect(page.getByText('నమస్కారం! మీకు ఏ సహాయం కావాలి?')).toBeVisible();
  await expect(page.getByText('ప్రభుత్వ & సంక్షేమ పథకాలు').first()).toBeVisible();
  await expect(page.getByText('విద్యా సహాయం').first()).toBeVisible();
  await expect(page.getByText('స్థానిక భాషా AI సహాయకుడు').first()).toBeVisible();

  // 2. Switch to English & back
  await page.getByRole('button', { name: 'EN' }).click();
  await expect(page.getByText('Welcome to CivicAssist AI')).toBeVisible();
  await page.getByRole('button', { name: 'తెలుగు' }).click();

  // 3. Browse Government & Welfare Schemes
  await page.goto('/#/schemes');
  await expect(page.getByText('పి.ఎం. కిసాన్ సమ్మాన్ నిధి')).toBeVisible();

  // 4. Browse Educational Assistance
  await page.goto('/#/education');
  await expect(
    page.getByText('ఆంధ్రప్రదేశ్ పోస్ట్-మెట్రిక్ స్కాలర్‌షిప్ – RTF (ట్యూషన్ ఫీజు రీయింబర్స్‌మెంట్)')
  ).toBeVisible();

  // 5. Ask AI Assistant & upload text notice
  await page.goto('/#/assistant');
  await page.getByText('రైతులకు ఏ ప్రభుత్వ పథకాలు ఉన్నాయి?').click();
  await expect(page.getByText('పి.ఎం. కిసాన్ సమ్మాన్ నిధి')).toBeVisible();
});
