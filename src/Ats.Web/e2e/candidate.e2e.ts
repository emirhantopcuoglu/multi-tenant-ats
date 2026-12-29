import { expect, test } from '@playwright/test';

test('a candidate can register and stays signed in after a reload', async ({ page }) => {
  const email = `deniz.aksoy.${Date.now()}@example.test`;

  await page.goto('/candidate/register');
  await page.getByLabel('First name').fill('Deniz');
  await page.getByLabel('Last name').fill('Aksoy');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('a-long-test-password');
  // The native box is visually hidden, so this clicks its label, as a person would.
  await page.getByText(/^I consent/).click();
  await expect(page.getByRole('checkbox', { name: /I consent/ })).toBeChecked();
  await page.getByRole('button', { name: 'Create candidate account' }).click();

  const myApplications = page.getByRole('link', { name: 'My applications' });
  await expect(myApplications).toBeVisible();

  // The access token lives in memory, so this only passes if the refresh cookie works end to end.
  await page.reload();
  await expect(myApplications).toBeVisible();
});
