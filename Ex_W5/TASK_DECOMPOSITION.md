# TASK_DECOMPOSITION.md — Lab 5 WBS

| #    | Sub-task                                                        | Exercise     | Kiểm chứng                                       | Commit |
| ---- | --------------------------------------------------------------- | ------------ | ------------------------------------------------ | ------ |
| T-01 | Governance: rules, WBS, .gitignore                              | Setup        | File tồn tại                                     | 1      |
| T-02 | Scaffold Vite React 19 + design tokens                          | Setup        | `npm run dev` hiện trang                         | 2      |
| T-03 | Pure `appReducer` + Split Context                               | Ex 0.1       | Reducer không side-effect                        | 3      |
| T-04 | ThemeToggle chỉ dùng dispatch + sync `dataset.theme`            | Ex 0.1       | `<html data-theme>` đổi khi bấm                  | 4      |
| T-05 | Derived pagination + filter + container queries                 | Ex 0.2       | Không có useEffect trong EvidenceGrid            | 5      |
| T-06 | Ghép shell Sprint 1 (TabNav + EvidenceGrid)                     | Sprint 1     | Profiler: ThemeToggle không render khi đổi trang | 6      |
| T-07 | Scaffold Express 5 + kết nối Mongoose 8 qua env                 | Setup server | `GET /api/health` → `{ ok: true }`               | 7      |
| T-08 | Schema EvidenceReel + PATCH `$inc` + seed                       | Ex 1.2       | 20 request song song → +20                       | 8      |
| T-09 | ReelFeed 4 trạng thái + ReelCard IntersectionObserver + marquee | Ex 1.1       | Reel ra khỏi viewport thì pause                  | 9      |
| T-10 | Nút Endorse optimistic + tab Reels                              | Sprint 2     | Bấm liên tục, số khớp DB                         | 10     |
| T-11 | Message schema + routes + verifyFirebaseToken                   | Ex 2.2       | POST thiếu token → 401                           | 11     |
| T-12 | Change Stream → Pusher có tự kết nối lại                        | Ex 2.2       | Insert bằng Atlas UI → client nhận               | 12     |
| T-13 | Firebase v10 modular + useAuthSync + AuthButton                 | Ex 2.1       | Đăng nhập Google OK                              | 13     |
| T-14 | useRealtimeRoom không leak + useRoomHistory                     | Ex 2.1       | DevTools WS: 1 socket / 20 tin                   | 14     |
| T-15 | ChatWorkspace (@container 600px, aria-live)                     | Sprint 3     | Màn 375px: có drawer                             | 15     |
| T-16 | WebMCP read-only `searchEvidenceClips`                          | Ex 3.1       | Gỡ tool khi unmount                              | 16     |
| T-17 | Consent dialog + `sendSupportMessage` + llms.txt/robots.txt     | Ex 3.2       | Agent gọi tool → hiện dialog                     | 17     |
| T-18 | README ánh xạ + AI_FAILURE_AUDIT                                | Docs         | —                                                | 18     |

> Quy tắc: mỗi lần prompt AI chỉ cho đúng 1 dòng trong bảng.
| T-19 | Dev-only WebMCP mock để kiểm thử tool khi trình duyệt chưa hỗ trợ | Ex 3.1 + 3.2 | __webmcp.call() + consent dialog | 19 |
