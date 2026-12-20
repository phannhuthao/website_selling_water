import React, { useEffect, useMemo, useRef, useState } from "react";

const h = React.createElement;

const API_URL = "http://localhost:3000";
const PER_VIEW = 10; // mỗi lần hiện 10 liên hệ, bấm "Xem thêm" để hiện tiếp
const MAX_REPLY = 1000;

interface ContactItem {
  id: number;
  topic: string;
  message: string;
  rating: number;
  image?: string; // ảnh người dùng đính kèm
  createdAt: number;
  status: "new" | "replied";
  reply?: { text: string; repliedAt: number };
  user: { id: number; name: string; email: string; image?: string };
}

type Filter = "all" | "new" | "replied";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "new", label: "Chưa trả lời" },
  { key: "replied", label: "Đã trả lời" },
];

/* ========== Hàm hỗ trợ ========== */

// Lấy admin đang đăng nhập (do login.ts lưu)
function getAdminId(): number | undefined {
  try {
    const raw = sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as { id: number }).id : undefined;
  } catch {
    return undefined;
  }
}

// Gọi API quản lý liên hệ, kèm id admin để server kiểm tra quyền
async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "x-admin-id": String(getAdminId() ?? ""),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "Thao tác thất bại!");
  }

  return result as T;
}

function formatDateTime(value: number): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${date.toLocaleDateString("vi-VN")} · ${date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
}

const StarSvg = (size: number) =>
  h(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true },
    h("path", { d: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" })
  );

// Hàng 5 sao hiển thị số sao người dùng đã chấm
function StarRow(props: { value: number }): React.ReactElement {
  const row = () => [0, 1, 2, 3, 4].map((i) => h("span", { key: i, style: { display: "flex" } }, StarSvg(16)));

  return h(
    "span",
    { className: "ac-stars", role: "img", "aria-label": `${props.value} trên 5 sao` },
    h("span", { className: "ac-stars-bg", "aria-hidden": true }, ...row()),
    h("span", { className: "ac-stars-fg", "aria-hidden": true, style: { width: `${(props.value / 5) * 100}%` } }, ...row())
  );
}

// Ảnh đại diện của người gửi; không có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu của tên
function Avatar(props: { name: string; image?: string }): React.ReactElement {
  const [failed, setFailed] = useState<boolean>(false);

  return props.image && !failed
    ? h("img", { className: "ac-avatar", src: props.image, alt: "", onError: () => setFailed(true) })
    : h("span", { className: "ac-avatar ac-avatar-fallback", "aria-hidden": true }, (props.name || "?").trim().charAt(0).toUpperCase());
}

// Xem ảnh đính kèm cỡ lớn: nhấn Esc hoặc bấm ra ngoài để đóng
function Lightbox(props: { src: string; onClose: () => void }): React.ReactElement {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(props.onClose);
  onCloseRef.current = props.onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, []);

  return h(
    "div",
    {
      className: "ac-lightbox",
      role: "dialog",
      "aria-modal": true,
      "aria-label": "Ảnh đính kèm",
      onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          props.onClose();
        }
      },
    },
    h("img", { src: props.src, alt: "Ảnh người dùng đính kèm" }),
    h("button", { ref: closeRef, className: "ac-lightbox-close", type: "button", "aria-label": "Đóng ảnh", onClick: props.onClose }, "×")
  );
}

/* ========== Thẻ một liên hệ: nội dung + khung trả lời ========== */

