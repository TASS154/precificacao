import { expect, test, type Page } from "@playwright/test";

// Pula o tour inicial e não deixa o app falar com a nuvem.
async function abrir(page: Page) {
  await page.route(/firestore\.googleapis\.com|firebaseio\.com/, (rota) => rota.abort());
  await page.addInitScript(() => localStorage.setItem("precificar.tutorialVisto", "1"));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Preço ideal" })).toBeVisible();
}

test.describe("janelas e avisos", () => {
  test("guardar produto: janela abre, o aviso fica centralizado e os botões do topo continuam", async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) < 700, "o botão do topo só existe no computador");
    await abrir(page);
    await page.getByLabel("Custo unitário").first().fill("10");
    const topo = page.locator(".topo");
    await topo.getByRole("button", { name: /Guardar produto/ }).click();
    await expect(page.getByRole("dialog", { name: /Guardar produto/ })).toBeVisible();
    await page.getByLabel("Nome do produto").fill("Caderno teste");
    await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).click();

    const aviso = page.locator(".toast");
    await expect(aviso).toBeVisible();
    for (let i = 0; i < 8; i++) {
      const caixa = await aviso.boundingBox();
      expect(caixa).not.toBeNull();
      expect(Math.abs(caixa!.x + caixa!.width / 2 - 640)).toBeLessThan(1.5);
      await page.waitForTimeout(80);
    }
    await expect(page.getByRole("dialog")).toHaveCount(0);
    for (const nome of [/Produtos/, /Simulações/, /Guardar produto/, /Menu/]) {
      await expect(topo.getByRole("button", { name: nome })).toBeVisible();
    }
  });

  test("o menu abre e fecha sem rolagem lateral", async ({ page }) => {
    await abrir(page);
    await page.getByRole("button", { name: /Menu/ }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Fechar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const largura = await page.evaluate(() => ({
      rolagem: document.documentElement.scrollWidth,
      janela: document.documentElement.clientWidth,
    }));
    expect(largura.rolagem).toBeLessThanOrEqual(largura.janela);
  });
});

test.describe("celular", () => {
  test("folha de resultado abre e fecha pela alça, e a bolha de calcular continua visível", async ({ page, viewport }) => {
    test.skip((viewport?.width ?? 0) >= 700, "só vale em tela estreita");
    await abrir(page);
    const calcular = page.locator(".bolha-metrica.acao");
    await expect(calcular).toBeVisible();
    // force: o Playwright acusa "elemento instável" nesta bolha fixa, mas a posição é constante quadro a quadro.
    await calcular.click({ force: true });
    const folha = page.locator(".resultado-coluna.folha");
    await expect(folha).toBeVisible();
    await expect(calcular).toBeVisible();
    await folha.getByRole("button", { name: "Fechar resultado" }).press("Enter");
    await expect(folha).toHaveCount(0);
    await expect(calcular).toBeVisible();
  });
});

test.describe("taxas, materiais e dados (Menu)", () => {
  test("ajustar uma taxa mostra o botão de restaurar", async ({ page }) => {
    await abrir(page);
    await page.getByRole("button", { name: /Menu/ }).first().click();
    await page.getByRole("button", { name: /Taxas dos marketplaces/ }).click();
    const campo = page.getByLabel("Comissão (%)").nth(1); // faixa de R$ 9,00 a R$ 79,99
    await campo.fill("25");
    await expect(page.getByRole("button", { name: /Restaurar todas as taxas/ })).toBeVisible();
  });

  test("exportar gera um arquivo e importar mostra o resumo", async ({ page }) => {
    await abrir(page);
    await page.getByRole("button", { name: /Menu/ }).first().click();
    await page.getByRole("button", { name: /Exportar e importar/ }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar dados" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^precificar-\d{4}-\d{2}-\d{2}\.json$/);
    const caminho = await download.path();
    await page.getByLabel("Arquivo para importar").setInputFiles(caminho);
    await expect(page.getByRole("button", { name: /Mesclar/ })).toBeVisible();
  });
});
