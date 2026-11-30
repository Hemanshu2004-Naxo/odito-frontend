# odito Agent — design inventory (Phase 5)

Source: design canvas "odito.ai Dashboard (copy)", frame `project/Agent.dc.html`
(artifact 19898a0a-27a8-475b-9a04-710f2719315f). The canvas tool cannot export images, so this is a written
inventory of the frame; open the frame in the canvas for the visuals. Light only, Manrope, navy #0B1E4B,
mint #2EDB98 accents, 1280px max content width, wraps to one column (no media queries).

| # | Element | What it shows |
|---|---|---|
| 1 | Page header | Breadcrumb "Dashboard / odito Agent", h1 "odito Agent", "N of 7 tools connected" dot, buttons "Task history" (outline) and "+ New chat" (mint). |
| 2 | Chat card | White 22px-radius card: messages, then a composer at the bottom. |
| 2a | User message | Navy right-aligned bubble with the request text. |
| 2b | Agent plan | Agent avatar (sparkle on navy) + text "Here's the plan for this week: 6 tasks" + numbered task list with a mode pill per task: "I'll do it" (blue) / "Needs your OK" (yellow). |
| 2c | Work log | Grey box "What I did": rows with a status dot (done ✓ green / running spinner blue), a tool chip (WordPress, Search Console, …) and a sentence. |
| 2d | Approval card (bulk alt text) | 2px yellow border, title "Add alt text to 161 images", pill "Needs your OK", table Image / Now (empty, red) / New alt text (green), buttons "Approve and publish all" (green), "Review one by one", "Skip". Done state: green border, "Published" pill, "You can undo this from Task history". |
| 2e | Approval card (server change, cPanel) | Red pill "Server change · needs your OK", code block, buttons "Approve server change" (red), "Ask the odito team instead"; done / sent-to-team states. |
| 2f | Done note | Agent text: replied to 14 reviews, adding FAQ schema, will draft a post. |
| 2g | Composer | Suggestion chips; labelled textarea "Message odito Agent"; Attach button; Send button. |
| 3 | Right panel: tasks | "This week's tasks", "x of y done", green progress bar, rows with status icon, tool chip, status text (Done / Working · 12 of 28 / Needs your OK / Sent to odito team / Up next). |
| 4 | Right panel: connected tools | 7 rows (WordPress, cPanel, Search Console, Google Analytics, Business Profile, Facebook & Instagram, LinkedIn): coloured initial tile, name, capability line, "✓ Connected" / "Connect" button. |
| 5 | Right panel: "Always ask me before" | 4 switches: publishing on the website, server/DNS settings, posting on Google or social media, deleting pages/images/reviews. |
| 6 | Footnote | "Design preview. … every change is logged and can be undone." |