function ContactCard(props: {
  item: ContactItem;
  onReplied: (item: ContactItem) => void;
  onOpenImage: (src: string) => void;
}): React.ReactElement {
  const { item, onReplied, onOpenImage } = props;
  const [text, setText] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const trimmed = text.trim();

    if (!trimmed) {
      setError("Vui lòng nhập nội dung phản hồi!");
      return;
    }

    setSending(true);

    try {
      const result = await api<{ contact: ContactItem }>(`/api/contacts/${item.id}/reply`, {
        method: "POST",
        body: { text: trimmed },
      });

      onReplied(result.contact);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSending(false);
    }
  };

  return h(
    "article",
    { className: `ac-item ${item.status}`, "aria-label": `Liên hệ của ${item.user.name}` },

    // Người gửi
    h(
      "div",
      { className: "ac-item-head" },
      h(
        "div",
        { className: "ac-who" },
        h(Avatar, { key: item.user.image ?? "none", name: item.user.name, image: item.user.image }),
        h("div", null, h("strong", { className: "ac-name" }, item.user.name), h("small", { className: "ac-email" }, item.user.email))
      ),
      h(
        "div",
        { className: "ac-tags" },
        h("span", { className: "ac-topic" }, item.topic),
        h("span", { className: `ac-status ${item.status}` }, item.status === "replied" ? "Đã trả lời" : "Chưa trả lời")
      )
    ),

    // Nội dung ý kiến, số sao và ảnh đính kèm
    item.rating > 0 ? h("div", { className: "ac-rating" }, StarRow({ value: item.rating }), h("span", null, `${item.rating}/5 sao`)) : null,
    h("p", { className: "ac-message" }, item.message),
    item.image
      ? h(
          "button",
          { className: "ac-thumb", type: "button", "aria-label": "Xem ảnh đính kèm", onClick: () => onOpenImage(item.image as string) },
          h("img", { src: item.image, alt: "" })
        )
      : null,
    h("span", { className: "ac-time" }, `Gửi lúc ${formatDateTime(item.createdAt)}`),

    // Phản hồi của admin (đã trả lời) hoặc khung để trả lời
    item.reply
      ? h(
          "div",
          { className: "ac-reply" },
          h("strong", null, `Phản hồi của bạn · ${formatDateTime(item.reply.repliedAt)}`),
          h("p", null, item.reply.text)
        )
      : h(
          "form",
          { className: "ac-reply-form", noValidate: true, onSubmit: handleSubmit },
          h("label", { className: "ac-reply-label", htmlFor: `ac-reply-${item.id}` }, "Trả lời người dùng"),
          h("textarea", {
            id: `ac-reply-${item.id}`,
            className: "ac-textarea",
            value: text,
            maxLength: MAX_REPLY,
            placeholder: "Nhập nội dung phản hồi. Người dùng sẽ nhận được thông báo trong hộp thư của họ.",
            onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value),
          }),
          error ? h("p", { className: "ac-error", role: "alert" }, error) : null,
          h(
            "div",
            { className: "ac-reply-foot" },
            h("span", { className: "ac-count" }, `${text.length}/${MAX_REPLY}`),
            h("button", { className: "ac-send", type: "submit", disabled: sending }, sending ? "Đang gửi..." : "Gửi phản hồi")
          )
        )
  );
}

/* ========== Giao diện ========== */

