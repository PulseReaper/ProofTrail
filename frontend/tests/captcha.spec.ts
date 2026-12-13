import { expect, test, type Page, type APIRequestContext } from '@playwright/test'

const API_URL = 'http://127.0.0.1:3017'

async function solvedPayload(page: Page): Promise<string> {
  const input = page.locator('input[name="altcha"]')
  await expect(input).toHaveValue(/.{100,}/, { timeout: 30_000 })
  await expect(page.getByText('Security check complete. This token is valid for one sign-in attempt.')).toBeVisible()
  return input.inputValue()
}

async function expectPythonVerification(request: APIRequestContext, payload: string) {
  const response = await request.post(`${API_URL}/verify`, { data: { payload } })
  expect(response.ok()).toBe(true)
  const result = await response.json()
  expect(result).toMatchObject({
    verified: true,
    expired: false,
    invalidSignature: false,
    invalidSolution: false,
    error: null,
  })
}

test('a real browser solution is accepted by the Python verifier', async ({ page, request }) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.goto('/login')

  const payload = await solvedPayload(page)
  await expectPythonVerification(request, payload)
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled()
  expect(pageErrors).toEqual([])
})

test('refresh replaces a solved payload with a fresh valid challenge', async ({ page, request }) => {
  await page.goto('/login')
  const firstPayload = await solvedPayload(page)

  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(page.locator('input[name="altcha"]')).not.toHaveValue(firstPayload)
  const refreshedPayload = await solvedPayload(page)

  expect(refreshedPayload).not.toBe(firstPayload)
  await expectPythonVerification(request, refreshedPayload)
})

test('a failed challenge can be refreshed without reloading the page', async ({ page, request }) => {
  const blockChallenge = (route: import('@playwright/test').Route) => route.abort('failed')
  await page.route('**/auth/captcha/challenge', blockChallenge)
  await page.goto('/login')
  await expect(page.getByText('The challenge could not load. Refresh it and try again.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeDisabled()

  await page.unroute('**/auth/captcha/challenge', blockChallenge)
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  const payload = await solvedPayload(page)

  await expectPythonVerification(request, payload)
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled()
})
