# Stitch Design Map — Meme Battle Game App

Project: `Meme Battle Game App` (`projects/115040106897312178`)

| Stitch Screen | Node ID | Size | Implemented Surface |
| --- | --- | --- | --- |
| MEME BATTLE — Design System | `node_9911788770261056280` | 960x1440 | `client/src/index.css`, shared primitives in `src/components/ui/` |
| Battle Arena — Guest (Desktop) | `node_6051808848759390066` | 1440x1923 | `BattlePage` (`/`) in guest mode |
| Battle Arena — Authenticated Player (Desktop) | `node_13471741464151942489` | 1440x2275 | `BattlePage` (`/`) in player mode |
| Battle Arena — Admin (Desktop) | `node_11270497355873608234` | 1440x2356 | `BattlePage` (`/`) in admin mode with moderation strip & menu |
| Battle Arena (Desktop) | `node_798360936987545770` | 1280x1486 | Reference variant of `BattlePage` (`/`) |
| Battle Arena (Mobile) | `node_9719603089087253906` | 390x1243 | Responsive `BattlePage` (`/`) mobile layout |
| Leaderboard (Desktop) | `node_783216431853083689` | 1280x1341 | `LeaderboardPage` (`/leaderboard`) |
| Leaderboard (Mobile) | `node_14422837995087388769` | 390x884 | Responsive `LeaderboardPage` (`/leaderboard`) mobile layout |
| Sign-In Modal (Desktop) | `node_5297225441972548461` | 1440x1024 | `SignInModal` |
| Caption Dropped — Success Overlay (Desktop) | `node_1601117013752237784` | 1440x1464 | `CaptionSuccessOverlay` (desktop card variant) |
| Caption Dropped — Toast (Mobile) | `node_13848203595378330873` | 390x996 | `CaptionSuccessOverlay` (mobile toast variant) |
| Caption Voting — State Sheet | `node_5288644616439026868` | 1280x1264 | `CaptionCard` vote states (default, hover, pressed, voted, already voted, own caption, guest) |
| Remove Caption — Admin Modal (Desktop) | `node_3746962475318122304` | 1440x1024 | `RemoveCaptionModal` |
| Empty, Loading & Error States — Design Sheet | `node_6847063608142670966` | 1280x1785 | `StatusPanels` & `ArenaSkeletons` |

## Local Assets
- `client/src/assets/active-meme-challenge.jpg` — Extracted from embedded data URI in Stitch screen `node_6051808848759390066` (Confused orange tabby cat behind laptop).

## Typography & Palette Tokens
- Display / Headline: `"Bowlby One SC"`
- Body / Title / Label: `"Space Grotesk"` (weights 500, 700)
- Mono: `"Space Mono"` (weight 700)
- Solid palette: cream `#FFF9E8`, surface `#FFFFFF`, muted `#F0EDDF`, ink `#191919`, primary `#FFDA24`, secondary `#54BCFF`, success `#B9F54A`, danger `#FF5945`, accent-pink `#FF91AE`.