const styles = `
  .ac-tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 20px;
  }

  .ac-tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 18px;
    border: 1.5px solid rgba(43, 26, 18, 0.2);
    border-radius: 999px;
    background: #fff;
    color: #2b1a12;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
  }

  .ac-tab:hover:not([aria-pressed='true']) {
    border-color: #a8642f;
    color: #a8642f;
  }

  .ac-tab[aria-pressed='true'] {
    border-color: #2b1a12;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .ac-tab-count {
    min-width: 22px;
    padding: 1px 7px;
    border-radius: 999px;
    background: rgba(43, 26, 18, 0.1);
    font-size: 12px;
    text-align: center;
  }

  .ac-tab[aria-pressed='true'] .ac-tab-count {
    background: rgba(255, 255, 255, 0.2);
  }

  .ac-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ac-item {
    padding: 22px 24px;
    border: 1px solid rgba(43, 26, 18, 0.07);
    border-left: 5px solid #f59e0b;
    border-radius: 22px;
    background: #fffaf2;
    box-shadow: 0 10px 30px -20px rgba(43, 26, 18, 0.4);
    color: #2b1a12;
  }

  .ac-item.replied {
    border-left-color: #3fae7a;
  }

  .ac-item-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px 16px;
  }

  .ac-who {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }

  .ac-avatar {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    border: 2px solid #c9814a;
    border-radius: 50%;
    object-fit: cover;
  }

  .ac-avatar-fallback {
    display: grid;
    place-items: center;
    background: #c9814a;
    color: #2b1a12;
    font-size: 20px;
    font-weight: 700;
  }

  .ac-name {
    display: block;
    font-size: 16px;
    overflow-wrap: anywhere;
  }

  .ac-email {
    display: block;
    color: #7a6a5e;
    font-size: 13px;
    overflow-wrap: anywhere;
  }

  .ac-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .ac-topic {
    padding: 4px 12px;
    border-radius: 999px;
    background: #f1dfcb;
    color: #6b3f1d;
    font-size: 12px;
    font-weight: 700;
  }

  .ac-status {
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
  }

  .ac-status.new {
    background: #fdecc8;
    color: #7a4b00;
  }

  .ac-status.replied {
    background: #e4efe0;
    color: #1f4d37;
  }

  .ac-rating {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 14px;
    color: #7a6a5e;
    font-size: 13.5px;
    font-weight: 600;
  }

  .ac-stars {
    position: relative;
    display: inline-flex;
  }

  .ac-stars-bg,
  .ac-stars-fg {
    display: inline-flex;
  }

  .ac-stars-bg {
    color: #d9cfc4;
  }

  .ac-stars-fg {
    position: absolute;
    top: 0;
    left: 0;
    overflow: hidden;
    color: #f5a524;
    white-space: nowrap;
  }

  .ac-stars svg {
    flex-shrink: 0;
  }

  .ac-message {
    margin: 12px 0 0;
    color: #2b1a12;
    font-size: 15px;
    line-height: 1.65;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .ac-thumb {
    display: block;
    margin-top: 14px;
    padding: 0;
    overflow: hidden;
    border: 2px solid transparent;
    border-radius: 16px;
    background: #f3e8d8;
    cursor: zoom-in;
    transition: border-color 0.2s;
  }

  .ac-thumb:hover {
    border-color: #c9814a;
  }

  .ac-thumb img {
    display: block;
    width: 160px;
    height: 120px;
    object-fit: cover;
  }

  .ac-time {
    display: block;
    margin-top: 12px;
    color: #7a6a5e;
    font-size: 12.5px;
  }

  .ac-reply {
    margin-top: 16px;
    padding: 14px 18px;
    border-left: 4px solid #3fae7a;
    border-radius: 12px;
    background: #eaf3e6;
  }

  .ac-reply strong {
    display: block;
    margin-bottom: 4px;
    color: #1f4d37;
    font-size: 13px;
  }

  .ac-reply p {
    margin: 0;
    color: #2b1a12;
    font-size: 14.5px;
    line-height: 1.6;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .ac-reply-form {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 16px;
    padding-top: 16px;
    border-top: 1px dashed rgba(43, 26, 18, 0.2);
  }

  .ac-reply-label {
    font-size: 13px;
    font-weight: 700;
  }

  .ac-textarea {
    width: 100%;
    min-height: 92px;
    padding: 12px 16px;
    border: 1.5px solid rgba(43, 26, 18, 0.2);
    border-radius: 14px;
    outline: none;
    background: #fff;
    color: #2b1a12;
    font: inherit;
    font-size: 14.5px;
    line-height: 1.55;
    resize: vertical;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .ac-textarea:focus {
    border-color: #c9814a;
    box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.2);
  }

  .ac-reply-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .ac-count {
    color: #7a6a5e;
    font-size: 12.5px;
  }

  .ac-send {
    padding: 10px 24px;
    border: none;
    border-radius: 999px;
    background: #2b1a12;
    color: #fbf5ec;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .ac-send:hover:not(:disabled) {
    background: #a8642f;
  }

  .ac-send:disabled {
    background: #8d8177;
    cursor: not-allowed;
  }

  .ac-error {
    margin: 0;
    padding: 10px 14px;
    border-radius: 10px;
    background: #fbe3df;
    color: #8f2418;
    font-size: 14px;
  }

  .ac-status-text {
    margin: 0;
    padding: 56px 16px;
    color: #7a6a5e;
    font-size: 15px;
    text-align: center;
  }

  .ac-more {
    display: block;
    margin: 20px auto 0;
    padding: 10px 26px;
    border: 1.5px solid rgba(43, 26, 18, 0.3);
    border-radius: 999px;
    background: transparent;
    color: #2b1a12;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }

  .ac-more:hover {
    background: #2b1a12;
    color: #fbf5ec;
  }

  .ac-lightbox {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: grid;
    place-items: center;
    padding: 24px;
    background: rgba(20, 12, 8, 0.85);
    animation: ac-fade 0.2s ease-out;
  }

  .ac-lightbox img {
    max-width: min(920px, 100%);
    max-height: calc(100vh - 80px);
    border-radius: 14px;
    object-fit: contain;
    box-shadow: 0 30px 80px rgba(0, 0, 0, 0.5);
  }

  .ac-lightbox-close {
    position: absolute;
    top: 18px;
    right: 22px;
    width: 44px;
    height: 44px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: rgba(255, 250, 242, 0.95);
    color: #2b1a12;
    font-size: 26px;
    line-height: 1;
    cursor: pointer;
  }

  .ac-toast {
    position: fixed;
    top: 16px;
    left: 50%;
    z-index: 70;
    max-width: calc(100vw - 32px);
    padding: 12px 20px;
    border-radius: 12px;
    background: #2b1a12;
    box-shadow: 0 10px 30px rgba(43, 26, 18, 0.4);
    color: #fbf5ec;
    font-size: 14.5px;
    transform: translateX(-50%);
    animation: ac-drop 0.25s ease-out;
  }

  @keyframes ac-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes ac-drop {
    from {
      opacity: 0;
      transform: translate(-50%, -12px);
    }
    to {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }

  .ac-tab:focus-visible,
  .ac-thumb:focus-visible,
  .ac-send:focus-visible,
  .ac-more:focus-visible,
  .ac-lightbox-close:focus-visible {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  @media (max-width: 600px) {
    .ac-item {
      padding: 18px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ac-lightbox,
    .ac-toast {
      animation: none;
    }
  }
`;

