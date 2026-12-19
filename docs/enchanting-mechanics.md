# Enchanting mechanics

The calculator scores enchanted stat lines. Success rates and material
costs help you plan future attempts and have no effect on a finished
item’s score.

## Roll percentages in tooltips

The bracketed percentage compares one enchant value to its maximum at the
line’s **current level**. For example, a Lv.2 Nova weapon with 180 Critical
Damage out of 201 shows **89%**. The percentage drops the fractional part
and stays between 1% and 100%.

| Percentage | Color |
| --- | --- |
| 1–69% | Gray |
| 70–89% | Orange |
| 90–100% | Red |

The equipped item in a comparison can omit the brackets. The calculator
still shows a percentage for each scored line with a known maximum.

## Option ranges and English tooltips

Each upgrade has its own range. Pleroma Attack/Intensity % gains up to
one point at Lv.3 and up to two more at Lv.4. The table shows maximum
values at each level.

| Piece and option | Lv.2 | Lv.3 | Lv.4 | Lv.5 |
| --- | ---: | ---: | ---: | ---: |
| Pleroma Weapon, Attack/Intensity % | 15 | 16 | 18 | — |
| Witch Crystal, Basic Stats % | 13 | 14 | 16 | — |
| Nova Weapon, Maximum Damage | 261 | 287 | 313 | 339 |
| Nova Stone, Strength/Magic %, Maximum HP % or Static Damage % | 14 | 15 | 16 | 17 |
| sLv5 Cloak, Attack/Intensity | 241 | 271 | 301 | 331 |
| sLv5 Earrings, Defense Penetration | 51 | 57 | 63 | 69 |
| sLv5 Accessories, Static Damage | 40,001 | 44,501 | 49,001 | 53,501 |

Mixed-level imports keep each rolled line's current level. Projections,
odds and plan saves apply only the upgrades remaining on that line. A
calculator link stores the highest level in `el` and the five slot levels
in `els`. Choosing a level in the calculator sets all lines to that level.

The planner preserves previously saved sLv5 Static Damage projections up to
the old 54,401 cap for review. Values above 53,501 stay unranked and need
correction before new cloud saves.

## Enchant flow

- All supported gear uses Platinum Hammers for enchanting.
- Each enchant attempt targets one stat line.
- A failed enchant destroys the item.
- Most non-Badge gear starts with four preallocated stat lines. Only gear level
  7000 or lower may start with three.
- Untouched Lv.1 lines have a starting value of 1 (0.1 for decimal stats).
- Most gear allows one additional player-selected stat line. Adding it is one
  enchant attempt, and a successful first enchant creates the line at Lv.2.
- Badge 6 starts with no preallocated lines. The player selects and enchants
  every line individually. These rolls begin and end at Lv.1.

Adding a line, raising an existing line's enchant level, and
enhancing the equipment itself are separate mechanics.

## Main gear rates and costs

Quality odds uses the recognized item's base-roll recipes. The listed
category is the variant's trade status, including sealable items. It does
not say whether the character can trade that particular copy today.
Manual entries and unidentified crops use the same rates when only one
series fits the piece. Otherwise you can choose a series or compare both
trade categories.
Shared links use `op` for the series and an optional five-digit `seed`
mask for untouched slots. The calculator looks up the costs locally.

These rates apply to the first roll, including an untouched Lv.1 line.
Upgrading a rolled line has a separate cost.

For the standard recipes, costs are per attempted line. Untradeable
variants such as Icarus, Mirror and plain Severance waive the Ely fee.
Grendel, Belial and Kaulini's equipment use the tradable rates.

| Method | Success rate | Tradable-item Ely | Platinum Hammers |
| ------ | -----------: | ----------------: | ---------------: |
| Normal |          50% |        50,000,000 |                1 |
| Super  |          60% |       100,000,000 |                2 |

Pleroma is sealable. Its Normal enchant has a 100% success rate and costs
one Platinum Hammer with no Ely fee.

## Special enchant

Special is available on eligible sLv gear. Recognized Legendary Grendel,
Belial and Severance items offer only Special for adding an option.

