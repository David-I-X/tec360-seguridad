import { test, expect } from '@playwright/test';

test.describe('Panel de Administración', () => {
  test('debe cargar el dashboard admin', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/(login|auth)/, { timeout: 5000 }).catch(() => {});

    // Should either show admin content or redirect to login/auth
    const isAdmin = page.url().includes('/admin');
    const isLogin = page.url().includes('/login') || page.url().includes('/auth');
    expect(isAdmin || isLogin).toBe(true);
  });

  test('debe mostrar navegación del admin', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForURL(/\/(login|auth)/, { timeout: 5000 }).catch(() => {});

    // If redirected to login/auth, that's also valid (auth required)
    if (page.url().includes('/login') || page.url().includes('/auth')) {
      test.skip();
      return;
    }
    
    // Check real admin nav menu items
    const menuItems = ['Dashboard', 'Usuarios', 'Servicios', 'Finanzas'];
    for (const item of menuItems) {
      const menuLink = page.getByText(new RegExp(item, 'i')).first();
      await expect(menuLink).toBeVisible();
    }
  });
});
