import React, { useEffect, useMemo, useRef, useState } from "react";

const h = React.createElement;

const API_URL = "http://localhost:3000";
const MAX_BLOCK_DAYS = 3650;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  blockedDays?: number; // số ngày admin đã chặn
  blockedUntil?: number; // thời điểm hết chặn (mili giây)
}

interface StoredUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

type Notice = { type: "success" | "error"; text: string } | null;
type FormTarget = { mode: "add" } | { mode: "edit"; user: User } | null;

// Các lựa chọn nhanh trong hộp thoại chặn
const BLOCK_PRESETS = [
  { days: 1, label: "1 ngày" },
  { days: 7, label: "1 tuần" },
  { days: 30, label: "1 tháng" },
  { days: 365, label: "1 năm" },
];

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  user: "Người dùng",
};

/* ========== Hàm hỗ trợ ========== */

// Lấy admin đang đăng nhập (do login.ts lưu)
function getStoredUser(): StoredUser | null {
  try {
    const raw = sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
}

// Gọi API quản lý người dùng, kèm id admin để server kiểm tra quyền
async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
  const admin = getStoredUser();

  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "x-admin-id": String(admin?.id ?? ""),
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

// Tài khoản có đang bị chặn tại thời điểm `now` không
function isBlockedAt(user: User, now: number): boolean {
  return typeof user.blockedUntil === "number" && user.blockedUntil > now;
}

const pad = (value: number) => String(value).padStart(2, "0");

// Đổi mili giây còn lại thành "3 ngày 04:05:06" hoặc "04:05:06"
function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;

  return days > 0 ? `${days} ngày ${clock}` : clock;
}

// 365 ngày = 1 năm, 30 ngày = 1 tháng, 7 ngày = 1 tuần
function formatBlockDays(days: number): string {
  if (days === 365) return "1 năm";
  if (days === 30) return "1 tháng";
  if (days === 7) return "1 tuần";
  return `${days} ngày`;
}

const PlusIcon = () =>
  h(
    "svg",
    {
      width: 18,
      height: 18,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2.5,
      strokeLinecap: "round",
      "aria-hidden": true,
    },
    h("line", { key: 1, x1: 12, y1: 5, x2: 12, y2: 19 }),
    h("line", { key: 2, x1: 5, y1: 12, x2: 19, y2: 12 })
  );

/* ========== Hộp thoại dùng chung ========== */

// Hộp thoại có nền mờ: nhấn Esc hoặc bấm ra ngoài để đóng, Tab chỉ xoay vòng trong hộp
function Modal(props: { labelId: string; onClose: () => void; children?: React.ReactNode }): React.ReactElement {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(props.onClose);
  closeRef.current = props.onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.activeElement as HTMLElement | null;

    const focusables = () =>
      Array.from(dialog?.querySelectorAll<HTMLElement>("input, select, button, [href]") ?? []).filter(
        (el) => !el.hasAttribute("disabled")
      );

    const items = focusables();
    (items.find((el) => el.dataset.autofocus !== undefined) ?? items[0])?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeRef.current();
        return;
      }

      if (e.key !== "Tab") {
        return;
      }

      const list = focusables();
      if (list.length === 0) {
        return;
      }

      const first = list[0];
      const last = list[list.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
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
      className: "ua-overlay",
      onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          props.onClose();
        }
      },
    },
    h("div", { ref: dialogRef, className: "ua-dialog", role: "dialog", "aria-modal": true, "aria-labelledby": props.labelId }, props.children)
  );
}

// Một ô nhập có nhãn
function Field(props: {
  id: string;
  label: string;
  type: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  hint?: string;
  autofocus?: boolean;
}): React.ReactElement {
  const { id, label, type, value, onChange, placeholder, required, hint, autofocus } = props;

  return h(
    "div",
    { className: "ua-field" },
    h("label", { htmlFor: id }, label),
    h("input", {
      id,
      className: "ua-input",
      type,
      value,
      placeholder,
      required,
      autoComplete: type === "password" ? "new-password" : "off",
      "data-autofocus": autofocus ? "" : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    }),
    hint ? h("span", { className: "ua-hint" }, hint) : null
  );
}