| Item variant | Success rate | Ely | Platinum Hammers |
| ------------ | -----------: | --: | ---------------: |
| Untradeable  |         100% |   0 |               10 |
| Tradable     |         100% |   0 |               30 |

## Raising an enchant level

For the five equipment groups in Quality odds, each step after the first
roll succeeds at 100% and uses one Platinum Hammer. The fee applies to
each level of each damaging line.

| Series | Ely per upgrade | Final level |
| --- | ---: | ---: |
| Pleroma | 0 | 4 |
| Emeraldia | 1,500,000,000 | 4 |
| Icarus, Mirror, Severance | 500,000,000 | 5 |
| Grendel, Belial, Kaulini and Legendary variants | 1,500,000,000 | 5 |

Emeraldia’s flat Static Damage costs no Ely to upgrade. Its percentage
variant has the regular fee. For Kaulini’s Silence, upgrading five Lv.2
lines to Lv.5 takes 15 Platinum Hammers and 22.5 billion Ely.

## Badge 6 rates and costs

Both Badge 6 series are untradeable. The level 9999 badge has these
fees. The level 3500 badge uses one hammer at 100% with no Ely. Badge
6 is outside the calculator's Quality odds tab.

| Method     | Success rate |               Ely | Platinum Hammers |
| ---------- | -----------: | ----------------: | ---------------: |
| 40% option |          40% |        50,000,000 |                1 |
| 50% option |          50% |       100,000,000 |                2 |

## Planning implications

- Untouched lines keep their starting point when you enchant them.
  Newly added lines can have a different range.
  For example, Kaulini's Maximum Damage has a 52–260 increment, so an
  untouched line can reach 261. On level 6000 and 7000 gear the selected
  rating preview assumes the fifth line was added. Only its base roll
  has the reduced maximum.
- Comparing trade types uses the category range. Once a series is
  selected, blank lines default to newly added options unless the screenshot
  showed an untouched option or you mark one yourself. The planner assumes
  you can attempt the chosen lines on each matching copy.
- The probability model assumes equally likely steps within each range.
  Actual in-game frequencies may differ. The calculation compares damage
  ratings before rounding. It counts one- and two-line outcomes directly.
  Larger combinations can group nearby values for a faster estimate.
- For multiple new lines on one item, attempts are sequential. The chance that
  the item survives all of them is the product of their success rates.
- One copy means another piece with the same entered lines before the remaining
  blank lines are attempted. It is not necessarily untouched.
- The odds plan stops attempting lines once the target is reached or the
  maximum remaining rolls can no longer reach it.
- Method comparisons use the same roll order. Average roll fees account
  for the chance of reaching each attempt. To estimate the total for one
  hit, divide the average roll fee per copy by the probability of hitting
  the target on that copy. Add upgrades on the successful copy once,
  weighting each possible stopping point by its share of successful runs.
  Exclude replacement copies, recreating their entered lines and raising
  the enchant limit.
- If one copy has probability `p` of hitting the target, the chance of at
  least one hit on `n` independent matching copies is `1 - (1 - p)^n`.
  The 50%, 90% and 95% buttons use the smallest whole number of copies
  that reaches the corresponding chance.

## Planner target guidance

- The default quality target uses the SSS threshold for the item's tier
  table against its fully upgraded benchmark. The score for the current
  item uses the selected enchant level and the upgrades on entered lines.
- For `[sLv5] Accessories`, the practical quick targets are 75%, 80%, and
  85%. Reaching 90% is exceptional and 100% is rarely practical.
- For `[9999] Armor`, 75% is a finished/endgame target and 77.5% is an
  exceptional upper quick target.
- Quick targets are recommendations only. The exact target input remains
  available for unusual plans. Gear families without documented practical
  targets do not show speculative quick-target percentages.

## Sources

The calculator follows the rules above where regional versions differ.
See the Korean [equipment guide](https://www.latale.com/Guide/System/19),
[50%/60%](https://www.latale.com/news/notice/view/3013),
[Rikimo](https://www.latale.com/news/notice/view/3600), and
[Badge 6](https://www.latale.com/news/notice/view/2718).
