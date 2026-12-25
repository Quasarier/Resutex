import fs from 'node:fs';
import { expect, test } from '@playwright/test';

test.describe('Phase 10 — Production Acceptance Journey', () => {
  test('full deployed journey with zero console/page errors and mobile responsiveness', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    const email = `prod_accept_${Date.now()}@example.com`;
    const password = 'ProdAcceptPassword1!';

    // 1. Register a new account
    await page.goto('/register');
    await page.locator('#register-name').fill('Grace Hopper');
    await page.locator('#register-email').fill(email);
    await page.locator('#register-password').fill(password);
    await page.locator('#register-confirm-password').fill(password);
    await page.getByRole('button', { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Logout, log back in, and create a resume
    await page.getByRole('button', { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.locator('#login-email').fill(email);
    await page.locator('#login-password').fill(password);
    await page.getByRole('button', { name: /^Sign in$/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole('button', { name: /New Resume/i }).first().click();
    await page.locator('#create-resume-title').fill('Production Release CV');
    await page.getByRole('button', { name: /^Create resume$/i }).click();
    await expect(page).toHaveURL(/\/resumes\/[0-9a-f-]+/i);

    // 3. Edit sections and verify autosave + reload session refresh
    await page.locator('#pi-fullName').fill('Grace Hopper');
    await page.locator('#pi-email').fill('grace@example.com');
    await expect(page.getByText(/Rev 2/i)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Saved/i)).toBeVisible({ timeout: 10_000 });

    await page.reload();
    await expect(page.locator('#pi-fullName')).toHaveValue('Grace Hopper');

    await page.getByRole('button', { name: 'Summary', exact: true }).click();
    await page
      .locator('#summary-text')
      .fill('Systems engineer experienced in Python, FastAPI, PostgreSQL, Docker, and compilers.');
    await expect(page.getByText(/Rev 3/i)).toBeVisible({ timeout: 10_000 });

    // 4. Switch template via Design tab / Template Gallery
    await page.getByRole('tab', { name: /^Design$/i }).click();
    await page.getByRole('button', { name: 'Browse Templates' }).click();
    await expect(page.getByText('Template Gallery')).toBeVisible();
    const modernCard = page
      .locator('div.flex.flex-col.justify-between')
      .filter({ has: page.getByRole('heading', { name: 'Modern', exact: true }) });
    await modernCard.getByRole('button', { name: /^Preview$/i }).click();
    await expect(page.getByText('Preview — Modern')).toBeVisible();
    await page.getByRole('button', { name: /Apply Modern/i }).click();
    await expect(page.getByRole('heading', { name: 'Modern', exact: true })).toBeVisible();
    await expect(page.getByText(/Rev 4/i)).toBeVisible({ timeout: 10_000 });

    // 5. Compile and view real XeLaTeX PDF via PDF.js
    await page.getByRole('tab', { name: /Compiled PDF/i }).click();
    const compileBtn = page
      .getByRole('button', { name: /Compile PDF|Refresh PDF|Generate PDF/i })
      .first();
    await expect(compileBtn).toBeVisible({ timeout: 10_000 });
    await compileBtn.click();
    await expect(page.getByText('1 / 1')).toBeVisible({ timeout: 45_000 });

    // 6. Download the compiled PDF and verify %PDF- header
    const pdfDownloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /^PDF$/i }).click();
    const pdfDownload = await pdfDownloadPromise;
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/i);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfHeader = fs.readFileSync(pdfPath!).subarray(0, 5).toString('ascii');
    expect(pdfHeader).toBe('%PDF-');

    // 7. Export JSON and open Import JSON dialog to verify schema preview
    await page.getByRole('button', { name: /^Export$/i }).click();
    const jsonDownloadPromise = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: /Export JSON/i }).click();
    const jsonDownload = await jsonDownloadPromise;
    expect(jsonDownload.suggestedFilename()).toMatch(/\.json$/i);
    const jsonPath = await jsonDownload.path();
    expect(jsonPath).toBeTruthy();
    const parsedExport = JSON.parse(fs.readFileSync(jsonPath!, 'utf-8')) as {
      schemaVersion: string;
    };
    expect(parsedExport.schemaVersion).toBe('1.0.0');

    // 8. Run ATS analysis against the compiled PDF
    await page.getByRole('tab', { name: /ATS Check/i }).click();
    await page
      .getByLabel(/Optional Job Description Comparison/i)
      .fill('Hiring Python and FastAPI engineer with PostgreSQL, Docker, and Kubernetes.');
    await page.getByRole('button', { name: /Run ATS Check/i }).click();
    await expect(page.getByText(/Current PDF analyzed/i)).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText('python', { exact: true }).first()).toBeVisible();

    // 8b. Import the exported JSON round-trip and replace current revision -> Rev 5
    await page.getByRole('button', { name: /^Export$/i }).click();
    await page.getByRole('menuitem', { name: /Import JSON/i }).click();
    await page.getByLabel('Upload resume JSON file').setInputFiles(jsonPath!);
    await expect(page.getByText('Ready to import')).toBeVisible();
    await page.getByRole('button', { name: /Replace current/i }).click();
    await expect(page.getByText('Schema v1.0.0 · Rev 5')).toBeVisible({ timeout: 10_000 });

    // 9. AI Assistant graceful degraded mode (zero credentials configured)
    await page.getByRole('tab', { name: /AI Assistant/i }).click();
    await expect(page.getByText(/AI assistant is currently unavailable/i)).toBeVisible();

    // 14. Responsive mobile viewport check (390x844)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('tab', { name: /^Content$/i }).click();
    await expect(page.getByRole('button', { name: /^Preview$/i })).toBeVisible();
    await page.getByRole('button', { name: /^Preview$/i }).click();
    await expect(page.getByRole('region', { name: /Resume preview panel/i })).toBeVisible();

    // 11. Logout cleanly
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);

    expect(pageErrors, `Unexpected page errors: ${pageErrors.join('; ')}`).toEqual([]);
    expect(consoleErrors, `Unexpected console errors: ${consoleErrors.join('; ')}`).toEqual([]);
  });
});
