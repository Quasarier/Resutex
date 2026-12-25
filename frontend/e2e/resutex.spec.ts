import { expect, test } from '@playwright/test';

test.describe('Resutex full-stack end-to-end journey', () => {
  test('register, edit, persist, switch template, compile PDF, export JSON, ATS check, and AI degraded mode', async ({
    page,
  }) => {
    const uniqueEmail = `e2e_${Date.now()}@example.com`;

    // 1. Register new user
    await page.goto('/register');
    await page.locator('#register-name').fill('E2E Ada Lovelace');
    await page.locator('#register-email').fill(uniqueEmail);
    await page.locator('#register-password').fill('SecurePass123!');
    await page.locator('#register-confirm-password').fill('SecurePass123!');
    await page.getByRole('button', { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Create resume from dashboard
    await page.getByRole('button', { name: /New Resume/i }).first().click();
    await page.locator('#create-resume-title').fill('Playwright Verified CV');
    await page.getByRole('button', { name: /^Create resume$/i }).click();
    await expect(page).toHaveURL(/\/resumes\/[0-9a-f-]+/i);

    // 3. Edit Personal Info fields and wait for autosave revision bump
    await page.locator('#pi-fullName').fill('Ada Lovelace');
    await page.locator('#pi-email').fill('ada.e2e@example.com');
    await expect(page.getByText(/Rev 2/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Saved/i)).toBeVisible({ timeout: 10_000 });

    // 4. Reload and verify PostgreSQL persistence
    await page.reload();
    await expect(page.locator('#pi-fullName')).toHaveValue('Ada Lovelace');
    await expect(page.locator('#pi-email')).toHaveValue('ada.e2e@example.com');

    // 5. Switch to Summary section and enter real content
    await page.getByRole('button', { name: 'Summary', exact: true }).click();
    await page
      .locator('#summary-text')
      .fill('Backend engineer focused on Python, FastAPI, PostgreSQL, and Docker systems.');
    await expect(page.getByText(/Rev 3/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Saved/i)).toBeVisible({ timeout: 10_000 });

    // 6. Open Design tab & Template Gallery
    await page.getByRole('tab', { name: /^Design$/i }).click();
    await expect(page.getByText(/Typography/i).first()).toBeVisible();

    // 7. Compile and preview authoritative XeLaTeX PDF via PDF.js
    await page.getByRole('tab', { name: /Compiled PDF/i }).click();
    const compileBtn = page
      .getByRole('button', { name: /Compile PDF|Refresh PDF|Generate PDF/i })
      .first();
    await expect(compileBtn).toBeVisible({ timeout: 10_000 });
    await compileBtn.click();
    await expect(page.getByText('1 / 1')).toBeVisible({ timeout: 45_000 });

    // 8. Export JSON triggers download
    await page.getByRole('button', { name: /^Export$/i }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Export JSON/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.json$/i);

    // 9. Run ATS Check with a JD against the compiled PDF
    await page.getByRole('tab', { name: /ATS Check/i }).click();
    await page
      .getByLabel(/Optional Job Description Comparison/i)
      .fill('Seeking Python and FastAPI engineer familiar with PostgreSQL and Terraform.');
    await page.getByRole('button', { name: /Run ATS Check/i }).click();
    await expect(page.getByText(/Current PDF analyzed/i)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText('python', { exact: true }).first()).toBeVisible();

    // 10. Open AI Assistant and confirm graceful degraded mode does not disrupt editor
    await page.getByRole('tab', { name: /AI Assistant/i }).click();
    await expect(page.getByText(/AI assistant is currently unavailable/i)).toBeVisible();
    await expect(page.getByRole('tab', { name: /^Content$/i })).toBeEnabled();
  });
});
