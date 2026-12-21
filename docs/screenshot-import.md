# Screenshot import

The reader is designed for the English LaTale client's white item tooltips.
Keep the full width of each enchant row, including the optional roll in
brackets. A missing title requires equipment confirmation. For a blurry
screenshot, try the original or crop it without enlarging the text.

The calculator accepts PNG, JPEG and WebP up to 8,192 pixels per side and
20 megapixels. It decodes the image on a canvas, transfers RGBA pixels to a
temporary web worker and keeps just the row previews for review. Closing or
replacing the image cancels the current scan. The browser never posts the
screenshot. Discord and the existing multipart endpoint use Sharp to decode
a single static image up to 8 MiB on the server.

## How a read works

1. `app/features/gear-score/screenshot/detect.js` joins nearby ink runs into
   text rows. It uses luminance to tolerate color shifts during compression.
2. `match.js` locates the “Lv.” prefix, fits the option label at independent
   horizontal and vertical scales, and reads the digits, decimal, percent unit
   and bracketed roll separately. It aligns the best title candidates a second
   time because enhancements can differ by just one digit.
3. `reader.js` groups rows by their own tooltip column, checks for internal
   gaps and looks for a bold title above each group. Set bonuses, base stats
   and awakenings have different formats.
4. `resolve.js` checks the literal option label and units for that item,
   translates printed to mechanical levels and checks any visible percentage
   against the maximum at that level. It preserves uncertain reads for
   review. Discord verifies each item independently. With no equipment hint,
   two readable titles for the same slot trigger a left/right comparison.
   The multipart endpoint still requires a single unambiguous item.
5. `review.js` keeps independent edits for each item. A skipped line disappears
   from the import. An untouched Lv.1 placeholder keeps a zero-valued slot.
   A real Lv.1 Badge roll scores normally. Scoring uses the calculator's own
   weights, which can vary by chosen weapon profile.

## Checking a result

When the screenshot shows two tooltips, select the item you want before
editing any rows. Keep its title in the crop when possible. A title helps
the reader distinguish formats for the same stat. For example, a Grendel
Helmet shows “Dual Accuracy”, while a Legendary Grendel Helmet shows
“Physical / Magic Accuracy” with a percent sign.

The equipped item in a comparison may omit the bracketed
[roll percentages](enchanting-mechanics.md#roll-percentages-in-tooltips).
The reader can still use the stat name, value and level. Some Lv.5 Nova
Stone options display “Lv. 2”. The reader checks the value, any visible
percentage and the surrounding levels to resolve the difference. Check
the level of each highlighted row before applying the item.

## Checks

Run `node --test tests/gear-image-*.test.js tests/max-roll-percent.test.js`.
The fixtures contain the comparison tooltip area and a separately rescaled
crop. Tests include another resize, asymmetric JPEG compression, WebP,
known missing brackets, misprinted levels, and title-less input. Synthetic
rows cover other series and formats. The catalog tests check the available
letters, the item artwork and the ratios against the scoring tables.
