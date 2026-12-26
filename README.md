# LaTale Enchant Calculator

## About

The LaTale Enchant Calculator is a simple tool to evaluate the enchanted stats of your main equipment and rank them based on the % of potential damage increase (DI) they have with their current enchants vs the maximum possible DI for that item piece. Items are evaluated on a percentage basis and then given a tier ranking from F to SSS.

## Development

Use Node.js 26 LTS with npm. Run `npm ci` and `npm run dev` to start the calculator. Run `npm test` and `npm run build` to verify changes. The server uses Nitro 3 with native H3 handlers imported from `nitro/h3`.

The shadcn-vue components live in `app/components/ui`. Use `npx shadcn-vue@latest` for component maintenance. The build uses Tailwind's state variants in `app/styles/main.css` and does not require the CLI.

The npm overrides are scoped to upstream versions. They keep esbuild, tar and minimatch on patched releases, align Nuxt's Rolldown version with Nitro, and resolve the optional Vercel peer in unstorage. Recheck them with `npm ls --all` and `npm audit` when upgrading their parent packages.

## Usage

Select your desired type of equipment and respective armor piece, then the stats in your gear (when applicable if the type of equipment can have multiple different stats, otherwise it will default to the only existing stats) and insert your enchanted values on the input boxes besides the stats, or press the buttons below to quickly switch to preset configurations based on 90% score. To the right the calculator will display your item's DI, its percentage score and the respective tier. Detailed information on the quality of each enchant can be seen on the right while descriptors for each tier and stat enchanting priority will be displayed below.

## Import a screenshot

Paste or drop a PNG, JPEG or WebP directly on the calculator, or select **Import screenshot**. Include the English tooltip's title and its colored **Lv.** rows. A full game window works. When two items appear side by side, select either one to review its score.

Compare each original row with the detected stat, level, value and roll. You can correct a row, skip it, or set levels individually. For a crop without a title, confirm the equipment first. **Apply to calculator** transfers the selected item. Nova weapons use your selected Direct, Hybrid or Summon profile, with Hybrid as the default.

Browser imports run on your device and need no API key. The Discord command reads attachments on the bot server. See [the screenshot reader](docs/screenshot-import.md) for supported inputs and [enchanting mechanics](docs/enchanting-mechanics.md) for roll percentages, level caps and costs.

## Quality odds

Choose a target for the fully upgraded piece. Imported items use the series’ enchant methods, roll ranges and trade category. Sealable gear uses tradable prices even when the current copy cannot be traded. For manual entries and crops without a title, choose a series if more than one fits. **Compare trade types** keeps both sets of prices visible.

Leave unrolled values blank. In **Roll order & methods**, mark options already on the item as **Untouched Lv.1** and use **New line** for options you add. Compare methods on the same roll order, change them by line or optimize the order for the highest chance per copy. With one line left, the panel shows the minimum value needed on its first roll.

Enter how many matching copies you have to see the chance of at least one hit. The estimate assumes equally likely values within each range. The budget separates average roll costs across attempts from level upgrades on the one copy you keep. It excludes buying or recreating copies and raising the equipment’s enchant limit.

## Discord sign-in

Optional Discord sign-in is backed by Better Auth and one Turso database. Signed-in users get one gear planner saved across devices and can publish a stable, read-only URL that always shows the latest saved version of that planner. Every planner edit is still written to the current device first. Anonymous users keep the existing data-embedded snapshot links, and the calculator, upgrade workbench, image importer, share links, and Discord command remain publicly usable; calculator inputs, quality targets, and recent upgrade items remain browser-local.

See [docs/discord-auth.md](docs/discord-auth.md) for Discord OAuth, planner save behavior, conflict handling, Turso, migrations, local setup, and Vercel deployment. Production must use the Nuxt server build (`npm run build`), not static generation (`npm run generate`).

## Discord companion

Run `/gear-score` in Discord to pick up to 10 screenshots, or use **Apps → Score gear** on a message with attachments. Both default to private results. Attach an `image` directly to the slash command for a quick public snapshot, or add `private: true` to keep it private.

Copies of the same slot are compared by damage impact (DI), including two readable tooltips in a single screenshot. Each piece has its own calculator link. Add more gear to the result or select one copy per slot to preview in the planner. See [Discord setup and command registration](docs/discord-bot.md).
