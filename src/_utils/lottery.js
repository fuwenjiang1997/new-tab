export const LOTTERY_API_URL = 'https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry'

export const LOTTERY_GAME_NO = '85'
export const LOTTERY_REFERER = 'https://static.sporttery.cn/'
const LOTTERY_REFERER_RULE_ID = 2001
let refererRuleReady = false
export const FRONT_COUNT = 5
export const BACK_COUNT = 2
export const FRONT_MAX = 35
export const BACK_MAX = 12

export const PRIZE_LEVEL_NAMES = {
  1: '一等奖',
  2: '二等奖',
  3: '三等奖',
  4: '四等奖',
  5: '五等奖',
  6: '六等奖',
  7: '七等奖',
  8: '八等奖',
  9: '九等奖',
}

export function pad2(value) {
  return String(value).padStart(2, '0')
}

export function parseDrawResult(result) {
  const numbers = String(result || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (numbers.length < FRONT_COUNT + BACK_COUNT)
    return { front: [], back: [] }
  return {
    front: numbers.slice(0, FRONT_COUNT).map(pad2),
    back: numbers.slice(FRONT_COUNT, FRONT_COUNT + BACK_COUNT).map(pad2),
  }
}

export function normalizeDraw(item) {
  const { front, back } = parseDrawResult(item?.lotteryDrawResult)
  return {
    drawNum: String(item?.lotteryDrawNum || ''),
    drawTime: item?.lotteryDrawTime || '',
    saleEndTime: item?.lotterySaleEndtime || '',
    front,
    back,
    poolBalance: item?.poolBalance || '',
  }
}

async function ensureRefererRule() {
  if (refererRuleReady)
    return
  const dnr = globalThis.chrome?.declarativeNetRequest
  if (!dnr?.updateDynamicRules)
    return
  try {
    await dnr.updateDynamicRules({
      removeRuleIds: [LOTTERY_REFERER_RULE_ID],
      addRules: [
        {
          id: LOTTERY_REFERER_RULE_ID,
          priority: 1,
          action: {
            type: 'modifyHeaders',
            requestHeaders: [
              { header: 'Referer', operation: 'set', value: LOTTERY_REFERER },
            ],
          },
          condition: {
            urlFilter: '||webapi.sporttery.cn',
            resourceTypes: ['xmlhttprequest'],
          },
        },
      ],
    })
    refererRuleReady = true
  }
  catch {
    // DNR 不可用或不允许修改时忽略，依赖 fetch 的 referrer 选项
  }
}

function getReferrer() {
  return typeof location !== 'undefined' ? location.href : LOTTERY_REFERER
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function fetchDrawPage({ pageNo = 1, pageSize = 30 } = {}) {
  const params = new URLSearchParams({
    gameNo: LOTTERY_GAME_NO,
    provinceId: '0',
    pageSize: String(pageSize),
    isVerify: '1',
    pageNo: String(pageNo),
  })
  await ensureRefererRule()
  const response = await fetch(`${LOTTERY_API_URL}?${params.toString()}`, {
    referrer: getReferrer(),
    referrerPolicy: 'origin',
  })
  if (!response.ok)
    throw new Error(`开奖记录请求失败: ${response.status}`)
  const payload = await response.json()
  if (!payload?.success || !payload?.value?.list)
    throw new Error(payload?.errorMessage || '开奖记录数据异常')
  return {
    list: payload.value.list.map(normalizeDraw).filter(draw => draw.drawNum),
    pageNo: Number(payload.value.pageNo) || pageNo,
    pageSize: Number(payload.value.pageSize) || pageSize,
    pages: Number(payload.value.pages) || 1,
    total: Number(payload.value.total) || 0,
  }
}

async function fetchDrawPageWithRetry(options, retries = 2) {
  let lastError
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetchDrawPage(options)
    }
    catch (error) {
      lastError = error
      if (attempt < retries)
        await sleep(400 * (attempt + 1))
    }
  }
  throw lastError
}

export async function fetchDrawHistory(options = {}) {
  const page = await fetchDrawPage({ pageSize: 30, ...options })
  return page.list
}

