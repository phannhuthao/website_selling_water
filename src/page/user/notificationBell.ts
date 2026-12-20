import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const h = React.createElement;

const API_URL = "http://localhost:3000";
const POLL_MS = 30000; // cứ 30 giây kiểm tra thông báo mới một lần

interface Notice {
  id: number;
  title: string;
  message: string; // nội dung phản hồi của admin
  original?: string; // ý kiến gốc của người dùng
  createdAt: number;
  read: boolean;
}

function getUserId(): number | null {
  try {
    const raw = sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as { id: number }).id : null;
  } catch {
    return null;
  }
}

async function api<T>(path: string, options: { method?: string } = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: { "Content-Type": "application/json", "x-user-id": String(getUserId() ?? "") },
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "Thao tác thất bại!");
  }

  return result as T;
}

// "5 phút trước", "2 giờ trước", hoặc ngày tháng nếu đã lâu
function timeAgo(value: number): string {
  const diff = Date.now() - value;
  const minute = 60 * 1000;

  if (diff < minute) return "Vừa xong";
  if (diff < 60 * minute) return `${Math.floor(diff / minute)} phút trước`;
  if (diff < 24 * 60 * minute) return `${Math.floor(diff / (60 * minute))} giờ trước`;
  if (diff < 7 * 24 * 60 * minute) return `${Math.floor(diff / (24 * 60 * minute))} ngày trước`;

  return new Date(value).toLocaleDateString("vi-VN");
}

// Biểu tượng hộp thư (inbox)
const InboxIcon = (size = 22) =>
  h(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
    },
    h("polyline", { key: 1, points: "22 12 16 12 14 15 10 15 8 12 2 12" }),
    h("path", { key: 2, d: "M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" })
  );

const styles = `
  .bell-wrap {
    position: relative;
  }

  .bell-panel {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    z-index: 30;
    display: flex;
    flex-direction: column;
    width: min(390px, calc(100vw - 32px));
    max-height: min(520px, calc(100vh - 110px));
    overflow: hidden;
    border: 1px solid rgba(43, 26, 18, 0.08);
    border-radius: 20px;
    background: var(--milk, #fffaf2);
    box-shadow: 0 24px 50px -16px rgba(43, 26, 18, 0.4);
    color: var(--espresso, #2b1a12);
    animation: bell-in 0.18s ease-out;
  }

  .bell-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px 12px;
  }

  .bell-title {
    margin: 0;
    font-family: var(--serif, Georgia, serif);
    font-size: 19px;
    font-weight: 900;
  }

  .bell-link {
    padding: 4px 8px;
    border: none;
    border-radius: 8px;
    background: none;
    color: var(--caramel-dark, #a8642f);
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }

  .bell-link:hover:not(:disabled) {
    background: rgba(43, 26, 18, 0.06);
  }

  .bell-link:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .bell-list {
    flex: 1;
    margin: 0;
    padding: 0 8px 8px;
    overflow-y: auto;
    list-style: none;
  }

  .bell-item {
    display: block;
    width: 100%;
    padding: 12px 12px 12px 26px;
    position: relative;
    border: none;
    border-radius: 14px;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: background 0.2s;
  }

  .bell-item:hover {
    background: var(--cream-2, #f3e8d8);
  }

  .bell-item.unread {
    background: rgba(201, 129, 74, 0.12);
  }

  .bell-item.unread::before {
    content: '';
    position: absolute;
    top: 18px;
    left: 11px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--caramel-dark, #a8642f);
  }

  .bell-item-title {
    display: block;
    margin-bottom: 2px;
    font-size: 14px;
    font-weight: 700;
  }

  .bell-item-text {
    margin: 0;
    color: var(--muted, #7a6a5e);
    font-size: 13.5px;
    line-height: 1.5;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .bell-item-text.clamp {
    display: -webkit-box;
    overflow: hidden;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .bell-item-original {
    margin: 8px 0 0;
    padding: 8px 12px;
    border-left: 3px solid var(--caramel, #c9814a);
    border-radius: 6px;
    background: rgba(43, 26, 18, 0.05);
    color: var(--muted, #7a6a5e);
    font-size: 12.5px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .bell-item-time {
    display: block;
    margin-top: 6px;
    color: var(--muted, #7a6a5e);
    font-size: 12px;
  }

  .bell-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 32px 20px 36px;
    color: var(--muted, #7a6a5e);
    font-size: 14px;
    text-align: center;
  }

  .bell-empty strong {
    color: var(--espresso, #2b1a12);
    font-family: var(--serif, Georgia, serif);
    font-size: 17px;
  }

  .bell-foot {
    padding: 10px 14px;
    border-top: 1px solid rgba(43, 26, 18, 0.08);
    text-align: center;
  }

  .bell-wrap button:focus-visible {
    outline: 2px solid var(--caramel-dark, #a8642f);
    outline-offset: 2px;
  }

  @keyframes bell-in {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bell-panel {
      animation: none;
    }
  }
`;