/* ========== Form dùng chung cho Thêm và Chỉnh sửa ========== */

function UserFormModal(props: {
  target: { mode: "add" } | { mode: "edit"; user: User };
  adminId: number | undefined;
  onClose: () => void;
  onSaved: (user: User, message: string) => void;
}): React.ReactElement {
  const { target, adminId, onClose, onSaved } = props;
  const editing = target.mode === "edit" ? target.user : null;
  const isSelf = editing !== null && editing.id === adminId;

  const [name, setName] = useState<string>(editing?.name ?? "");
  const [email, setEmail] = useState<string>(editing?.email ?? "");
  const [password, setPassword] = useState<string>("");
  const [role, setRole] = useState<string>(editing?.role ?? "user");
  const [error, setError] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setError("Vui lòng nhập họ tên!");
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setError("Email không hợp lệ!");
      return;
    }

    // Thêm mới thì bắt buộc có mật khẩu; chỉnh sửa thì để trống là giữ nguyên mật khẩu cũ
    if ((!editing || password) && password.length < 6) {
      setError("Mật khẩu phải có ít nhất 6 ký tự!");
      return;
    }

    setSaving(true);

    try {
      const body: Record<string, unknown> = { name: trimmedName, email: trimmedEmail, role };

      if (password) {
        body.password = password;
      }

      const result = editing
        ? await api<{ user: User }>(`/api/users/${editing.id}`, { method: "PUT", body })
        : await api<{ user: User }>("/api/users", { method: "POST", body });

      onSaved(result.user, editing ? "Đã cập nhật tài khoản." : "Đã thêm tài khoản mới.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSaving(false);
    }
  };

  return h(
    Modal,
    { labelId: "ua-form-title", onClose },
    h("h2", { id: "ua-form-title" }, editing ? "Chỉnh sửa tài khoản" : "Thêm tài khoản"),
    h(
      "p",
      { className: "ua-dialog-sub" },
      editing ? `ID: ${editing.id}` : "Điền thông tin của tài khoản mới."
    ),
    h(
      "form",
      { className: "ua-form", onSubmit: handleSubmit },
      h(Field, { id: "ua-name", label: "Họ và tên", type: "text", value: name, onChange: setName, placeholder: "Nguyễn Văn A", required: true, autofocus: true }),
      h(Field, { id: "ua-email", label: "Email", type: "email", value: email, onChange: setEmail, placeholder: "ban@example.com", required: true }),
      h(Field, {
        id: "ua-password",
        label: "Mật khẩu",
        type: "password",
        value: password,
        onChange: setPassword,
        placeholder: editing ? "Để trống nếu không đổi" : "Ít nhất 6 ký tự",
        required: !editing,
        hint: editing ? "Chỉ nhập khi muốn đặt lại mật khẩu." : undefined,
      }),
      h(
        "div",
        { className: "ua-field" },
        h("label", { htmlFor: "ua-role" }, "Vai trò"),
        h(
          "select",
          {
            id: "ua-role",
            className: "ua-input",
            value: role,
            disabled: isSelf,
            onChange: (e: React.ChangeEvent<HTMLSelectElement>) => setRole(e.target.value),
          },
          h("option", { value: "user" }, ROLE_LABELS.user),
          h("option", { value: "admin" }, ROLE_LABELS.admin)
        ),
        isSelf ? h("span", { className: "ua-hint" }, "Bạn không thể tự đổi vai trò của chính mình.") : null
      ),
      error ? h("p", { className: "ua-form-error", role: "alert" }, error) : null,
      h(
        "div",
        { className: "ua-dialog-actions" },
        h("button", { className: "ua-cancel", type: "button", onClick: onClose }, "Hủy"),
        h("button", { className: "ua-confirm", type: "submit", disabled: saving }, saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : "Thêm")
      )
    )
  );
}

/* ========== Hộp thoại chặn tài khoản ========== */