export default function Contact(): React.ReactElement {
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [filter, setFilter] = useState<Filter>("all");
  const [visible, setVisible] = useState<number>(PER_VIEW);
  const [lightbox, setLightbox] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  // Lấy toàn bộ liên hệ từ server
  useEffect(() => {
    const controller = new AbortController();

    api<ContactItem[]>("/api/contacts", { signal: controller.signal })
      .then((list) => {
        setContacts(list);
        setIsLoading(false);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!");
        setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  // Thông báo nhỏ tự tắt sau 4 giây
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const counts = useMemo(
    () => ({
      all: contacts.length,
      new: contacts.filter((item) => item.status === "new").length,
      replied: contacts.filter((item) => item.status === "replied").length,
    }),
    [contacts]
  );

  // Liên hệ chưa trả lời nằm trên cùng, trong mỗi nhóm thì mới nhất ở trên
  const shown = useMemo(() => {
    const list = filter === "all" ? [...contacts] : contacts.filter((item) => item.status === filter);

    return list.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "new" ? -1 : 1;
      }
      return b.createdAt - a.createdAt;
    });
  }, [contacts, filter]);

  const handleReplied = (updated: ContactItem) => {
    setContacts((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    setNotice(`Đã gửi phản hồi cho ${updated.user.name}. Họ sẽ nhận được thông báo trong hộp thư.`);
  };

  const handleFilter = (next: Filter) => {
    setFilter(next);
    setVisible(PER_VIEW);
  };

  let content: React.ReactNode;

  if (isLoading) {
    content = h("p", { className: "ac-status-text" }, "Đang tải danh sách liên hệ...");
  } else if (errorMessage) {
    content = h("p", { className: "ac-status-text", role: "alert", style: { color: "#b3261e" } }, errorMessage);
  } else if (shown.length === 0) {
    content = h("p", { className: "ac-status-text" }, contacts.length === 0 ? "Chưa có liên hệ nào từ người dùng." : "Không có liên hệ nào trong mục này.");
  } else {
    content = h(
      React.Fragment,
      null,
      h(
        "ul",
        { className: "ac-list" },
        ...shown.slice(0, visible).map((item) =>
          h("li", { key: item.id }, h(ContactCard, { item, onReplied: handleReplied, onOpenImage: setLightbox }))
        )
      ),
      shown.length > visible
        ? h("button", { className: "ac-more", type: "button", onClick: () => setVisible((count) => count + PER_VIEW) }, `Xem thêm (${shown.length - visible})`)
        : null
    );
  }

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "section",
      null,
      h(
        "div",
        { className: "admin-page-head" },
        h("span", { className: "admin-eyebrow" }, "Quản lý"),
        h("h1", { className: "admin-page-title" }, "Contact"),
        h(
          "p",
          { className: "admin-page-sub" },
          isLoading || errorMessage ? "Liên hệ từ khách hàng" : `${counts.all} liên hệ${counts.new > 0 ? ` · ${counts.new} chưa trả lời` : ""}`
        )
      ),

      // Lọc theo trạng thái
      h(
        "div",
        { className: "ac-tabs", role: "group", "aria-label": "Lọc liên hệ" },
        ...FILTERS.map((item) =>
          h(
            "button",
            { key: item.key, className: "ac-tab", type: "button", "aria-pressed": filter === item.key, onClick: () => handleFilter(item.key) },
            item.label,
            h("span", { className: "ac-tab-count" }, counts[item.key])
          )
        )
      ),

      content
    ),
    lightbox ? h(Lightbox, { src: lightbox, onClose: () => setLightbox("") }) : null,
    notice ? h("div", { className: "ac-toast", role: "status" }, notice) : null
  );
}