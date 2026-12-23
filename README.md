# OpenCode Message Time

**Languages:** English | [Русский](README.RUS.md)

A local GUI plugin for **OpenCode Desktop 2.6.4+** that shows when you sent your message and when the model finished its reply in the assistant response footer.

## Features

- While the assistant is working:

  `🕒 Вы: 21:45 · Готовлю ответ...` *(You: 21:45 · Preparing response...)*

- After the turn has fully finished (reasoning, tool calls, subagents, etc.):

  `🕒 Вы: 21:45 · Ответ: 21:47` *(You: 21:45 · Reply: 21:47)*

  The reply time is taken from the last step of the turn after the terminating `idle` boundary appears, not from the assistant's first step.

- Times are displayed in the user's local time zone.
- Messages from previous days include the date and time.
- Hovering over the time row shows the full send/reply date and time in a tooltip.

## Limitations

- The plugin uses the experimental OpenCode Desktop GUI Plugin API (Psychoscript, contract `1.22`). The API may change after major OpenCode updates, and the plugin may need to be updated.
- The time row is rendered in the assistant reply footer (`session.message.footer`). The GUI Plugin API has no slot for a persistent timestamp next to a user message, so the time of your own message is still visible only on hover.
- The plugin reads the latest 200 messages of the session. For older messages outside this window, the user message time may not be shown, and the reply time is taken from the message data itself.
- UI labels inside the plugin are currently hardcoded in Russian.
- The plugin requests only UI and read-only access; no privileged system capabilities are requested.

## Requirements

- OpenCode Desktop `2.6.4` (tested on Windows, GUI plugin contract `1.22`).
- No Node.js or build step is required — the plugin consists of `plugin.toml` and `init.js`.

## Installation

Copy or clone the repository into OpenCode's local plugins folder:

- Windows: `%USERPROFILE%\.config\opencode\plugins\opencode-message-time`
- Linux/macOS: `~/.config/opencode/plugins/opencode-message-time`

Example for Windows PowerShell:

```powershell
git clone https://github.com/BlackWitcher/OpenCode-Message-Time.git `
  "$env:USERPROFILE\.config\opencode\plugins\opencode-message-time"
```

Then restart OpenCode Desktop or reload the configuration. On first launch OpenCode will show a trust confirmation dialog:

> Enable plugin “Message time”? — **Enable**

After that the time will appear under the assistant's replies.

## Updating

```powershell
cd "$env:USERPROFILE\.config\opencode\plugins\opencode-message-time"
git pull
```

After plugin files change, OpenCode may ask for trust confirmation again.

## Removal

Delete the `opencode-message-time` folder from `...\.config\opencode\plugins\` and restart OpenCode.

## How It Works

- `plugin.toml` — GUI plugin manifest (`id = "message-time"`, `entry = "init.js"`, contract `1.22`).
- `init.js` registers the `session.message.footer` slot and uses the `Server`, `Sessions`, `System`, and `I18n` services to:
  - load the current session's messages via `GET /api/session/{sessionId}/message`;
  - find the user message that started the turn and the last assistant step of that turn;
  - show `Готовлю ответ...` without a completion time until `idle` appears;
  - after the turn finishes, show `time.completed` of the last assistant step.

## Repository Structure

```text
.
├── init.js        # GUI plugin source
├── plugin.toml    # Plugin manifest
├── README.md      # English README
├── README.RUS.md  # Russian README
├── LICENSE
└── .gitignore
```

## License

MIT — see [LICENSE](LICENSE).
