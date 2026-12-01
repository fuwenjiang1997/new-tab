import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { usePersistedState } from '@/_hooks/usePersistedState'
import {
  calcPrizeLevel,
  compareDrawDesc,
  countHits,
  fetchAllDrawHistory,
  fetchDrawHistory,
  findNextDraw,
  isDrawAfterCreation,
  mergeDrawHistory,
} from '@/_utils/lottery'
import { generateRandomString } from '@/_utils/util'

function makeId() {
  return `${Date.now()}-${generateRandomString(6)}`
}

export default defineStore('lottery', () => {
  const drawHistory = usePersistedState('lotteryDrawHistory', [])
  const tickets = usePersistedState('lotteryTickets', [])
  const longTermPool = usePersistedState('lotteryLongTerm', [])

  const isFetching = ref(false)
  const isFetchingAll = ref(false)
  const fetchAllProgress = ref({ completed: 0, total: 0, fetched: 0 })
  const lastFetchAt = ref(0)

  const drawMap = computed(() => {
    const map = {}
    drawHistory.value.forEach((draw) => {
      map[draw.drawNum] = draw
    })
    return map
  })

  const sortedDraws = computed(() => [...drawHistory.value].sort(compareDrawDesc))

  function buildHistoryRow({ key, source, id, front, back, additional, createdAt, draw }) {
    return {
      key,
      source,
      id,
      issue: draw.drawNum,
      drawTime: draw.drawTime,
      front,
      back,
      additional,
      createdAt,
      draw,
      frontHit: countHits(front, draw.front),
      backHit: countHits(back, draw.back),
      prizeLevel: calcPrizeLevel(front, back, draw),
      status: 'history',
      drawStatus: 'drawn',
    }
  }

  const currentTickets = computed(() => {
    return tickets.value
      .filter(ticket => !drawMap.value[ticket.issue])
      .map((ticket) => {
        return {
          key: `ticket-${ticket.id}`,
          source: 'ticket',
          id: ticket.id,
          issue: ticket.issue || '',
          drawTime: '',
          front: ticket.front,
          back: ticket.back,
          additional: ticket.additional,
          createdAt: ticket.createdAt,
          draw: null,
          frontHit: null,
          backHit: null,
          prizeLevel: null,
          status: 'current',
          drawStatus: ticket.issue ? 'missing' : 'pending',
        }
      })
  })

  const historyTickets = computed(() => {
    return tickets.value
      .filter(ticket => drawMap.value[ticket.issue])
      .map((ticket) => {
        return buildHistoryRow({
          key: `ticket-${ticket.id}`,
          source: 'ticket',
          id: ticket.id,
          front: ticket.front,
          back: ticket.back,
          additional: ticket.additional,
          createdAt: ticket.createdAt,
          draw: drawMap.value[ticket.issue],
        })
      })
  })

  const longTermCurrent = computed(() => {
    return longTermPool.value.map((item) => {
      return {
        key: `longterm-${item.id}`,
        source: 'longTerm',
        id: item.id,
        issue: '',
        drawTime: '',
        front: item.front,
        back: item.back,
        additional: item.additional,
        createdAt: item.createdAt,
        draw: null,
        frontHit: null,
        backHit: null,
        prizeLevel: null,
        status: 'current',
        drawStatus: 'pending',
      }
    })
  })

  const longTermHistory = computed(() => {
    const rows = []
    sortedDraws.value.forEach((draw) => {
      longTermPool.value.forEach((item) => {
        if (!isDrawAfterCreation(draw, item.createdAt))
          return
        rows.push(buildHistoryRow({
          key: `longterm-${item.id}-${draw.drawNum}`,
          source: 'longTerm',
          id: item.id,
          front: item.front,
          back: item.back,
          additional: item.additional,
          createdAt: item.createdAt,
          draw,
        }))
      })
    })
    return rows
  })

  function bindPendingTickets() {
    const pending = tickets.value.filter(ticket => !ticket.issue)
    if (!pending.length || !drawHistory.value.length)
      return
    pending.forEach((ticket) => {
      const target = findNextDraw(drawHistory.value, ticket.createdAt)
      if (target)
        ticket.issue = target.drawNum
    })
  }

  watch([drawHistory, tickets], bindPendingTickets, { immediate: true })

  const currentRows = computed(() => [...currentTickets.value, ...longTermCurrent.value])

  const historyRows = computed(() => {
    return [...historyTickets.value, ...longTermHistory.value]
      .sort((a, b) => compareDrawDesc({ drawNum: a.issue }, { drawNum: b.issue }))
  })

  const drawRows = computed(() => sortedDraws.value)

  function isDuplicateTicket(front, back, issue) {
    const signature = [...front, ...back].join(' ')
    return tickets.value.some((ticket) => {
      return ticket.issue === issue
        && [...ticket.front, ...ticket.back].join(' ') === signature
    })
  }

  function addTicket({ front, back, additional = false, issue = '' }) {
    const ticket = {
      id: makeId(),
      front: [...front],
      back: [...back],
      additional: Boolean(additional),
      issue: String(issue || '').trim(),
      createdAt: Date.now(),
    }
    tickets.value.push(ticket)
    return ticket
  }

  function removeTicket(id) {
    tickets.value = tickets.value.filter(ticket => ticket.id !== id)
  }

  function isDuplicateLongTerm(front, back) {
    const signature = [...front, ...back].join(' ')
    return longTermPool.value.some(item => [...item.front, ...item.back].join(' ') === signature)
  }

  function addLongTerm({ front, back, additional = false }) {
    const item = {
      id: makeId(),
      front: [...front],
      back: [...back],
      additional: Boolean(additional),
      createdAt: Date.now(),
    }
    longTermPool.value.push(item)
    return item
  }

  function removeLongTerm(id) {
    longTermPool.value = longTermPool.value.filter(item => item.id !== id)
  }

  async function refreshDraws() {
    if (isFetching.value || isFetchingAll.value)
      return { ok: false, message: '正在获取中，请稍候' }
    isFetching.value = true
    try {
      const list = await fetchDrawHistory({ pageNo: 1, pageSize: 30 })
      drawHistory.value = mergeDrawHistory(drawHistory.value, list)
      lastFetchAt.value = Date.now()
      return { ok: true, count: list.length }
    }
    catch (error) {
      return { ok: false, message: error?.message || '获取开奖记录失败' }
    }
    finally {
      isFetching.value = false
    }
  }

  async function refreshAllDraws() {
    if (isFetching.value || isFetchingAll.value)
      return { ok: false, message: '正在获取中，请稍候' }
    isFetchingAll.value = true
    fetchAllProgress.value = { completed: 0, total: 0, fetched: 0 }
    const known = new Set(drawHistory.value.map(draw => draw.drawNum))
    let added = 0
    try {
      const result = await fetchAllDrawHistory({
        pageSize: 100,
        concurrency: 3,
        knownDrawNums: known,
        onPage: (list) => {
          added += list.filter(draw => !known.has(draw.drawNum)).length
          drawHistory.value = mergeDrawHistory(drawHistory.value, list)
        },
        onProgress: (progress) => {
          fetchAllProgress.value = progress
        },
      })
      lastFetchAt.value = Date.now()
      return { ok: true, count: result.added, fetched: result.fetched }
    }
    catch (error) {
      return {
        ok: false,
        partial: added > 0,
        count: added,
        message: error?.message || '获取全部开奖记录失败',
      }
    }
    finally {
      isFetchingAll.value = false
    }
  }

  return {
    drawHistory,
    tickets,
    longTermPool,
    sortedDraws,
    drawRows,
    currentRows,
    historyRows,
    isFetching,
    isFetchingAll,
    fetchAllProgress,
    lastFetchAt,
    refreshDraws,
    refreshAllDraws,
    isDuplicateTicket,
    addTicket,
    removeTicket,
    isDuplicateLongTerm,
    addLongTerm,
    removeLongTerm,
  }
})
