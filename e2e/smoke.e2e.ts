import { expect, test } from './fixtures'

/** No section on screen failed to load ("Ocurrió un error · Reintentar"). */
async function expectNoSectionErrors(page: import('@playwright/test').Page) {
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('button', { name: 'Reintentar' })).toHaveCount(0)
}

test('Inicio loads after connecting with the key', async ({ page, copyApi }) => {
  await page.goto('/')
  // No stored key: the setup screen.
  await expect(page).toHaveURL(/\/setup$/)
  await page.getByLabel('API Key', { exact: true }).fill(copyApi.key)
  await page.getByRole('button', { name: 'Conectar' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { name: 'Inicio', level: 1 })).toBeAttached()
  await expect(page.getByRole('heading', { name: 'Movimientos recientes' })).toBeVisible()
  await expectNoSectionErrors(page)
})

test('Mis productos lists the accounts and cards', async ({ page, signedIn }) => {
  void signedIn
  await page.goto('/ajustes')
  const products = page.getByRole('region', { name: 'Mis productos' })
  await expect(products).toBeVisible()
  await expect(products.getByRole('listitem').first()).toBeVisible()
  await expectNoSectionErrors(page)
})

test('registering an expense shows it in Gastos', async ({ page, signedIn }) => {
  void signedIn
  const note = `E2E smoke ${Date.now()}`
  await page.goto('/')
  await page.getByRole('button', { name: 'Registrar gasto' }).first().click()

  const dialog = page.getByRole('dialog', { name: 'Registrar movimiento' })
  await expect(dialog).toBeVisible()
  await dialog.getByLabel('Monto').fill('12.345')
  await dialog.getByText('Alimentación', { exact: true }).click()
  await dialog.getByLabel(/^Nota/).fill(note)
  await dialog.getByRole('button', { name: 'Guardar' }).click()

  await expect(page.getByText('Movimiento guardado')).toBeVisible()
  await expect(dialog).toBeHidden()

  await page.goto('/gastos')
  await expect(page.getByText(note)).toBeVisible()
  await expectNoSectionErrors(page)
})
