# Discord gear-score companion

The Discord companion reads English LaTale tooltips and uses the same scoring rules as the web calculator. It supports the global, user-installed `/gear-score` command and a **Score gear** message action.

The integration is an outgoing Discord interaction webhook. It does not run a Gateway process, persistent worker, or queue. The webhook defers immediately, continues inside the Vercel request lifecycle, and edits that same Discord message when the snapshot is ready.

## Scoring gear

| Where to start | Result |
| --- | --- |
| `/gear-score` | Pick 1–10 screenshots in a [Discord upload form](https://docs.discord.com/developers/components/reference#file-upload). Results are private unless you specify `private: false`. |
| `/gear-score image:…` | Score one attachment directly. Results are public by default. Add `private: true` to keep them private. |
| **Apps → Score gear** on a message | Score the supported attachments on that message privately. Other files are skipped. |

Use static PNG, JPEG or WebP images up to 8 MiB each. Keep the title and all enchant rows visible. For one cropped image, supply the optional `equipment` hint together with `image`. The picker’s optional weapon profile affects only recognized Nova weapons. It cannot identify a cropped item.

### Reading results

- One verified piece gets a PNG snapshot, score, tier, DI, available projections and a calculator button. **Compare or add gear** opens the picker again. If a single screenshot fails, **Retry with optional hint** lets you reattach it and identify the item directly.
- Multiple pieces share one response. Numbers follow upload order. **#2L** and **#2R** are the left and right tooltips in screenshot 2. Select any numbered item to open its calculator link.
- Duplicate slots form comparison groups, including different series or identical copies. Groups rank by current DI, preserving upload order for ties. A projected winner is shown only if its minimum DI exceeds all other maximums at the displayed precision.
- Other eligible slots are ranked by estimated DI left to the planner benchmark at max level. Duplicate slots are excluded from this ranking until you choose a copy in the planner selector. Select one supported piece with at least three filled lines per slot. The preview leaves saved gear alone. Adopting a shared preview on the website replaces the current plan.
- Unreadable items get numbered retry guidance. Use **Add or retry gear** to send only replacements or add other gear. Verified scores stay in the original message. Further uploads are numbered after the retained items. The picker reserves room for two tooltips per new image, up to 20 scored pieces per message. An existing Nova weapon locks its profile for subsequent comparisons.

The app is registered as a global user-install command in guild, app-DM, and private-channel contexts. A user who installs it can invoke it in supported Discord contexts without installing a guild bot.

### Equipment hints

The 16 endgame choices cover `[sLv10] Weapons`, `[sLv5] Accessories`, `[9999] Armor`, `[9999] Badge 6`, and `[9000] Accessories`. For an sLv10 weapon, choose Direct, Hybrid, or Summon to match your build. The importer defaults to Hybrid when no weapon profile is supplied. Choose Stone for an elemental stone.

Replaced `[8000] Weapons`, `[6000] Armor`, `[7000] Accessories`, and `[3500] Badge 6` remain in the image-recognition and scoring catalog but are hidden from the menu. Their classification lives in `legacyGearCategories` in `app/utils/gear.js`; menu visibility does not change what screenshots can be evaluated. Previously registered commands can still submit these supported legacy hints while a command update propagates.

The older `[4000] Weapon` and `[5000] Accessories` categories require a readable title. They remain unavailable as equipment hints.

If equipment identity or any active enchant line cannot be verified, the command skips that piece and explains how to retry it.

## Discord application setup

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. On **General Information**, copy the Application ID and Public Key.
3. On **Installation**, enable **User Install** with the `applications.commands` scope. Guild installation is not required for this companion.
4. Create or reset the bot token long enough to register the command. Treat it as a secret.
5. Configure the deployed environment variables below and deploy the Nuxt app.
6. On **General Information**, set the Interactions Endpoint URL to:

   ```text
   https://YOUR_DEPLOYMENT/api/discord/interactions
   ```

   Discord verifies this endpoint with a signed PING.

7. After deploying the webhook, register both global commands from a trusted local shell. Repeat this when upgrading from the single-image version so Discord stops requiring the `image` option.

   ```bash
   node --env-file=.env.local scripts/register-discord-command.mjs
   ```

   The script prints a user-install URL after registration. Share that URL only with beta testers. The app does not need to be listed publicly.

Discord's global command updates can take time to propagate. The script updates each command by name and type, preserving other registered commands.

## Environment variables

Deploy these values:

```dotenv
DISCORD_APPLICATION_ID=
DISCORD_PUBLIC_KEY=
NUXT_PUBLIC_SITE_URL=https://latale.example
```

Use `DISCORD_BOT_TOKEN` only while running the registration script. It is not used by the webhook and should not be stored in Vercel.

`NUXT_PUBLIC_SITE_URL` supplies the “Open in the calculator” link. On Vercel, the production project URL is used as a fallback.

## Runtime behavior

The endpoint:

1. Reads the untouched request body, verifies Discord's Ed25519 signature, and rejects stale timestamps.
2. Answers PINGs, opens pickers and handles planner selections immediately.
3. Defers scoring within Discord's three-second deadline. An addition defers an update to the existing message.
4. Downloads and decodes one signed Discord attachment at a time. Each file and each detected comparison side is evaluated independently.
5. Edits the original response once. Single items use the snapshot renderer and batches use a compact embed with calculator links.

The bot decodes the attachment in memory and runs the same English tooltip reader as the website. Each stat, unit, enchant level, and optional bracketed percentage is checked against the equipment tables. A hint can identify a title-less crop or select one matching item in a comparison. A conflicting hint or ambiguous selection gets retry guidance.

Processing budgets are 15 seconds for one screenshot and 45 seconds for multiple screenshots. Each download has a 10-second cap. The final Discord edit has its own 15-second timeout. Cancellation is cooperative around decoding and synchronous scanning. On timeout the app returns completed scores and identifies skipped images. Interrupted deployments have no durable retry.

Each player starts with an allowance of 10 screenshots and recovers one every six seconds up to 10. A comparison screenshot costs one, even if both pieces are scored. The picker shows the current allowance, and submitting a batch reserves all its images together. Rejections, opening a picker, viewing a plan and unstarted images cost nothing. An attempted read counts even if the tooltip is unreadable.

Warm instances allow one active job per user and two jobs total, with short-lived interaction-ID replay suppression. These limits apply per instance and reset on a cold start.

## Security and privacy

- Never expose the bot token in client code. Keep Discord webhook configuration server-side.
- The bot token is registration-only. Rotate it immediately if it is exposed.
- Interaction requests are rejected before parsing unless their Discord signature is valid and recent. Warm instances also reject duplicate interaction IDs before starting image analysis.
- Attachment downloads allow only `cdn.discordapp.com` and `media.discordapp.net`, reject redirects, and enforce type, size, and dimension limits.
- Logs contain outcome codes and timings only. They do not include screenshots, interaction tokens, OCR text or values, equipment hints, or raw Discord user IDs.
- Screenshot processing stays on the server handling the command. No external recognition service receives the image.
- Only the requester can extend a score or use its planner selector. Subsequent interactions restore verified stats from the original message's calculator links and menu values. The server keeps no screenshot history. Anyone who receives a result link can see the encoded stats.
- Discord responses disable mentions so imported or generated text cannot ping users or roles.

## Smoke test

After registration has propagated:

1. Install the application with the printed user-install URL.
2. Run `/gear-score` in the app DM with a clear full-tooltip screenshot.
3. Confirm the deferred message is edited in place with one PNG, score, tier, and calculator link.
4. Repeat with `private: true` and confirm only the invoking user sees the response.
5. Try a screenshot with the title cropped, select `equipment`, and confirm the hint is used.
6. Try a screenshot whose visible title conflicts with the selected equipment and confirm the command asks for a corrected hint.
7. Test the Lv.5 Chestplate example from `tests/gear-evaluation.test.js` and confirm `73%`, tier `S`, and rating `6.93%`.
8. Try an ambiguous enchant row and confirm the command gives retry guidance instead of a score.
9. Verify the same user-installed command is available in a DM/GDM and a server channel where Discord permits user apps.
10. Open `/gear-score` with no options. Submit two copies of a slot, a different piece and a blurry image. Confirm one private reply, a ranked comparison, working item links and a numbered retry.
11. Add a replacement from the result and check that earlier verified scores remain. Try a two-tooltip screenshot without a hint and verify the left/right labels.
12. Select both copies for the planner, then just one. Confirm the first selection requests a choice and the second opens a read-only preview for eligible gear.
13. Use **Apps → Score gear** on a message with several images. Verify that the result is private.

## Troubleshooting

- **Discord rejects the endpoint URL:** confirm `DISCORD_PUBLIC_KEY` belongs to the same application as `DISCORD_APPLICATION_ID`, and confirm the deployment accepts `POST /api/discord/interactions`.
- **Unknown command:** run the registration script again and allow time for the global command to propagate.
- **The response stays on “thinking”:** inspect function logs for an outcome code. An interrupted serverless invocation has no queue retry.
- **The image is rejected:** upload a non-animated PNG, JPEG, or WebP under 8 MB and no larger than 8192 pixels per side.
- **The app is missing in a context:** confirm User Install and all three command contexts are enabled, then reinstall the app.