// Biểu tượng hộp thư trên header: hiện số thông báo chưa đọc, bấm vào để xem và đọc phản hồi của admin
export function NotificationBell(): React.ReactElement | null {
  const navigate = useNavigate();
  const userId = getUserId();

  const [items, setItems] = useState<Notice[]>([]);
  const [open, setOpen] = useState<boolean>(false);
  const [loaded, setLoaded] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const unread = items.filter((item) => !item.read).length;

  const load = useCallback(async () => {
    try {
      setItems(await api<Notice[]>("/api/notifications"));
    } catch {
      // Lỗi mạng: giữ nguyên danh sách cũ, lần sau thử lại
    } finally {
      setLoaded(true);
    }
  }, []);

  // Tải thông báo khi mở trang, rồi cứ 30 giây (hoặc khi quay lại tab) kiểm tra lại
  useEffect(() => {
    if (userId === null) {
      return;
    }

    load();

    const timer = window.setInterval(load, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) {
        load();
      }
    };

    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, load]);

  // Bấm ra ngoài hoặc nhấn Esc thì đóng hộp thư
  useEffect(() => {
    if (!open) {
      return;
    }

    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (userId === null) {
    return null;
  }

  const toggle = () => {
    setOpen((current) => !current);
    load();
  };

  // Bấm vào một thông báo: mở rộng để đọc đầy đủ và đánh dấu đã đọc
  const handleItem = async (item: Notice) => {
    setExpandedId((current) => (current === item.id ? null : item.id));

    if (!item.read) {
      setItems((list) => list.map((n) => (n.id === item.id ? { ...n, read: true } : n)));

      try {
        await api(`/api/notifications/${item.id}/read`, { method: "POST" });
      } catch {
        // Không đánh dấu được: lần tải sau sẽ cập nhật lại
      }
    }
  };

  const handleReadAll = async () => {
    setItems((list) => list.map((n) => ({ ...n, read: true })));

    try {
      await api("/api/notifications/read-all", { method: "POST" });
    } catch {
      load();
    }
  };

  return h(
    "div",
    { ref: wrapRef, className: "bell-wrap" },
    h("style", null, styles),
    h(
      "button",
      {
        className: "action-btn",
        type: "button",
        title: "Hộp thư thông báo",
        "aria-label": unread > 0 ? `Hộp thư thông báo, ${unread} chưa đọc` : "Hộp thư thông báo",
        "aria-haspopup": "dialog",
        "aria-expanded": open,
        onClick: toggle,
      },
      InboxIcon(),
      unread > 0 ? h("span", { className: "cart-badge" }, unread > 99 ? "99+" : unread) : null
    ),
    open
      ? h(
          "div",
          { className: "bell-panel", role: "dialog", "aria-label": "Hộp thư thông báo" },
          h(
            "div",
            { className: "bell-head" },
            h("h2", { className: "bell-title" }, "Hộp thư"),
            h("button", { className: "bell-link", type: "button", disabled: unread === 0, onClick: handleReadAll }, "Đánh dấu đã đọc tất cả")
          ),
          items.length === 0
            ? h(
                "div",
                { className: "bell-empty" },
                InboxIcon(36),
                h("strong", null, loaded ? "Chưa có thông báo nào" : "Đang tải..."),
                loaded ? h("p", { style: { margin: 0 } }, "Khi admin phản hồi ý kiến của bạn, thông báo sẽ hiện ở đây.") : null
              )
            : h(
                "ul",
                { className: "bell-list" },
                ...items.map((item) => {
                  const expanded = expandedId === item.id;

                  return h(
                    "li",
                    { key: item.id },
                    h(
                      "button",
                      {
                        className: item.read ? "bell-item" : "bell-item unread",
                        type: "button",
                        "aria-expanded": expanded,
                        onClick: () => handleItem(item),
                      },
                      h("span", { className: "bell-item-title" }, item.title),
                      h("p", { className: expanded ? "bell-item-text" : "bell-item-text clamp" }, item.message),
                      expanded && item.original ? h("p", { className: "bell-item-original" }, `Ý kiến của bạn: ${item.original}`) : null,
                      h("span", { className: "bell-item-time" }, timeAgo(item.createdAt))
                    )
                  );
                })
              ),
          h(
            "div",
            { className: "bell-foot" },
            h(
              "button",
              {
                className: "bell-link",
                type: "button",
                onClick: () => {
                  setOpen(false);
                  navigate("/contact");
                },
              },
              "Gửi góp ý mới"
            )
          )
        )
      : null
  );
}

export default NotificationBell;