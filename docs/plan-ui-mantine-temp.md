# Plan: unified minimalist UI on Mantine

Mantine for controls, Inter font, Tabler icons, almost monochrome (colour only for progress, course, danger). Custom widgets (tree, board, match test, fact effects) stay ours, restyled with Mantine vars.

- [x] 1. Setup + theme (`theme.ts`, `main.tsx`, Inter; no PostCSS preset — not needed)
- [x] 2. Tokens in `styles.css`, remove old control classes
- [x] 3. Header
- [x] 4. Explorer
- [x] 5. Board
- [x] 6. Side panel
- [x] 7. Tests (setup, quiz, match)
- [x] 8. Fact popup (compound Modal, classes via `classNames.content`)
- [x] 9. i18n: no icons in strings
- [x] 10. Docs (`app.md`, `conventions.md` → UI, `changelog.md`)
- [x] 11. Verify: build; headless Edge screenshots light/dark: fact modal, main + side panel, tests setup, quiz after Check, match
- [x] 12. Palette = level colours + red: success deep blue, difficulty yellow/green/light blue, no course stripes, no status/course badges in the side panel
- [ ] User review in the real browser; then commit
