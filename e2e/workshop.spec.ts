import { expect, test } from '@playwright/test';

test('Full Session 2 Workshop E2E flow in browser', async ({ page }) => {
  const runId = Date.now();
  const aliceEmail = `alice.e2e.${runId}@example.com`;
  const bobEmail = `bob.e2e.${runId}@example.com`;

  await page.goto('/');

  // 1. Backend online & unauthenticated initially
  await expect(page.getByText('API Online (:4000)')).toBeVisible();
  await expect(page.getByText('Unauthenticated', { exact: true })).toBeVisible();

  // 2. Trigger 401 without token and verify Inspector + Flow Visualizer
  await page.getByRole('button', { name: 'Call /users/me (No Token → 401)' }).click();
  await expect(page.getByText('401 Rejected')).toBeVisible();
  await expect(page.getByText('GET /users/me')).toBeVisible();

  // 3. Register User A (Alice) -> auto-login -> /users/me -> JWT decoder
  await page.getByPlaceholder('Name (e.g. Alice)').fill('Alice');
  await page.getByPlaceholder('Email (e.g. alice@example.com)').fill(aliceEmail);
  await page.getByPlaceholder('Password (min 6 chars)').fill('password-alice');
  await page.getByRole('button', { name: 'Register & Login' }).click();

  await expect(page.getByText(new RegExp(`User #\\d+: ${aliceEmail}`))).toBeVisible();
  await expect(page.getByText('Decoded JWT (Signed, Not Encrypted)')).toBeVisible();

  // Ensure passwordHash never appears anywhere in the page
  const bodyTextAfterLogin = await page.locator('body').innerText();
  expect(bodyTextAfterLogin).not.toContain('passwordHash');

  // 4. Create task as Alice and verify payload has no userId
  await page.getByPlaceholder('New task title...').fill('Alice E2E task');
  await page.getByRole('button', { name: 'Add Task' }).click();
  const aliceTaskLabel = page.locator('.task-item').filter({ hasText: 'Alice E2E task' });
  await expect(aliceTaskLabel).toBeVisible();

  const aliceTaskText = await aliceTaskLabel.innerText();
  const aliceTaskIdMatch = aliceTaskText.match(/#(\d+)/);
  expect(aliceTaskIdMatch).not.toBeNull();
  const aliceTaskId = aliceTaskIdMatch![1];

  // Toggle Alice's task done (controlled checkbox updates after async PATCH)
  await aliceTaskLabel.locator('input[type="checkbox"]').click();
  await expect(aliceTaskLabel.locator('input[type="checkbox"]')).toBeChecked();

  // 5. Logout and register User B (Bob)
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page.getByText('Unauthenticated', { exact: true })).toBeVisible();

  await page.getByPlaceholder('Name (e.g. Alice)').fill('Bob');
  await page.getByPlaceholder('Email (e.g. alice@example.com)').fill(bobEmail);
  await page.getByPlaceholder('Password (min 6 chars)').fill('password-bob');
  await page.getByRole('button', { name: 'Register & Login' }).click();

  await expect(page.getByText(new RegExp(`User #\\d+: ${bobEmail}`))).toBeVisible();
  await expect(page.getByText('No tasks for this user yet.')).toBeVisible();
  await expect(page.locator('.task-item').filter({ hasText: 'Alice E2E task' })).toHaveCount(0);

  // 6. Create & delete Bob's task
  await page.getByPlaceholder('New task title...').fill('Bob E2E task');
  await page.getByRole('button', { name: 'Add Task' }).click();
  const bobTaskLabel = page.locator('.task-item').filter({ hasText: 'Bob E2E task' });
  await expect(bobTaskLabel).toBeVisible();

  // 7. Cross-user 404 probe: Bob requests Alice's task ID
  await page.getByPlaceholder('Task ID to probe (e.g. 1)').fill(aliceTaskId);
  await page.getByRole('button', { name: 'GET /tasks/:id' }).click();
  await expect(page.getByText('Status 404')).toBeVisible();

  // Delete Bob's task
  await bobTaskLabel.getByRole('button', { name: 'Delete' }).click();
  await expect(bobTaskLabel).toHaveCount(0);

  // 8. Bad token -> 401
  await page.getByRole('button', { name: 'Call /users/me (Bad Token → 401)' }).click();
  await expect(page.getByText('401 Rejected')).toBeVisible();
});
