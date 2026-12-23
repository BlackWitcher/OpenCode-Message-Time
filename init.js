const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")

const ROW = Object.freeze({ align: "center", gap: 3 })
const ICON = Object.freeze({ size: "small", color: "text-faint" })
const LABEL = Object.freeze({ size: 11, color: "text-faint", mono: true, noWrap: true, dir: "ltr" })
const LIST_LIMIT = 200

function localDay(ms, offsetSeconds) {
  const date = new Date(ms + offsetSeconds * 1000)
  return `${date.getUTCFullYear()}-${date.getUTCMonth()}-${date.getUTCDate()}`
}

function messageTime(message) {
  if (!message || !message.time) return null
  const time = message.time.completed != null ? message.time.completed : message.time.created
  return Number.isFinite(time) ? time : null
}

module.exports = plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server")
  const Sessions = ctx.GetService("Sessions")
  const System = ctx.GetService("System")
  const I18n = ctx.GetService("I18n")

  function formatMoment(ms, today) {
    const day = localDay(ms, System.UtcOffset(ms))
    return {
      label: day === today ? I18n.Date(ms, "time") : I18n.Date(ms, "monthDayTime"),
      full: I18n.Date(ms, "monthDayYearTime"),
    }
  }

  // A turn starts at its user message, runs through its assistant steps and ends
  // with an `idle` message (or the next user message). Until that boundary
  // appears the turn is still running and has no final answer time yet.
  function turnInfo(sessionId, messageId, completed) {
    const session = Sessions.Get(sessionId)
    const version = `${session && session.messagesVersion != null ? session.messagesVersion : 0}:${completed ? 1 : 0}`
    const listPath = `/api/session/${sessionId}/message?limit=${LIST_LIMIT}&order=desc`
    const listRes = Server.Resource(listPath, version)
    const items = listRes && listRes.json && listRes.json.data
    if (!Array.isArray(items)) return null

    const index = items.findIndex((item) => item && item.id === messageId)
    if (index < 0) return null

    let answer = items[index]
    let finished = false
    for (let i = index - 1; i >= 0; i--) {
      const item = items[i]
      if (!item) continue
      if (item.type === "idle" || item.type === "user") {
        finished = true
        break
      }
      if (item.type === "assistant") answer = item
    }

    let prompt = null
    for (let i = index + 1; i < items.length; i++) {
      const item = items[i]
      if (item && item.type === "user") {
        prompt = item
        break
      }
      if (item && item.type === "idle") break
    }

    return {
      finished,
      answerTime: messageTime(answer),
      userTime: prompt && prompt.time ? prompt.time.created : null,
    }
  }

  // Fallback when the message is older than the cached page.
  function messageTimeById(sessionId, messageId, completed) {
    const path = `/api/session/${sessionId}/message/${messageId}`
    const res = Server.Resource(path, completed ? "completed" : "active")
    return messageTime(res && res.json && res.json.data)
  }

  ctx.AddSlot({
    id: "message-time",
    at: "session.message.footer",
    order: 100,
    render: (v, props) => {
      const sessionId = props && props.sessionId
      const messageId = props && props.messageId
      if (!sessionId || !messageId) return null

      const info = turnInfo(sessionId, messageId, !!props.completed)
      const finished = info ? info.finished : !!props.completed
      const answerTime = info && Number.isFinite(info.answerTime)
        ? info.answerTime
        : messageTimeById(sessionId, messageId, !!props.completed)

      if (!finished) {
        const now = System.Now()
        const today = localDay(now, System.UtcOffset(now))
        const userTime = info ? info.userTime : null
        const user = Number.isFinite(userTime) ? formatMoment(userTime, today) : null
        const label = user ? `Вы: ${user.label} · Готовлю ответ...` : "Готовлю ответ..."
        const full = user ? `Вы отправили: ${user.full} · Готовлю ответ...` : "Готовлю ответ..."
        return v.Memo("message-time", `${messageId}:running:${user ? user.label : ""}:${I18n.Locale().id}:${v.dark ? 1 : 0}`, () => {
          return ui.row(ROW, [
            ui.icon("clock", ICON),
            ui.text(label, LABEL, { help: full }),
          ])
        })
      }

      if (!Number.isFinite(answerTime)) return null
      const now = System.Now()
      const today = localDay(now, System.UtcOffset(now))
      const answer = formatMoment(answerTime, today)
      const userTime = info ? info.userTime : null
      const user = Number.isFinite(userTime) ? formatMoment(userTime, today) : null
      const label = user ? `Вы: ${user.label} · Ответ: ${answer.label}` : `Ответ: ${answer.label}`
      const full = user
        ? `Вы отправили: ${user.full} · Ответ модели: ${answer.full}`
        : `Ответ модели: ${answer.full}`

      return v.Memo("message-time", `${messageId}:${answerTime}:${userTime}:${label}:${I18n.Locale().id}:${v.dark ? 1 : 0}`, () => {
        return ui.row(ROW, [
          ui.icon("clock", ICON),
          ui.text(label, LABEL, { help: full }),
        ])
      })
    },
  })
})
