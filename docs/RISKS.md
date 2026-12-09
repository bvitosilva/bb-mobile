# Legal and long-term risks (review 2026-12-09)

Not legal advice. Items marked VERIFY need a qualified lawyer or primary-source reading before public launch.

| Risk | Why it matters | Mitigation |
|---|---|---|
| **Name** | "Bishi Bashi" is Konami's franchise. "Bish Bash" is close enough to confuse. | Treat the name as a placeholder. Pick a clearly different name before any public release, store listing or marketing. Mention the inspiration only descriptively, never in the product name or store keywords. VERIFY trademark search. |
| **Copying** | Game rules/mechanics are generally not protected, but art, audio, characters, text and distinctive look and feel are (cf. Konami v. Roxor). | Original concepts and all assets made by vito. No ripped sprites, sounds or names. No 1:1 mini-game mapping to the source game (the old GDD's mapping was removed). |
| **Nintendo reference** | Style inspiration only. | No Clubhouse Games assets, UI layouts, icons or sounds. |
| **Third-party assets** | Fonts, music, sfx and AI-generated art carry licences. | Keep a `docs/ASSET_LICENSES.md` once real assets exist; only CC0/own/commissioned work; check AI-tool terms. |
| **Personal data (Indonesia)** | Indonesian PDP Law 27/2022 and its 2026 implementing regulation apply if we process personal data of users in Indonesia. A rule on online child safety also exists. Toddler-themed games must not mean children are the audience. | Design for no accounts, no real names, no analytics beyond minimum, ephemeral rooms, no chat. Add a short privacy notice (ID/EN). VERIFY current obligations. |
| **Children's rules (Play / App Store)** | Audience is 15+ millennials/Gen Z. Appealing to under-13s triggers extra store and COPPA-style rules. | Declare a 13+/teen audience; avoid child-directed marketing. |
| **Online abuse** | Room codes can be guessed; no chat avoids moderation duty. | Long-enough random codes with expiry and rate limits, display names limited to a preset list or short filtered text. |
| **Server cost and cheating** | Public relay can be abused. | Tiny stateless relay, rate limiting, server decides winners. |
| **WebView latency** | Android WebView may lag on mashing and rhythm. | Phase 0 device test; Web Audio clock for rhythm; Godot only if a concrete test fails. |
| **Store policy** | Gyro/permission prompts, ads, in-app purchases add review work. | None planned. Revisit before monetising. |
