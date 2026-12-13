import React, { useEffect, useRef, useState } from "react";

const h = React.createElement;

const API_URL = "http://localhost:3000";

interface Category {
  id: number;
  name: string;
  description: string;
  productCount: number; // số sản phẩm đang thuộc danh mục này
}

interface StoredUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

type Notice = { type: "success" | "error"; text: string } | null;
type FormTarget = { mode: "add" } | { mode: "edit"; category: Category } | null;

// Trang chủ đang dùng hai danh mục này làm hai hàng cố định (Coffee và Tea)
const HOME_ROW_NAMES = ["coffee", "tea"];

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
      className: "cg-overlay",
      onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          props.onClose();
        }
      },
    },
    h("div", { ref: dialogRef, className: "cg-dialog", role: "dialog", "aria-modal": true, "aria-labelledby": props.labelId }, props.children)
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
    { className: "cg-field" },
    h("label", { htmlFor: id }, label),
    h("input", {
      id,
      className: "cg-input",
      type,
      value,
      placeholder,
      required,
      autoComplete: type === "password" ? "new-password" : "off",
      "data-autofocus": autofocus ? "" : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    }),
    hint ? h("span", { className: "cg-hint" }, hint) : null
  );
}

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Playfair+Display:wght@700;900&display=swap');

  .cg-page {
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
    color: #2b1a12;
  }

  .cg-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    margin-bottom: 20px;
  }

  .cg-add-btn {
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

  .cg-add-btn:hover {
    background: #a8642f;
    transform: translateY(-1px);
  }

  .cg-card {
    overflow: hidden;
    border: 1px solid rgba(43, 26, 18, 0.06);
    border-radius: 20px;
    background: #fffaf2;
    box-shadow: 0 10px 30px -16px rgba(43, 26, 18, 0.35);
  }

  .cg-table-wrap {
    overflow-x: auto;
  }

  .cg-table {
    width: 100%;
    min-width: 880px;
    border-collapse: collapse;
    font-size: 14.5px;
  }

  .cg-table th {
    padding: 14px 16px;
    background: #f3e8d8;
    color: #2b1a12;
    font-size: 12px;
    letter-spacing: 0.08em;
    text-align: left;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .cg-table td {
    padding: 14px 16px;
    border-bottom: 1px solid rgba(43, 26, 18, 0.08);
    color: #2b1a12;
    vertical-align: middle;
  }

  .cg-table tbody tr:last-child td {
    border-bottom: none;
  }

  .cg-table tbody tr:hover {
    background: #fbf3e6;
  }

  .cg-col-actions {
    width: 1%;
    white-space: nowrap;
  }

  .cg-actions {
    display: flex;
    gap: 8px;
  }

  .cg-btn {
    padding: 7px 14px;
    border: none;
    border-radius: 8px;
    font: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, opacity 0.2s;
  }

  .cg-btn.edit {
    background: #1f8a4c;
    color: #fff;
  }

  .cg-btn.edit:hover:not(:disabled) {
    background: #17703c;
  }

  .cg-btn.delete {
    background: #d32f2f;
    color: #fff;
  }

  .cg-btn.delete:hover:not(:disabled) {
    background: #b71c1c;
  }

  .cg-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .cg-status {
    padding: 28px 16px;
    color: #7a6a5e;
    text-align: center;
  }

  .cg-error {
    color: #b3261e;
  }

  .cg-page button:focus-visible,
  .cg-overlay button:focus-visible,
  .cg-overlay input:focus-visible,
  .cg-overlay select:focus-visible {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  /* ----- Hộp thoại ----- */
  .cg-overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 20px;
    background: rgba(43, 26, 18, 0.55);
    backdrop-filter: blur(3px);
    animation: cg-fade 0.2s ease-out;
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  }

  .cg-dialog {
    width: min(480px, 100%);
    max-height: calc(100vh - 40px);
    padding: 28px;
    overflow-y: auto;
    border-radius: 22px;
    background: #fffaf2;
    color: #2b1a12;
    box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.5);
    animation: cg-pop 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .cg-dialog h2 {
    margin: 0 0 6px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 24px;
    font-weight: 900;
    line-height: 1.2;
  }

  .cg-dialog-sub {
    margin: 0 0 18px;
    color: #7a6a5e;
    font-size: 14px;
    line-height: 1.55;
  }

  .cg-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .cg-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .cg-input {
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

  .cg-input:focus {
    border-color: #c9814a;
    box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.18);
  }

  .cg-input:disabled {
    background: #f3e8d8;
    cursor: not-allowed;
  }

  .cg-hint {
    margin: 0;
    color: #7a6a5e;
    font-size: 12.5px;
    line-height: 1.5;
  }

  .cg-form-error {
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fbe3df;
    color: #8f2418;
    font-size: 14px;
  }

  .cg-dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
  }

  .cg-cancel,
  .cg-confirm {
    padding: 10px 22px;
    border-radius: 999px;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .cg-cancel {
    border: 1.5px solid rgba(43, 26, 18, 0.3);
    background: transparent;
    color: #2b1a12;
  }

  .cg-cancel:hover {
    background: #f3e8d8;
  }

  .cg-confirm {
    border: none;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .cg-confirm:hover:not(:disabled) {
    background: #a8642f;
  }

  .cg-confirm.danger {
    background: #d32f2f;
  }

  .cg-confirm.danger:hover:not(:disabled) {
    background: #b71c1c;
  }

  .cg-confirm:disabled {
    background: #8d8177;
    cursor: not-allowed;
  }

  .cg-toast {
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
    animation: cg-drop 0.25s ease-out;
  }

  .cg-toast.error {
    background: #8f2418;
  }

  @keyframes cg-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes cg-pop {
    from {
      opacity: 0;
      transform: translateY(16px) scale(0.97);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes cg-drop {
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
    .cg-title {
      font-size: 30px;
    }

    .cg-dialog {
      padding: 22px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .cg-overlay,
    .cg-dialog,
    .cg-toast {
      animation: none;
    }

    .cg-add-btn {
      transition: none;
    }
  }

  .cg-head .admin-page-head {
    margin-bottom: 0;
  }

  .cg-table {
    min-width: 720px;
  }

  .cg-name {
    font-weight: 600;
  }

  .cg-dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    margin-right: 10px;
    border-radius: 50%;
    background: #a39588;
  }

  .cg-dot.coffee {
    background: #c9814a;
  }

  .cg-dot.tea {
    background: #3fae7a;
  }

  .cg-desc {
    max-width: 340px;
    color: #7a6a5e;
  }

  .cg-count {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  textarea.cg-input {
    min-height: 84px;
    resize: vertical;
  }
`;

/* ========== Form dùng chung cho Thêm và Chỉnh sửa ========== */

function CategoryFormModal(props: {
  target: { mode: "add" } | { mode: "edit"; category: Category };
  onClose: () => void;
  onSaved: (category: Category, message: string) => void;
}): React.ReactElement {
  const { target, onClose, onSaved } = props;
  const editing = target.mode === "edit" ? target.category : null;

  const [name, setName] = useState<string>(editing?.name ?? "");
  const [description, setDescription] = useState<string>(editing?.description ?? "");
  const [error, setError] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  const affectsHome = editing !== null && HOME_ROW_NAMES.includes(editing.name.trim().toLowerCase());

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Vui lòng nhập tên danh mục!");
      return;
    }

    if (trimmedName.length > 40) {
      setError("Tên danh mục tối đa 40 ký tự!");
      return;
    }

    setSaving(true);

    try {
      const body = { name: trimmedName, description: description.trim() };

      const result = editing
        ? await api<{ category: Category }>(`/api/categories/${editing.id}`, { method: "PUT", body })
        : await api<{ category: Category }>("/api/categories", { method: "POST", body });

      onSaved(result.category, editing ? "Đã cập nhật danh mục." : "Đã thêm danh mục mới.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSaving(false);
    }
  };

  return h(
    Modal,
    { labelId: "cg-form-title", onClose },
    h("h2", { id: "cg-form-title" }, editing ? "Chỉnh sửa danh mục" : "Thêm danh mục"),
    h(
      "p",
      { className: "cg-dialog-sub" },
      editing ? `ID: ${editing.id} · ${editing.productCount} sản phẩm` : "Điền thông tin của danh mục mới."
    ),
    h(
      "form",
      { className: "cg-form", onSubmit: handleSubmit },
      h(Field, {
        id: "cg-name",
        label: "Tên danh mục",
        type: "text",
        value: name,
        onChange: setName,
        placeholder: "Ví dụ: Sinh tố",
        required: true,
        autofocus: true,
        hint: editing && editing.productCount > 0 ? "Đổi tên thì các sản phẩm thuộc danh mục này sẽ đổi theo." : undefined,
      }),
      h(
        "div",
        { className: "cg-field" },
        h("label", { htmlFor: "cg-desc" }, "Mô tả (không bắt buộc)"),
        h("textarea", {
          id: "cg-desc",
          className: "cg-input",
          rows: 3,
          maxLength: 200,
          value: description,
          placeholder: "Giới thiệu ngắn về danh mục",
          onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value),
        })
      ),
      affectsHome
        ? h(
            "p",
            { className: "cg-hint" },
            "Trang chủ đang dùng danh mục này làm một hàng cố định. Nếu đổi tên, hàng đó trên trang chủ sẽ bị trống."
          )
        : null,
      error ? h("p", { className: "cg-form-error", role: "alert" }, error) : null,
      h(
        "div",
        { className: "cg-dialog-actions" },
        h("button", { className: "cg-cancel", type: "button", onClick: onClose }, "Hủy"),
        h("button", { className: "cg-confirm", type: "submit", disabled: saving }, saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : "Thêm")
      )
    )
  );
}

/* ========== Hộp thoại xác nhận xóa ========== */

function DeleteModal(props: {
  category: Category;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}): React.ReactElement {
  const { category, onClose, onConfirm } = props;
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
    { labelId: "cg-delete-title", onClose },
    h("h2", { id: "cg-delete-title" }, "Xóa danh mục?"),
    h("p", { className: "cg-dialog-sub" }, `Bạn có chắc muốn xóa danh mục “${category.name}” không? Hành động này không thể hoàn tác.`),
    error ? h("p", { className: "cg-form-error", role: "alert" }, error) : null,
    h(
      "div",
      { className: "cg-dialog-actions" },
      h("button", { className: "cg-cancel", type: "button", "data-autofocus": "", onClick: onClose }, "Không"),
      h("button", { className: "cg-confirm danger", type: "button", disabled: saving, onClick: handleDelete }, saving ? "Đang xóa..." : "Xóa")
    )
  );
}

/* ========== Trang Category ========== */

export default function Category(): React.ReactElement {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [notice, setNotice] = useState<Notice>(null);
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  // Lấy danh sách danh mục từ server
  useEffect(() => {
    const controller = new AbortController();

    const loadCategories = async () => {
      try {
        const list = await api<Category[]>("/api/categories", { signal: controller.signal });
        setCategories(list);
        setIsLoading(false);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!");
        setIsLoading(false);
      }
    };

    loadCategories();
    return () => controller.abort();
  }, []);

  // Thông báo nhỏ tự tắt sau 4 giây
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const showNotice = (type: "success" | "error", text: string) => setNotice({ type, text });

  const handleSaved = (category: Category, message: string) => {
    setCategories((current) =>
      current.some((item) => item.id === category.id)
        ? current.map((item) => (item.id === category.id ? category : item))
        : [...current, category]
    );
    setFormTarget(null);
    showNotice("success", message);
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    await api<{ message: string }>(`/api/categories/${deleteTarget.id}`, { method: "DELETE" });
    setCategories((current) => current.filter((item) => item.id !== deleteTarget.id));
    showNotice("success", `Đã xóa danh mục ${deleteTarget.name}.`);
    setDeleteTarget(null);
  };

  // Dòng hiển thị trạng thái (đang tải, lỗi, chưa có danh mục)
  const statusRow = (text: string, isError = false) =>
    h("tr", null, h("td", { colSpan: 5, className: isError ? "cg-status cg-error" : "cg-status" }, text));

  let rows: React.ReactNode;

  if (isLoading) {
    rows = statusRow("Đang tải danh sách danh mục...");
  } else if (errorMessage) {
    rows = statusRow(errorMessage, true);
  } else if (categories.length === 0) {
    rows = statusRow("Chưa có danh mục nào.");
  } else {
    rows = categories.map((category) => {
      const key = category.name.trim().toLowerCase();
      const theme = key === "coffee" || key === "tea" ? key : "other";
      const inUse = category.productCount > 0;

      return h(
        "tr",
        { key: category.id },
        h("td", null, category.id),
        h("td", { className: "cg-name" }, h("span", { className: `cg-dot ${theme}`, "aria-hidden": true }), category.name),
        h("td", { className: "cg-desc" }, category.description ? category.description : "—"),
        h("td", { className: "cg-count" }, category.productCount),

        // Cột chức năng: Chỉnh sửa, Xóa (danh mục còn sản phẩm thì không xóa được)
        h(
          "td",
          { className: "cg-col-actions" },
          h(
            "div",
            { className: "cg-actions" },
            h(
              "button",
              {
                className: "cg-btn edit",
                type: "button",
                "aria-label": `Chỉnh sửa danh mục ${category.name}`,
                onClick: () => setFormTarget({ mode: "edit", category }),
              },
              "Chỉnh sửa"
            ),
            h(
              "button",
              {
                className: "cg-btn delete",
                type: "button",
                disabled: inUse,
                title: inUse ? "Danh mục đang có sản phẩm nên không thể xóa" : undefined,
                "aria-label": `Xóa danh mục ${category.name}`,
                onClick: () => setDeleteTarget(category),
              },
              "Xóa"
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
      { className: "cg-page" },

      // Tiêu đề + nút Thêm
      h(
        "div",
        { className: "cg-head" },
        h(
          "div",
          { className: "admin-page-head" },
          h("span", { className: "admin-eyebrow" }, "Quản lý"),
          h("h1", { className: "admin-page-title" }, "Category"),
          h("p", { className: "admin-page-sub" }, isLoading || errorMessage ? "Danh mục sản phẩm" : `${categories.length} danh mục`)
        ),
        h("button", { className: "cg-add-btn", type: "button", onClick: () => setFormTarget({ mode: "add" }) }, h(PlusIcon), "Thêm")
      ),

      // Bảng danh mục
      h(
        "div",
        { className: "cg-card" },
        h(
          "div",
          { className: "cg-table-wrap" },
          h(
            "table",
            { className: "cg-table", "aria-label": "Danh sách danh mục" },
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col" }, "ID"),
                h("th", { scope: "col" }, "Tên danh mục"),
                h("th", { scope: "col" }, "Mô tả"),
                h("th", { scope: "col" }, "Số sản phẩm"),
                h("th", { scope: "col", className: "cg-col-actions" }, "Chức năng")
              )
            ),
            h("tbody", null, rows)
          )
        )
      )
    ),

    // Form dùng chung cho Thêm và Chỉnh sửa
    formTarget
      ? h(CategoryFormModal, {
          key: formTarget.mode === "edit" ? `edit-${formTarget.category.id}` : "add",
          target: formTarget,
          onClose: () => setFormTarget(null),
          onSaved: handleSaved,
        })
      : null,

    deleteTarget ? h(DeleteModal, { key: deleteTarget.id, category: deleteTarget, onClose: () => setDeleteTarget(null), onConfirm: handleDelete }) : null,

    notice ? h("div", { className: notice.type === "error" ? "cg-toast error" : "cg-toast", role: notice.type === "error" ? "alert" : "status" }, notice.text) : null
  );
}