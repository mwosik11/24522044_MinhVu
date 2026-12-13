# TASK_DECOMPOSITION — Exercise 0 (0.1 + 0.2)

## Legacy bug → fix
| Legacy (old slides) | Fixed in | How |
|---|---|---|
| `ReactDOM.render` (p.18) | `main.tsx` | `createRoot` + explicit `#root` guard |
| `useEffect([user, username])` (p.5) | `hooks/useAuth.ts` | subscribe once, `[]` deps, return unsubscribe |
| `<center>`, unlabelled `<Input>` | `components/AuthDialog.tsx` | native `<dialog>` + `<label htmlFor={useId()}>` |
| Firebase v8 namespaced API | `lib/firebase.ts` | Modular SDK |
| `form-data` import + manual boundary | `lib/api.ts` | native `FormData`, no manual Content-Type |
| `postDat` typo (p.27) | — | strict TypeScript rejects undeclared identifiers |
| missing `key` (p.23) | `components/Feed.tsx` | `key={post._id}` |
| clickable `<div className="post__option">` | `components/PostCard.tsx` | `<button aria-pressed>` |
| full `/posts` refetch on every event | `hooks/usePusherDelta.ts` | merge deltas, dedup by `_id` |

## Work breakdown ↔ commits
| Task | Description | Commit |
|---|---|---|
| T-01 | Scaffold, governance docs, strict TS + Vitest | 1–3 |
| T-02 | createRoot mount, template cleanup | 4 |
| T-03 | Zod-validated VITE_ env | 5 |
| T-04 | Auth schemas + tests | 6 |
| T-05 | Firebase modular + useAuth | 7 |
| T-06 | Accessible AuthDialog | 8 |
| T-07 | Post schemas + tests | 9 |
| T-08 | Feed reducer + tests | 10 |
| T-09 | usePusherDelta | 11 |
| T-10 | FormData API client + tests | 12 |
| T-11 | PostCard + Feed | 13 |
| T-12 | Composer + App wiring | 14 |

## Run
cp .env.example .env   # fill in real keys
npm install && npm run dev

## Quality gates
npm run typecheck && npm run lint && npm test && npm run build