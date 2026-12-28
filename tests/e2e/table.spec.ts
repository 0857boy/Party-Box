import { test, expect, type Page } from '@playwright/test'

async function open(page: Page, id: string) {
  await page.goto('/#/'+id+'/setup')
  await page.getByText('開始遊戲',{exact:true}).click()
}
async function reveal(page:Page) {
  await page.getByRole('button',{name:/我是 .*繼續/}).click()
  await page.locator('.hold-button').dispatchEvent('pointerdown')
  await expect(page.getByText('記好了，蓋牌')).toBeVisible()
}

test('bomb passes without resetting and ends after three explosions',async ({page})=>{
  await page.clock.install()
  await page.addInitScript(() => {
    const createSource = AudioContext.prototype.createBufferSource
    let fuses = 0
    let blasts = 0
    AudioContext.prototype.createBufferSource = function () {
      const source = createSource.call(this)
      const start = source.start.bind(source)
      const disconnect = source.disconnect.bind(source)
      source.start = (...args) => {
        start(...args)
        const buffer = source.buffer
        if (!buffer) return
        const data = buffer.getChannelData(0)
        if (buffer.duration >= 18 && data.subarray(buffer.sampleRate).some(x => Math.abs(x) > .1)) {
          document.body.dataset.fuses = String(++fuses)
        } else if (Math.abs(buffer.duration - 2.65) < .01 && data.some(x => Math.abs(x) > .3)) {
          document.body.dataset.blasts = String(++blasts)
        }
      }
      source.disconnect = () => {
        disconnect()
        if (source.buffer && source.buffer.duration >= 18) document.body.dataset.fuses = String(--fuses)
      }
      return source
    }
  })
  await open(page,'bomb')
  let round = 0
  for(const label of ['點燃引信','下一輪點火','下一輪點火']){
    await page.getByText(label).click()
    await expect(page.locator('.table-board button')).toHaveCount(0)
    await expect(page.locator('body')).toHaveAttribute('data-fuses','1')
    await page.clock.fastForward(61000)
    await expect(page.locator('body')).toHaveAttribute('data-fuses','0')
    await expect(page.locator('body')).toHaveAttribute('data-blasts', String(++round))
    await page.locator('.hit-list button').nth(1).click()
    await expect(page.locator('.table-board h1')).toContainText('玩家 2 中招')
  }
  await expect(page.getByText(/勝出/)).toBeVisible()
})
test('secret numbers stay covered during drag and score in ascending order',async ({page})=>{
  await open(page,'sync')
  const options=page.locator('.table-board button')
  await expect(options).toHaveCount(2)
  const question=await options.first().innerText()
  await options.first().click()
  const values:number[]=[]
  for(let i=0;i<4;i++){
    await reveal(page)
    await expect(page.locator(".question")).toHaveText(question)
    values.push(Number(await page.locator('.number').innerText()))
    await page.getByText('記好了，蓋牌').click()
    await expect(page.locator('.number')).toHaveCount(0)
  }
  expect(new Set(values).size).toBe(4)
  const rows=page.locator('.table-play li span')
  const first=await rows.first().innerText()
  await rows.first().dragTo(rows.nth(1))
  await expect(rows.nth(1)).toHaveText(first)
  await expect(page.locator('.table-play li strong')).toHaveCount(0)
  for(const i of values.map((_,i)=>i).sort((a,b)=>values[b]!-values[a]!)){
    const up=page.getByRole('button',{name:'上移玩家 '+(i+1)})
    while(await up.isEnabled()) await up.click()
  }
  await page.getByText('鎖定並揭曉').click()
  await expect(page.getByText('全員默契過關！')).toBeVisible()
})
test('only host and insider know the same answer, host excluded from vote',async ({page})=>{
  await open(page,'influence')
  const answers:string[]=[]
  let insider='',host=''
  for(let i=1;i<=4;i++){
    await reveal(page)
    const role=await page.locator('.table-board strong').innerText()
    const icon=role.includes('內鬼')?'venetian-mask':role.includes('主持人')?'mic-vocal':'search'
    await expect(page.locator('.identity .lucide-'+icon)).toBeVisible()
    if(role.includes('內鬼')) insider='玩家 '+i
    if(role.includes('主持人')) host='玩家 '+i
    if(!role.includes('提問者')) answers.push(await page.locator('.table-board h1').innerText())
    await page.getByText('記好了，蓋牌').click()
  }
  expect(answers).toHaveLength(2)
  expect(answers[0]).toBe(answers[1])
  await page.getByText('開始問答').click()
  await expect(page.locator('.table-play')).not.toContainText(answers[0]!)
  const civilian=['玩家 1','玩家 2','玩家 3','玩家 4'].find(name=>name!==host && name!==insider)!
  await page.getByText('我要猜答案').click()
  await expect(page.locator('.suspects')).not.toContainText(host)
  await page.getByText(civilian,{exact:true}).click()
  await page.getByText('猜錯了，繼續問').click()
  await expect(page.locator('.table-play')).not.toContainText(answers[0]!)
  await page.getByText('我要猜答案').click()
  await page.getByText(civilian,{exact:true}).click()
  await page.getByText('猜對了，進入指認').click()
  await expect(page.getByText(civilian+' 猜中了！')).toBeVisible()
  await expect(page.locator('.suspects')).not.toContainText(host)
  await page.getByText(insider,{exact:true}).click()
  await expect(page.getByText('平民與主持人獲勝！')).toBeVisible()
  await page.getByText('再來一題').click()
  await expect(page.locator('.pass-device')).toBeVisible()
})

test('timeout ends questioning without a vote',async ({page})=>{
  await open(page,'influence')
  for(let i=0;i<4;i++){
    await reveal(page)
    await page.getByText('記好了，蓋牌').click()
  }
  await page.clock.install()
  await page.getByText('開始問答').click()
  await page.clock.fastForward(181000)
  await page.getByText('我要猜答案').click()
  await page.locator('.suspects button').first().click()
  await page.clock.fastForward(120000)
  await expect(page.getByText('超時，全員落敗')).toBeVisible()
  await expect(page.locator('.suspects')).toHaveCount(0)
})
