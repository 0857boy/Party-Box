import { test, expect, type Page } from '@playwright/test'
import { readdirSync } from 'node:fs'

test.use({ serviceWorkers: 'block' })

async function register(page: Page) {
  await page.goto('/#/avalon/setup')
  await page.getByRole('button', { name: '洗牌並分配身份' }).click()
  await page.getByText(/人臉快看/).click()
  await page.locator('.face input').fill('1234')
  await page.getByText('同意並註冊').click()
}

test('camera denied leaves normal pass and hold available', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') }
  })
  await register(page)
  await expect(page.getByText(/鏡頭或模型不可用/)).toBeVisible()
  await page.getByRole('button', { name: /我是 玩家 1/ }).click()
  await page.getByRole('button', { name: '按住以揭露身份' }).dispatchEvent('pointerdown')
  await expect(page.locator('.identity-info')).toBeVisible()
})

test('real model loads locally and processes synthetic camera frames', async ({ page }) => {
  test.setTimeout(60000)
  const atlas = readdirSync('dist/assets').find(file => file.startsWith('avalon-role-atlas-'))!
  await page.addInitScript(file => {
    // No real camera or personal photos. Use the existing role illustrations.
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 320
      const ctx = canvas.getContext('2d')!
      const image = new Image()
      image.src = '/assets/' + file
      await image.decode()
      const stream = canvas.captureStream(12)
      const track = stream.getVideoTracks()[0]!
      Object.assign(window, { track })
      const draw = () => {
        ctx.fillStyle = 'gray'
        ctx.fillRect(0, 0, 320, 320)
        const i = Number(document.body.dataset.tile)
        if (i === 10) {
          const w = image.width / 3, h = image.height / 3
          for (const x of [0,160]) ctx.drawImage(image, 2*w, 0, w, h*.75, x, 80, 160, 160)
        } else if (i >= 0) {
          const w = image.width / 3, h = image.height / 3
          const offset = document.body.dataset.move ? 12 * Math.sin(performance.now() / 220) : 0
          ctx.drawImage(image, i % 3 * w, Math.floor(i / 3) * h, w, h * .75, offset, 0, 320, 320)
        }
        if (track.readyState === 'live') requestAnimationFrame(draw)
      }
      draw()
      return stream
    }
  }, atlas)
  await register(page)
  await expect(page.getByText(/請靠近並正對鏡頭/)).toBeVisible({timeout:25000})
  await page.evaluate(() => document.body.dataset.tile = '2')
  await expect(page.locator('.identity-info')).toBeVisible({timeout:12000})
  const original = await page.locator('.identity-info').elementHandle()
  await page.evaluate(() => document.body.dataset.move = '1')
  await page.waitForTimeout(1600)
  expect(await original!.evaluate(el => el.isConnected)).toBe(true)
  await page.evaluate(() => delete document.body.dataset.move)
  await page.evaluate(() => document.body.dataset.tile = '10')
  await expect(page.getByText(/偵測到多張人臉/)).toBeVisible()
  await expect(page.locator('.identity-info')).toHaveCount(0)
  await page.evaluate(() => document.body.dataset.tile = '0')
  await expect(page.getByText(/無法確認身分/)).toBeVisible()
  await expect(page.locator('.identity-info')).toHaveCount(0)
  await page.evaluate(() => document.body.dataset.tile = '2')
  await expect(page.locator('.identity-info')).toBeVisible()
  await page.evaluate(() => delete document.body.dataset.tile)
  await expect(page.locator('.identity-info')).toHaveCount(0)
  await page.evaluate(() => document.body.dataset.tile = '2')
  await expect(page.locator('.identity-info')).toBeVisible()
  await page.getByText('我看完了，交給下一位').click()
  await expect(page.locator('.identity-info')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => (window as any).track.readyState)).toBe('ended')
  await page.evaluate(() => location.hash = '/undercover/setup')
  await page.getByRole('button', { name: /抽詞並分配/ }).click()
  await expect(page.locator('.secret-word-card__front')).toBeVisible()
  await page.getByText(/關閉鏡頭/).click()
  await expect(page.locator('.secret-word-card__front')).toHaveCount(0)
  await page.locator('.face input').fill('9999')
  await page.getByText('用備用碼查看').click()
  await expect(page.getByText(/備用碼不符/)).toBeVisible()
  await page.locator('.face input').fill('1234')
  await page.getByText('用備用碼查看').click()
  await expect(page.locator('.secret-word-card__front')).toBeVisible()
  await page.evaluate(() => location.hash = '/undercover/result')
  await expect(page).toHaveURL(/undercover\/setup$/)
  await page.evaluate(() => location.hash = '/')
  await page.getByText(/離房並清除/).click()
  await expect(page.getByText(/離房並清除/)).toHaveCount(0)
  await page.goto('/#/avalon/reveal')
  await expect(page).toHaveURL(/avalon\/setup$/)
})