function BlockModal(props: {
  user: User;
  onClose: () => void;
  onConfirm: (days: number) => Promise<void>;
}): React.ReactElement {
  const { user, onClose, onConfirm } = props;

  const [preset, setPreset] = useState<number | null>(1);
  const [custom, setCustom] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  // Ô nhập tự do được ưu tiên hơn các lựa chọn nhanh
  const customDays = custom.trim() === "" ? null : Number(custom);
  const days = customDays !== null ? customDays : preset;
  const valid = days !== null && Number.isInteger(days) && days >= 1 && days <= MAX_BLOCK_DAYS;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!valid || days === null) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      await onConfirm(days);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSaving(false);
    }
  };

  return h(
    Modal,
    { labelId: "ua-block-title", onClose },
    h("h2", { id: "ua-block-title" }, "Bạn muốn chặn tài khoản này bao nhiêu ngày?"),
    h("p", { className: "ua-dialog-sub" }, `Tài khoản: ${user.name} (${user.email})`),
    h(
      "form",
      { className: "ua-form", onSubmit: handleSubmit },

      // Chọn nhanh: 1 ngày, 1 tuần, 1 tháng, 1 năm
      h(
        "div",
        { className: "ua-chips", role: "radiogroup", "aria-label": "Thời gian chặn" },
        ...BLOCK_PRESETS.map((item) =>
          h(
            "label",
            { key: item.days, className: "ua-chip" },
            h("input", {
              type: "radio",
              name: "ua-block-days",
              checked: preset === item.days,
              "data-autofocus": preset === item.days ? "" : undefined,
              onChange: () => {
                setPreset(item.days);
                setCustom("");
              },
            }),
            h("span", null, item.label)
          )
        )
      ),

      h("p", { className: "ua-or" }, "hoặc tự nhập số ngày"),

      // Hoặc tự nhập số ngày
      h(
        "div",
        { className: "ua-custom" },
        h("input", {
          id: "ua-block-custom",
          className: "ua-input",
          type: "number",
          min: 1,
          max: MAX_BLOCK_DAYS,
          step: 1,
          value: custom,
          placeholder: "Ví dụ: 15",
          "aria-label": "Số ngày chặn",
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
            setCustom(e.target.value);

            if (e.target.value !== "") {
              setPreset(null);
            }
          },
        }),
        h("label", { htmlFor: "ua-block-custom" }, "ngày")
      ),

      valid && days !== null
        ? h(
            "p",
            { className: "ua-hint" },
            `Tài khoản sẽ bị chặn ${formatBlockDays(days)}, đến ${new Date(Date.now() + days * 86400000).toLocaleString("vi-VN")}.`
          )
        : h("p", { className: "ua-hint" }, `Nhập số ngày nguyên từ 1 đến ${MAX_BLOCK_DAYS}.`),

      error ? h("p", { className: "ua-form-error", role: "alert" }, error) : null,
      h(
        "div",
        { className: "ua-dialog-actions" },
        h("button", { className: "ua-cancel", type: "button", onClick: onClose }, "Hủy"),
        h("button", { className: "ua-confirm", type: "submit", disabled: !valid || saving }, saving ? "Đang chặn..." : "Chặn tài khoản")
      )
    )
  );
}

/* ========== Hộp thoại xác nhận xóa ========== */

function DeleteModal(props: {
  user: User;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}): React.ReactElement {
  const { user, onClose, onConfirm } = props;
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const handleDelete = async () => {
    setSaving(true);
    setError("");

    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSaving(false);
    }
  };

  return h(
    Modal,
    { labelId: "ua-delete-title", onClose },
    h("h2", { id: "ua-delete-title" }, "Xóa tài khoản?"),
    h("p", { className: "ua-dialog-sub" }, `Bạn có chắc muốn xóa tài khoản “${user.name}” (${user.email}) không? Hành động này không thể hoàn tác.`),
    error ? h("p", { className: "ua-form-error", role: "alert" }, error) : null,
    h(
      "div",
      { className: "ua-dialog-actions" },
      h("button", { className: "ua-cancel", type: "button", "data-autofocus": "", onClick: onClose }, "Không"),
      h("button", { className: "ua-confirm danger", type: "button", disabled: saving, onClick: handleDelete }, saving ? "Đang xóa..." : "Xóa")
    )
  );
}

