# Mockups

**Chosen: `d-chosen.html`.** It combines Mockup B's frame and dashboard, Mockup C's pipeline board, and a funnel that tapers from New to Won. `docs/spec.md` section 4 now describes this design. A, B and C are kept for reference.

Three takes on the Dashboard and the Pipeline, drawn from `docs/spec.md` (section 4) and the brand skill. Each HTML file holds both screens at 1440px wide, with a full-page screenshot beside it. They use the same sample data, which is consistent with itself: open pipeline $1,284,500 (USD), expected revenue $565,825 (USD), won this month $186,400 (USD).

The files load fonts from Google Fonts, so open them with an internet connection. The app itself will bundle its fonts (spec, Concern 4).

| File | Idea | Where it departs from the first spec (before D was chosen) |
|---|---|---|
| `a-panels.html` | The spec as written: light sidebar, a 12-column grid of white panels, stage columns on a darker tint. Shows a chart tooltip, a drop placeholder and the Undo toast. | None: A was the first spec as written. |
| `b-midnight.html` | A Midnight sidebar. Charts sit on the left, with a rail on the right holding follow-ups and recent activity. Headline figures share one panel. Stage columns are white, and Won and Lost are narrow. The pipeline adds filter chips. | Dark sidebar. Dashboard order changes: the follow-ups move up to sit beside the charts. Follow-ups are marked done with a checkbox rather than a Done button. Filter chips on the pipeline (Late only, Closing this month) are not in the spec. |
| `c-topbar.html` | Navigation across the top. The open pipeline figure gets a dark tile, every figure has a trend line, and the follow-ups sit beside the revenue chart. A stage summary bar runs above the board, and cards show the contact's initials. | Top navigation instead of the 232px sidebar. Trend lines on the figures, a 6- or 12-month toggle and a revenue summary are not in the spec. Won and Lost columns use a dashed outline. |
| `d-chosen.html` | **The chosen direction.** B's Midnight sidebar and dashboard layout, a funnel drawn top down as tapering bands, and C's board: a stage summary bar in the header, tinted open columns, and dashed Won and Lost columns. Cards show the contact's initials, value, probability and close date. | Matches the current spec. B's search box across all records is left out (spec, Concern 14). |
