---
description: Implement the leaderboard page, arena preview and visible Redis metadata.
---
1. Use one leaderboard service and shared ranking model for both surfaces. Match the Stitch preview, full podium, rows, active navigation, back button and mobile. Respect the design's top-three ordering visually while keeping logical rank order for screen readers.
2. Rank captions individually. Preserve server order, ties and repeated authors. Handle zero, one, two and many results. Keep long text readable. Highlight current user's best rank only with reliable ownership data. Never invent scores.
3. Read X-Cache and X-Cache-TTL from each actual leaderboard response. Accept HIT and MISS, validate nonnegative numeric seconds, preserve 0 and treat missing or invalid values as unknown. Display unavailable metadata without hiding rankings. If counting down, calculate from receipt time and clamp to zero. Never convert expiry into an inferred MISS.
4. Manual refresh must issue a fresh GET to the API with browser cache disabled. Avoid client query deduplication for a deliberate refresh after the previous request completes. Do not add a random server cache key. Disable refresh while pending. Keep previous results labeled stale on error and offer retry. Invalidate after post, vote or removal.
5. Test partial podium, same author twice, long content, missing headers, HIT, MISS, zero TTL, refresh and stale-response races. Confirm both layouts from Stitch.
