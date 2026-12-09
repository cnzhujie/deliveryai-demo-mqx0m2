import { test, expect, type Page } from '@playwright/test'

const ZH_RECOMMENDED_NAMES = ['鎏金番茄鸳鸯锅', '琥珀嫩牛肉', '鲜虾滑']
const EN_RECOMMENDED_NAMES = ['Golden Tomato Dual-Flavor Pot', 'Amber Tender Beef', 'Fresh Shrimp Paste']

/** 读取首页三张推荐卡的包围盒与同排信息。 */
async function readRecommendationLayout(page: Page) {
  return page.locator('article').evaluateAll((cards) => cards.map((card) => {
    const rect = card.getBoundingClientRect()
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
  }))
}

test.describe('首页第一屏推荐菜', () => {
  test('REQ-001.1/001.2/001.3/001.6: 展示标题、提示与固定顺序的三张推荐卡', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { name: '今日推荐' })).toBeVisible()
    await expect(page.getByText('绑桌后即可点单')).toBeVisible()

    const cards = page.locator('article')
    await expect(cards).toHaveCount(3)
    await expect(cards.locator('h3')).toHaveText(ZH_RECOMMENDED_NAMES)
    await expect(cards.locator('img')).toHaveCount(3)

    for (const [index, name] of ZH_RECOMMENDED_NAMES.entries()) {
      await expect(cards.nth(index).locator('img')).toHaveAttribute('alt', name)
      await expect(cards.nth(index).getByText(name)).toBeVisible()
    }

    await expect(cards.nth(0).getByText('人气 No.1')).toBeVisible()
    await expect(cards.nth(1).getByText('主厨推荐')).toBeVisible()
    await expect(cards.nth(2).getByText('新品')).toBeVisible()
    await expect(cards.nth(0).getByText('¥68.00')).toBeVisible()
    await expect(cards.nth(1).getByText('¥42.00')).toBeVisible()
    await expect(cards.nth(2).getByText('¥39.00')).toBeVisible()
    await expect(cards.first().getByText('起')).toBeVisible()
  })

  test('REQ-001.5: 推荐卡为纯展示，点击不绑定桌台、不跳转路由', async ({ page }) => {
    await page.goto('/')
    const cards = page.locator('article')
    await expect(cards).toHaveCount(3)

    // 卡片内不得包含按钮或链接，也不得伪装成可交互元素
    await expect(cards.locator('button, a, [role="button"]')).toHaveCount(0)

    await cards.first().click()
    await expect(page).toHaveURL(/#\/home$/)
    await expect(page.getByRole('button', { name: /A08/ }).first()).toBeVisible()
  })

  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    test(`REQ-002.1/002.2/002.4: ${viewport.width}x${viewport.height} 三张推荐卡完整位于首屏且同排`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto('/')

      const cards = page.locator('article')
      await expect(cards).toHaveCount(3)
      const layout = await readRecommendationLayout(page)

      for (const rect of layout) {
        expect(rect.top).toBeGreaterThanOrEqual(0)
        expect(rect.bottom).toBeLessThanOrEqual(viewport.height)
        expect(rect.left).toBeGreaterThanOrEqual(0)
        expect(rect.right).toBeLessThanOrEqual(viewport.width)
      }

      // 三张卡必须同排：top/bottom 一致，且按顺序从左到右
      expect(new Set(layout.map((rect) => Math.round(rect.top))).size).toBe(1)
      expect(new Set(layout.map((rect) => Math.round(rect.bottom))).size).toBe(1)
      expect(layout[0].left).toBeLessThan(layout[1].left)
      expect(layout[1].left).toBeLessThan(layout[2].left)

      const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      expect(horizontalOverflow).toBe(false)
    })
  }

  test('REQ-002.3: 320px 宽度下推荐区无横向溢出且卡片完整', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 })
    await page.goto('/')

    const cards = page.locator('article')
    await expect(cards).toHaveCount(3)
    const layout = await readRecommendationLayout(page)

    for (const rect of layout) {
      expect(rect.left).toBeGreaterThanOrEqual(0)
      expect(rect.right).toBeLessThanOrEqual(320)
    }

    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(horizontalOverflow).toBe(false)
  })

  test('NFR: 老人模式 390px 下推荐区无横向溢出、无卡片重叠', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('elderly-mode', 'true'))
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')

    const cards = page.locator('article')
    await expect(cards).toHaveCount(3)
    const layout = await readRecommendationLayout(page)

    for (const [index, rect] of layout.entries()) {
      expect(rect.left).toBeGreaterThanOrEqual(0)
      expect(rect.right).toBeLessThanOrEqual(390)
      if (index > 0) expect(rect.left).toBeGreaterThanOrEqual(layout[index - 1].right)
    }

    const clipped = await cards.locator('h3').evaluateAll((names) => names.some((name) => name.scrollWidth > name.clientWidth + 1))
    expect(clipped).toBe(false)

    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(horizontalOverflow).toBe(false)
  })

  test('REQ-003.2: 英文首页展示本地化标题、提示、菜名与价格单位', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('i18nextLng', 'en'))
    await page.goto('/')

    await expect(page.getByRole('heading', { name: "Today's picks" })).toBeVisible()
    await expect(page.getByText('Bind a table to order')).toBeVisible()
    await expect(page.locator('article').locator('h3')).toHaveText(EN_RECOMMENDED_NAMES)
    await expect(page.getByText('Top Pick')).toBeVisible()
    await expect(page.getByText("Chef's Choice")).toBeVisible()
    await expect(page.getByText('New', { exact: true })).toBeVisible()
    await expect(page.locator('article').first().getByText('from')).toBeVisible()
  })

  test('REQ-004.1: 推荐区不拦截绑桌流程', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /A08/ }).first().click()
    await expect(page).toHaveURL(/#\/welcome$/)
  })
})