export async function fetchAllDrawHistory({
  pageSize = 100,
  concurrency = 3,
  onPage,
  onProgress,
  knownDrawNums,
} = {}) {
  const incremental = knownDrawNums instanceof Set
  const known = incremental ? knownDrawNums : new Set()
  let stop = false
  let added = 0

  function handlePage(page) {
    onPage?.(page.list)
    const newDraws = incremental
      ? page.list.filter(draw => !known.has(draw.drawNum))
      : page.list
    added += newDraws.length
    // 按期号降序翻页，首次遇到整页都已存在即可停止，说明更早的期次都在本地
    if (incremental && !newDraws.length)
      stop = true
  }

  const first = await fetchDrawPageWithRetry({ pageNo: 1, pageSize })
  const pages = Math.max(1, first.pages)
  let completed = 1
  let fetched = first.list.length
  handlePage(first)
  onProgress?.({ completed, total: pages, fetched })

  let nextPageNo = 2
  async function worker() {
    while (!stop && nextPageNo <= pages) {
      const pageNo = nextPageNo
      nextPageNo += 1
      const page = await fetchDrawPageWithRetry({ pageNo, pageSize })
      completed += 1
      fetched += page.list.length
      handlePage(page)
      onProgress?.({ completed, total: pages, fetched })
    }
  }

  const workerCount = Math.min(concurrency, Math.max(0, pages - 1))
  await Promise.all(Array.from({ length: workerCount }, () => worker()))
  return { total: first.total, pages, fetched, added, incremental }
}

export function mergeDrawHistory(existing = [], incoming = []) {
  const map = new Map()
  const put = (draw) => {
    if (draw?.drawNum)
      map.set(draw.drawNum, draw)
  }
  existing.forEach(put)
  incoming.forEach(put)
  return [...map.values()].sort(compareDrawDesc)
}

function parseDateTime(value) {
  if (!value)
    return Number.NaN
  const normalized = String(value).trim().replace(/-/g, '/')
  const time = new Date(normalized).getTime()
  return Number.isNaN(time) ? Number.NaN : time
}

export function drawDeadline(draw) {
  const saleEnd = parseDateTime(draw?.saleEndTime)
  if (!Number.isNaN(saleEnd))
    return saleEnd
  if (draw?.drawTime)
    return parseDateTime(`${draw.drawTime} 21:00:00`)
  return Number.NaN
}

export function findNextDraw(draws = [], createdAt = 0) {
  const createdTime = Number(createdAt) || 0
  return [...draws]
    .filter((draw) => {
      const deadline = drawDeadline(draw)
      return !Number.isNaN(deadline) && deadline > createdTime
    })
    .sort((a, b) => {
      const diff = drawDeadline(a) - drawDeadline(b)
      if (diff)
        return diff
      return Number(a.drawNum) - Number(b.drawNum)
    })[0] || null
}

export function isDrawAfterCreation(draw, createdAt) {
  const deadline = drawDeadline(draw)
  return !Number.isNaN(deadline) && deadline > (Number(createdAt) || 0)
}

export function compareDrawDesc(a, b) {
  const aNum = Number(a?.drawNum)
  const bNum = Number(b?.drawNum)
  if (!Number.isNaN(aNum) && !Number.isNaN(bNum) && aNum !== bNum)
    return bNum - aNum
  return String(b?.drawTime || '').localeCompare(String(a?.drawTime || ''))
}

export function parseNumberInput(input) {
  if (Array.isArray(input))
    return input.map(item => String(item).trim()).filter(Boolean)
  return String(input || '')
    .split(/[\s,，、+]+/)
    .map(item => item.trim())
    .filter(Boolean)
}

function validateArea(rawInput, count, max, label) {
  const errors = []
  const raw = parseNumberInput(rawInput)
  if (raw.length !== count)
    errors.push(`${label}需填写 ${count} 个号码`)

  const values = raw.map(Number)
  if (values.some(value => !Number.isInteger(value) || value < 1 || value > max))
    errors.push(`${label}号码需在 1-${max} 之间`)
  if (new Set(values).size !== values.length)
    errors.push(`${label}号码不能重复`)

  return {
    errors,
    numbers: errors.length ? [] : values.sort((a, b) => a - b).map(pad2),
  }
}