/* ========== Giao diện ========== */

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Playfair+Display:wght@700;900&display=swap');

  .ua-page {
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
    color: #2b1a12;
  }

  .ua-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    margin-bottom: 20px;
  }

  .ua-eyebrow {
    color: #a8642f;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .ua-title {
    margin: 4px 0 6px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 36px;
    font-weight: 900;
    line-height: 1.05;
  }

  .ua-summary {
    margin: 0;
    color: #7a6a5e;
    font-size: 14px;
  }

  .ua-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 22px;
    border: none;
    border-radius: 999px;
    background: #2b1a12;
    color: #fbf5ec;
    font: inherit;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, transform 0.2s;
  }

  .ua-add-btn:hover {
    background: #a8642f;
    transform: translateY(-1px);
  }

  .ua-card {
    overflow: hidden;
    border: 1px solid rgba(43, 26, 18, 0.06);
    border-radius: 20px;
    background: #fffaf2;
    box-shadow: 0 10px 30px -16px rgba(43, 26, 18, 0.35);
  }

  .ua-table-wrap {
    overflow-x: auto;
  }

  .ua-table {
    width: 100%;
    min-width: 880px;
    border-collapse: collapse;
    font-size: 14.5px;
  }

  .ua-table th {
    padding: 14px 16px;
    background: #f3e8d8;
    color: #2b1a12;
    font-size: 12px;
    letter-spacing: 0.08em;
    text-align: left;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .ua-table td {
    padding: 14px 16px;
    border-bottom: 1px solid rgba(43, 26, 18, 0.08);
    color: #2b1a12;
    vertical-align: middle;
  }

  .ua-table tbody tr:last-child td {
    border-bottom: none;
  }

  .ua-table tbody tr:hover {
    background: #fbf3e6;
  }

  .ua-name {
    font-weight: 600;
  }

  .ua-role {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
  }

  .ua-role.admin {
    background: #2b1a12;
    color: #fbf5ec;
  }

  .ua-role.user {
    background: #e4efe0;
    color: #1f4d37;
  }

  /* Tài khoản đang bị chặn: cả hàng chữ đỏ và gạch ngang */
  .ua-table tbody tr.is-blocked,
  .ua-table tbody tr.is-blocked:hover {
    background: #fdf0ee;
  }

  .is-blocked td.ua-cell {
    color: #b3261e;
    text-decoration: line-through;
    text-decoration-thickness: 2px;
  }

  .is-blocked .ua-role {
    background: #f8d7d2;
    color: #b3261e;
    text-decoration: line-through;
  }

  .ua-countdown {
    color: #b3261e;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    white-space: nowrap;
  }

  .ua-dash {
    color: #a39588;
  }

  .ua-col-actions {
    width: 1%;
    white-space: nowrap;
  }

  .ua-actions {
    display: flex;
    gap: 8px;
  }

  .ua-btn {
    padding: 7px 14px;
    border: none;
    border-radius: 8px;
    font: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, opacity 0.2s;
  }

  .ua-btn.edit {
    background: #1f8a4c;
    color: #fff;
  }

  .ua-btn.edit:hover:not(:disabled) {
    background: #17703c;
  }

  .ua-btn.delete {
    background: #d32f2f;
    color: #fff;
  }

  .ua-btn.delete:hover:not(:disabled) {
    background: #b71c1c;
  }

  .ua-btn.block {
    background: #f59e0b;
    color: #2b1a12;
  }

  .ua-btn.block:hover:not(:disabled) {
    background: #d98a06;
  }

  .ua-btn.unblock {
    background: #2b1a12;
    color: #fbf5ec;
  }

  .ua-btn.unblock:hover:not(:disabled) {
    background: #4a2c1d;
  }

  .ua-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .ua-status {
    padding: 28px 16px;
    color: #7a6a5e;
    text-align: center;
  }

  .ua-error {
    color: #b3261e;
  }

  .ua-page button:focus-visible,
  .ua-overlay button:focus-visible,
  .ua-overlay input:focus-visible,
  .ua-overlay select:focus-visible {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  /* ----- Hộp thoại ----- */
  .ua-overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 20px;
    background: rgba(43, 26, 18, 0.55);
    backdrop-filter: blur(3px);
    animation: ua-fade 0.2s ease-out;
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  }

  .ua-dialog {
    width: min(480px, 100%);
    max-height: calc(100vh - 40px);
    padding: 28px;
    overflow-y: auto;
    border-radius: 22px;
    background: #fffaf2;
    color: #2b1a12;
    box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.5);
    animation: ua-pop 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .ua-dialog h2 {
    margin: 0 0 6px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 24px;
    font-weight: 900;
    line-height: 1.2;
  }

  .ua-dialog-sub {
    margin: 0 0 18px;
    color: #7a6a5e;
    font-size: 14px;
    line-height: 1.55;
  }

  .ua-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .ua-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .ua-field label,
  .ua-custom label {
    font-size: 13px;
    font-weight: 600;
  }

  .ua-input {
    width: 100%;
    padding: 11px 14px;
    border: 1.5px solid rgba(43, 26, 18, 0.18);
    border-radius: 12px;
    outline: none;
    background: #fff;
    color: #2b1a12;
    font: inherit;
    font-size: 14.5px;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .ua-input:focus {
    border-color: #c9814a;
    box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.18);
  }

  .ua-input:disabled {
    background: #f3e8d8;
    cursor: not-allowed;
  }

  .ua-hint {
    margin: 0;
    color: #7a6a5e;
    font-size: 12.5px;
    line-height: 1.5;
  }

  .ua-form-error {
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fbe3df;
    color: #8f2418;
    font-size: 14px;
  }

  .ua-dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
  }

  .ua-cancel,
  .ua-confirm {
    padding: 10px 22px;
    border-radius: 999px;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .ua-cancel {
    border: 1.5px solid rgba(43, 26, 18, 0.3);
    background: transparent;
    color: #2b1a12;
  }

  .ua-cancel:hover {
    background: #f3e8d8;
  }

  .ua-confirm {
    border: none;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .ua-confirm:hover:not(:disabled) {
    background: #a8642f;
  }

  .ua-confirm.danger {
    background: #d32f2f;
  }

  .ua-confirm.danger:hover:not(:disabled) {
    background: #b71c1c;
  }

  .ua-confirm:disabled {
    background: #8d8177;
    cursor: not-allowed;
  }

  .ua-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .ua-chip {
    position: relative;
  }

  .ua-chip input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .ua-chip span {
    display: block;
    padding: 9px 18px;
    border: 1.5px solid rgba(43, 26, 18, 0.2);
    border-radius: 999px;
    background: #fff;
    font-size: 14px;
    font-weight: 600;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
  }

  .ua-chip input:checked + span {
    border-color: #2b1a12;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .ua-chip input:focus-visible + span {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  .ua-or {
    margin: 2px 0 0;
    color: #7a6a5e;
    font-size: 13px;
    text-align: center;
  }

  .ua-custom {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .ua-custom .ua-input {
    max-width: 150px;
  }

  .ua-toast {
    position: fixed;
    top: 16px;
    left: 50%;
    z-index: 60;
    max-width: calc(100vw - 32px);
    padding: 12px 20px;
    border-radius: 12px;
    background: #2b1a12;
    color: #fbf5ec;
    box-shadow: 0 10px 30px rgba(43, 26, 18, 0.4);
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
    font-size: 14.5px;
    transform: translateX(-50%);
    animation: ua-drop 0.25s ease-out;
  }

  .ua-toast.error {
    background: #8f2418;
  }

  @keyframes ua-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes ua-pop {
    from {
      opacity: 0;
      transform: translateY(16px) scale(0.97);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes ua-drop {
    from {
      opacity: 0;
      transform: translate(-50%, -12px);
    }
    to {
      opacity: 1;
      transform: translate(-50%, 0);
    }
  }

  @media (max-width: 600px) {
    .ua-title {
      font-size: 30px;
    }

    .ua-dialog {
      padding: 22px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .ua-overlay,
    .ua-dialog,
    .ua-toast {
      animation: none;
    }

    .ua-add-btn {
      transition: none;
    }
  }
`;

export default function UserAccount(): React.ReactElement {
  const adminId = useMemo(() => getStoredUser()?.id, []);

  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [now, setNow] = useState<number>(() => Date.now());
  const [notice, setNotice] = useState<Notice>(null);

  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [blockTarget, setBlockTarget] = useState<User | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  // Lấy danh sách tài khoản từ server
  useEffect(() => {
    const controller = new AbortController();

    const loadUsers = async () => {
      try {
        const list = await api<User[]>("/api/users", { signal: controller.signal });
        setUsers(list);
        setNow(Date.now());
        setIsLoading(false);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!");
        setIsLoading(false);
      }
    };

    loadUsers();
    return () => controller.abort();
  }, []);

  // Có tài khoản đang bị chặn thì cập nhật đồng hồ mỗi giây để đếm ngược
  const hasBlocked = users.some((user) => isBlockedAt(user, now));

  useEffect(() => {
    if (!hasBlocked) {
      return;
    }

    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasBlocked]);

  // Thông báo nhỏ tự tắt sau 4 giây
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const showNotice = (type: "success" | "error", text: string) => setNotice({ type, text });

  // Cập nhật một tài khoản trong danh sách (thêm mới nếu chưa có)
  const applyUser = (user: User) => {
    setUsers((current) =>
      current.some((item) => item.id === user.id)
        ? current.map((item) => (item.id === user.id ? user : item))
        : [...current, user]
    );
    setNow(Date.now());
  };

  const handleSaved = (user: User, message: string) => {
    applyUser(user);
    setFormTarget(null);
    showNotice("success", message);
  };

  const handleBlock = async (days: number) => {
    if (!blockTarget) {
      return;
    }

    const result = await api<{ user: User }>(`/api/users/${blockTarget.id}/block`, { method: "POST", body: { days } });
    applyUser(result.user);
    setBlockTarget(null);
    showNotice("success", `Đã chặn tài khoản ${result.user.name} trong ${formatBlockDays(days)}.`);
  };

  const handleUnblock = async (user: User) => {
    try {
      const result = await api<{ user: User }>(`/api/users/${user.id}/unblock`, { method: "POST" });
      applyUser(result.user);
      showNotice("success", `Đã bỏ chặn tài khoản ${user.name}.`);
    } catch (error) {
      showNotice("error", error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    await api<{ message: string }>(`/api/users/${deleteTarget.id}`, { method: "DELETE" });
    setUsers((current) => current.filter((item) => item.id !== deleteTarget.id));
    showNotice("success", `Đã xóa tài khoản ${deleteTarget.name}.`);
    setDeleteTarget(null);
  };

  const blockedCount = users.filter((user) => isBlockedAt(user, now)).length;

  // Dòng hiển thị trạng thái (đang tải, lỗi, chưa có tài khoản)
  const statusRow = (text: string, isError = false) =>
    h("tr", null, h("td", { colSpan: 6, className: isError ? "ua-status ua-error" : "ua-status" }, text));

  let rows: React.ReactNode;

  if (isLoading) {
    rows = statusRow("Đang tải danh sách tài khoản...");
  } else if (errorMessage) {
    rows = statusRow(errorMessage, true);
  } else if (users.length === 0) {
    rows = statusRow("Chưa có tài khoản nào.");
  } else {
    rows = users.map((user) => {
      const blocked = isBlockedAt(user, now);
      const isSelf = user.id === adminId;

      return h(
        "tr",
        { key: user.id, className: blocked ? "is-blocked" : undefined },
        h("td", { className: "ua-cell" }, user.id),
        h("td", { className: "ua-cell ua-name" }, user.name),
        h("td", { className: "ua-cell" }, user.email),
        h("td", { className: "ua-cell" }, h("span", { className: `ua-role ${user.role}` }, ROLE_LABELS[user.role] ?? user.role)),

        // Cột đếm ngược: còn bao lâu nữa thì hết thời gian chặn
        h(
          "td",
          null,
          blocked && user.blockedUntil !== undefined
            ? h("span", { className: "ua-countdown" }, formatCountdown(user.blockedUntil - now))
            : h("span", { className: "ua-dash" }, "—")
        ),

        // Cột chức năng: Chỉnh sửa, Xóa, Chặn / Bỏ chặn
        h(
          "td",
          { className: "ua-col-actions" },
          h(
            "div",
            { className: "ua-actions" },
            h(
              "button",
              {
                className: "ua-btn edit",
                type: "button",
                "aria-label": `Chỉnh sửa tài khoản ${user.name}`,
                onClick: () => setFormTarget({ mode: "edit", user }),
              },
              "Chỉnh sửa"
            ),
            h(
              "button",
              {
                className: "ua-btn delete",
                type: "button",
                disabled: isSelf,
                title: isSelf ? "Bạn không thể xóa chính mình" : undefined,
                "aria-label": `Xóa tài khoản ${user.name}`,
                onClick: () => setDeleteTarget(user),
              },
              "Xóa"
            ),
            blocked
              ? h(
                  "button",
                  {
                    className: "ua-btn unblock",
                    type: "button",
                    "aria-label": `Bỏ chặn tài khoản ${user.name}`,
                    onClick: () => handleUnblock(user),
                  },
                  "Bỏ chặn"
                )
              : h(
                  "button",
                  {
                    className: "ua-btn block",
                    type: "button",
                    disabled: isSelf,
                    title: isSelf ? "Bạn không thể tự chặn mình" : undefined,
                    "aria-label": `Chặn tài khoản ${user.name}`,
                    onClick: () => setBlockTarget(user),
                  },
                  "Chặn"
                )
          )
        )
      );
    });
  }

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "section",
      { className: "ua-page" },

      // Tiêu đề + nút Thêm
      h(
        "div",
        { className: "ua-head" },
        h(
          "div",
          null,
          h("span", { className: "ua-eyebrow" }, "Quản lý"),
          h("h1", { className: "ua-title" }, "User Account"),
          h(
            "p",
            { className: "ua-summary" },
            isLoading || errorMessage ? "Danh sách tài khoản" : `${users.length} tài khoản${blockedCount > 0 ? ` · ${blockedCount} đang bị chặn` : ""}`
          )
        ),
        h("button", { className: "ua-add-btn", type: "button", onClick: () => setFormTarget({ mode: "add" }) }, h(PlusIcon), "Thêm")
      ),

      // Bảng tài khoản
      h(
        "div",
        { className: "ua-card" },
        h(
          "div",
          { className: "ua-table-wrap" },
          h(
            "table",
            { className: "ua-table", "aria-label": "Danh sách tài khoản" },
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col" }, "ID"),
                h("th", { scope: "col" }, "Name"),
                h("th", { scope: "col" }, "Email"),
                h("th", { scope: "col" }, "Vai trò"),
                h("th", { scope: "col" }, "Thời gian chặn còn lại"),
                h("th", { scope: "col", className: "ua-col-actions" }, "Chức năng")
              )
            ),
            h("tbody", null, rows)
          )
        )
      )
    ),

    // Form dùng chung cho Thêm và Chỉnh sửa (đổi key để form nạp lại đúng dữ liệu của từng tài khoản)
    formTarget
      ? h(UserFormModal, {
          key: formTarget.mode === "edit" ? `edit-${formTarget.user.id}` : "add",
          target: formTarget,
          adminId,
          onClose: () => setFormTarget(null),
          onSaved: handleSaved,
        })
      : null,

    blockTarget ? h(BlockModal, { key: blockTarget.id, user: blockTarget, onClose: () => setBlockTarget(null), onConfirm: handleBlock }) : null,

    deleteTarget ? h(DeleteModal, { key: deleteTarget.id, user: deleteTarget, onClose: () => setDeleteTarget(null), onConfirm: handleDelete }) : null,

    notice ? h("div", { className: notice.type === "error" ? "ua-toast error" : "ua-toast", role: notice.type === "error" ? "alert" : "status" }, notice.text) : null
  );
}