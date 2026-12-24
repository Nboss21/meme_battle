---
description: Read the selected Stitch project and map all screens to frontend components.
---
1. Discover available Stitch MCP tools by capability. Use list projects, list screens and get screen equivalents with the actual schemas. Read only the selected project. Paginate when necessary. Never regenerate or mutate designs.
2. Create or update client-relative docs/stitch-map.md with project ID, frame title and ID, viewport, page or state, reusable components, asset needs and implementation status. Keep private download URLs out of docs. Match by visual content when titles differ. Record superseded variants and rationale.
3. Inspect screenshots and exported markup for desktop, mobile, states and overlays. Extract spacing, breakpoints, font weights, border widths, shadows, icons, mascot, imagery and crops. Use matching desktop/mobile pairs. Do not infer a new route from a modal or duplicate artboard.
4. Save permitted individual assets locally. Verify MIME, image dimensions and broken links. Avoid unsafe SVG content. If MCP lacks screenshots, request the affected exports and continue with available references. Explicitly mark any approximation.
5. Map guest and player arena to /, rankings to /leaderboard, login and delete to dialogs, other states to components. Record every additional frame and implement in-scope variations. Flag features requiring unknown backend capabilities. Update this map as each screen is verified.