export function validateNumbers(frontInput, backInput) {
  const front = validateArea(frontInput, FRONT_COUNT, FRONT_MAX, '前区')
  const back = validateArea(backInput, BACK_COUNT, BACK_MAX, '后区')
  const errors = [...front.errors, ...back.errors]
  return {
    valid: errors.length === 0,
    errors,
    front: front.numbers,
    back: back.numbers,
  }
}

export function splitNumberGroups(input) {
  return String(input || '')
    .split(/[;；]/)
    .map(group => group.trim())
    .filter(Boolean)
}

export function validateNumberGroup(group) {
  const numbers = parseNumberInput(group)
  if (numbers.length !== FRONT_COUNT + BACK_COUNT) {
    return {
      valid: false,
      errors: [`每组需 ${FRONT_COUNT + BACK_COUNT} 个号码（前区 ${FRONT_COUNT} + 后区 ${BACK_COUNT}）`],
      front: [],
      back: [],
    }
  }
  return validateNumbers(numbers.slice(0, FRONT_COUNT), numbers.slice(FRONT_COUNT))
}

export function countHits(numbers = [], drawNumbers = []) {
  const set = new Set(drawNumbers)
  return numbers.filter(number => set.has(number)).length
}

export function prizeLevelByHits(frontHit, backHit) {
  if (frontHit === 5 && backHit === 2)
    return 1
  if (frontHit === 5 && backHit === 1)
    return 2
  if (frontHit === 5 && backHit === 0)
    return 3
  if (frontHit === 4 && backHit === 2)
    return 4
  if (frontHit === 4 && backHit === 1)
    return 5
  if (frontHit === 3 && backHit === 2)
    return 6
  if (frontHit === 4 && backHit === 0)
    return 7
  if ((frontHit === 3 && backHit === 1) || (frontHit === 2 && backHit === 2))
    return 8
  if (
    (frontHit === 3 && backHit === 0)
    || (frontHit === 2 && backHit === 1)
    || (frontHit === 1 && backHit === 2)
    || (frontHit === 0 && backHit === 2)
  )
    return 9
  return null
}

export function calcPrizeLevel(front, back, draw) {
  if (!draw)
    return null
  return prizeLevelByHits(countHits(front, draw.front), countHits(back, draw.back))
}

export function formatPrizeLevel(level) {
  return PRIZE_LEVEL_NAMES[level] || '未中奖'
}

export function formatNumbers(front = [], back = []) {
  return [...front, ...back].join(' ')
}

export function drawSignature(front = [], back = []) {
  return [...front, ...back].join(' ')
}

export function buildDrawSignatureSet(draws = []) {
  return new Set(draws.map(draw => drawSignature(draw.front, draw.back)))
}

function pickUnique(count, max) {
  const pool = Array.from({ length: max }, (_, index) => index + 1)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = pool[i]
    pool[i] = pool[j]
    pool[j] = temp
  }
  return pool.slice(0, count).sort((a, b) => a - b)
}

export function generateRandomNumbers({ count = 1, excludeSignatures } = {}) {
  const exclude = excludeSignatures instanceof Set ? excludeSignatures : new Set()
  const total = Math.max(1, Math.floor(Number(count) || 1))
  const results = []
  const seen = new Set()
  const maxAttempts = total * 200 + 1000
  let attempts = 0

  while (results.length < total && attempts < maxAttempts) {
    attempts += 1
    const front = pickUnique(FRONT_COUNT, FRONT_MAX).map(pad2)
    const back = pickUnique(BACK_COUNT, BACK_MAX).map(pad2)
    const signature = drawSignature(front, back)
    if (seen.has(signature) || exclude.has(signature))
      continue
    seen.add(signature)
    results.push({ front, back })
  }
  return results
}
