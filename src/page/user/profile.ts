import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const h = React.createElement;

const API_URL = "http://localhost:3000";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface StoredUser {
  id: number;
  name: string;
  email: string;
  role: string;
  image?: string; // ảnh đại diện (đường dẫn ảnh hoặc ảnh đã nén dạng data URL)
}

type Message = { type: "success" | "error"; text: string } | null;

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  user: "Thành viên",
};

/* ========== Hàm hỗ trợ ========== */

// Người dùng đang đăng nhập (do login.ts lưu)
function getStoredUser(): StoredUser | null {
  try {
    const raw = sessionStorage.getItem("user");
    return raw ? (JSON.parse(raw) as StoredUser) : null;
  } catch {
    return null;
  }
}

function saveStoredUser(user: StoredUser): void {
  try {
    sessionStorage.setItem("user", JSON.stringify(user));
  } catch {
    // sessionStorage bị chặn: bỏ qua
  }
}

// Gọi API hồ sơ, kèm id người dùng để server biết là ai
async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      "x-user-id": String(getStoredUser()?.id ?? ""),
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

// Cắt ảnh vuông ở giữa và thu nhỏ về 256x256 để lưu gọn vào data.json
function fileToAvatarDataUrl(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Vui lòng chọn một tệp ảnh!"));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      reject(new Error("Ảnh quá lớn, vui lòng chọn ảnh dưới 5 MB!"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;

      const context = canvas.getContext("2d");
      URL.revokeObjectURL(objectUrl);

      if (!context) {
        reject(new Error("Trình duyệt không xử lý được ảnh này!"));
        return;
      }

      context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không đọc được ảnh này!"));
    };

    image.src = objectUrl;
  });
}

// Chấm độ mạnh của mật khẩu mới (chỉ để gợi ý, server chỉ yêu cầu từ 6 ký tự)
function passwordStrength(password: string): { score: number; label: string } {
  if (!password) {
    return { score: 0, label: "" };
  }

  if (password.length < 6) {
    return { score: 0, label: "Quá ngắn" };
  }

  let score = 1;
  if (password.length >= 10) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;

  return { score, label: ["", "Yếu", "Trung bình", "Khá", "Mạnh"][score] };
}

// Hiện kết quả lưu của từng ô: đang lưu, thành công hay lỗi
function useSaver() {
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<Message>(null);

  const run = async (task: () => Promise<string>) => {
    setSaving(true);
    setMessage(null);

    try {
      setMessage({ type: "success", text: await task() });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!" });
    } finally {
      setSaving(false);
    }
  };

  return { saving, message, setMessage, run };
}

/* ========== Biểu tượng ========== */

function icon(size: number, ...children: React.ReactNode[]): React.ReactElement {
  return h(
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
    ...children
  );
}

const UserIcon = (size = 22) =>
  icon(size, h("path", { key: 1, d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" }), h("circle", { key: 2, cx: 12, cy: 7, r: 4 }));

const MailIcon = (size = 22) =>
  icon(
    size,
    h("path", { key: 1, d: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }),
    h("polyline", { key: 2, points: "22 6 12 13 2 6" })
  );

const CameraIcon = (size = 22) =>
  icon(
    size,
    h("path", { key: 1, d: "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" }),
    h("circle", { key: 2, cx: 12, cy: 13, r: 4 })
  );

const LockIcon = (size = 22) =>
  icon(
    size,
    h("rect", { key: 1, x: 3, y: 11, width: 18, height: 11, rx: 2 }),
    h("path", { key: 2, d: "M7 11V7a5 5 0 0 1 10 0v4" })
  );

const EyeIcon = (size = 18) =>
  icon(size, h("path", { key: 1, d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }), h("circle", { key: 2, cx: 12, cy: 12, r: 3 }));

const EyeOffIcon = (size = 18) =>
  icon(
    size,
    h("path", {
      key: 1,
      d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24",
    }),
    h("line", { key: 2, x1: 1, y1: 1, x2: 23, y2: 23 })
  );

const ArrowLeftIcon = (size = 18) =>
  icon(size, h("line", { key: 1, x1: 19, y1: 12, x2: 5, y2: 12 }), h("polyline", { key: 2, points: "12 19 5 12 12 5" }));

// Nhân vật ly trà sữa (cùng nhân vật với trang Home), nắp ly màu caramel để nổi trên nền tối
const PfMascot = () =>
  h(
    "svg",
    { width: 38, height: 38, viewBox: "0 0 64 64", "aria-hidden": true },
    h("line", { key: 1, x1: 40, y1: 5, x2: 36, y2: 20, stroke: "#e5563d", strokeWidth: 4, strokeLinecap: "round" }),
    h("path", { key: 2, d: "M16 24h32l-4 32a4 4 0 0 1-4 3.5H24a4 4 0 0 1-4-3.5z", fill: "#fdf3e7" }),
    h("path", { key: 3, d: "M18.5 44h27l-1.5 12a4 4 0 0 1-4 3.5H24a4 4 0 0 1-4-3.5z", fill: "#c68b59" }),
    h("path", {
      key: 4,
      d: "M16 24h32l-4 32a4 4 0 0 1-4 3.5H24a4 4 0 0 1-4-3.5z",
      fill: "none",
      stroke: "#6b4a3a",
      strokeWidth: 2,
      strokeLinejoin: "round",
    }),
    h("rect", { key: 5, x: 13, y: 19, width: 38, height: 6, rx: 3, fill: "#c9814a" }),
    h("circle", { key: 6, cx: 26, cy: 53, r: 2.3, fill: "#3b2417" }),
    h("circle", { key: 7, cx: 32, cy: 50.5, r: 2.3, fill: "#3b2417" }),
    h("circle", { key: 8, cx: 38, cy: 53, r: 2.3, fill: "#3b2417" }),
    h("circle", { key: 9, cx: 32, cy: 56, r: 2.3, fill: "#3b2417" }),
    h("circle", { key: 10, cx: 27, cy: 32, r: 2, fill: "#2a1a12" }),
    h("circle", { key: 11, cx: 37, cy: 32, r: 2, fill: "#2a1a12" }),
    h("path", { key: 12, d: "M28.5 37q3.5 3.5 7 0", fill: "none", stroke: "#2a1a12", strokeWidth: 1.8, strokeLinecap: "round" }),
    h("circle", { key: 13, cx: 23, cy: 36, r: 2.2, fill: "#f9a8b8", opacity: 0.8 }),
    h("circle", { key: 14, cx: 41, cy: 36, r: 2.2, fill: "#f9a8b8", opacity: 0.8 })
  );

// Hình minh họa ly cà phê, ly trà đá, hạt cà phê và lá trà (trang trí cho phần đầu trang)
const ART_SVG = `<svg viewBox="0 0 520 460" aria-hidden="true" focusable="false">
  <defs>
    <g id="pf-bean"><ellipse rx="13" ry="19" fill="#c9814a"/><path d="M-6 -9q10 9 0 18" stroke="#2b1a12" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
    <g id="pf-leaf"><path d="M0 0C10-22 36-26 52-8C42 14 16 20 0 0Z" fill="#7cc18f"/><path d="M4-2Q26-8 46-8" stroke="#1f4d37" stroke-width="2" fill="none" stroke-linecap="round"/></g>
  </defs>
  <circle cx="260" cy="240" r="196" fill="#fffaf2" fill-opacity=".07"/>
  <circle cx="260" cy="240" r="142" fill="#fffaf2" fill-opacity=".08"/>
  <g transform="translate(70 130) rotate(25)"><g class="pf-float" style="--s:0;--r:20deg"><use href="#pf-bean"/></g></g>
  <g transform="translate(470 90) rotate(-30)"><g class="pf-float" style="--s:1;--r:-16deg"><use href="#pf-bean"/></g></g>
  <g transform="translate(50 340) rotate(60)"><g class="pf-float" style="--s:2;--r:24deg"><use href="#pf-bean"/></g></g>
  <g transform="translate(110 52) rotate(-25)"><g class="pf-float" style="--s:3;--r:-10deg"><use href="#pf-leaf"/></g></g>
  <g transform="translate(436 392) rotate(20)"><g class="pf-float" style="--s:4;--r:14deg"><use href="#pf-leaf"/></g></g>
  <g class="pf-cup">
    <path d="M326 150H452L438 382Q436 400 418 400H360Q342 400 340 382Z" fill="#fff" fill-opacity=".55" stroke="#2b1a12" stroke-width="3" stroke-linejoin="round"/>
    <path d="M332 200H446L438 380Q436 392 418 392H360Q344 392 342 380Z" fill="#7cc18f" fill-opacity=".9"/>
    <rect x="352" y="214" width="34" height="34" rx="6" fill="#fff" fill-opacity=".6" stroke="#2b1a12" stroke-width="2" transform="rotate(-12 369 231)"/>
    <rect x="394" y="244" width="30" height="30" rx="6" fill="#fff" fill-opacity=".6" stroke="#2b1a12" stroke-width="2" transform="rotate(14 409 259)"/>
    <rect x="360" y="294" width="32" height="32" rx="6" fill="#fff" fill-opacity=".6" stroke="#2b1a12" stroke-width="2" transform="rotate(8 376 310)"/>
    <line x1="404" y1="72" x2="388" y2="330" stroke="#e5563d" stroke-width="10" stroke-linecap="round"/>
    <circle cx="452" cy="156" r="26" fill="#f6d86a" stroke="#2b1a12" stroke-width="3"/>
    <circle cx="452" cy="156" r="17" fill="#fbe9a1"/>
    <path d="M452 139V173M435 156H469M440 144L464 168M464 144L440 168" stroke="#f6d86a" stroke-width="2"/>
    <ellipse cx="206" cy="402" rx="128" ry="22" fill="#efe3d0" stroke="#2b1a12" stroke-width="3"/>
    <path d="M304 276C356 266 366 340 304 348" fill="none" stroke="#2b1a12" stroke-width="16" stroke-linecap="round"/>
    <path d="M304 276C356 266 366 340 304 348" fill="none" stroke="#fffaf2" stroke-width="7" stroke-linecap="round"/>
    <path d="M108 252H304V300C304 358 262 396 206 396C150 396 108 358 108 300Z" fill="#fffaf2" stroke="#2b1a12" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="206" cy="252" rx="98" ry="17" fill="#4a2c1d" stroke="#2b1a12" stroke-width="3"/>
    <path d="M206 259C188 249 190 240 198 240C203 240 206 244 206 244C206 244 209 240 214 240C222 240 224 249 206 259Z" fill="#e8c9a0"/>
    <circle cx="176" cy="326" r="6" fill="#2b1a12"/>
    <circle cx="236" cy="326" r="6" fill="#2b1a12"/>
    <path d="M192 342Q206 356 220 342" fill="none" stroke="#2b1a12" stroke-width="4" stroke-linecap="round"/>
    <circle cx="156" cy="344" r="9" fill="#f4b6a0" opacity=".75"/>
    <circle cx="256" cy="344" r="9" fill="#f4b6a0" opacity=".75"/>
    <path class="pf-steam" style="--s:0" d="M168 230c-14-18 14-32 0-52"/>
    <path class="pf-steam" style="--s:1" d="M206 224c-14-18 14-32 0-52"/>
    <path class="pf-steam" style="--s:2" d="M244 230c-14-18 14-32 0-52"/>
  </g>
</svg>`;

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Playfair+Display:wght@700;900&display=swap');

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: #fbf5ec;
  }

  .pf-page {
    min-height: 100vh;
    padding: 0 20px 72px;
    background:
      radial-gradient(900px 520px at 90% 0%, rgba(201, 129, 74, 0.2), transparent 62%),
      radial-gradient(700px 440px at 0% 100%, rgba(76, 175, 125, 0.16), transparent 62%),
      #fbf5ec;
    color: #2b1a12;
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  }

  .pf-page button:focus-visible,
  .pf-page input:focus-visible {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  /* ----- Thanh trên cùng ----- */
  .pf-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    max-width: 1120px;
    margin: 0 auto;
    padding: 18px 0;
  }

  .pf-brand {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0;
    border: none;
    background: none;
    color: #2b1a12;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 24px;
    font-weight: 900;
    cursor: pointer;
  }

  .pf-brand svg {
    display: block;
    width: 38px;
    height: 38px;
    transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .pf-brand:hover svg {
    transform: rotate(-12deg) scale(1.1);
  }

  .pf-back {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 9px 18px;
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

  .pf-back:hover {
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-main {
    max-width: 1120px;
    margin: 0 auto;
  }

  /* ----- Phần đầu: ảnh đại diện + tên ----- */
  .pf-hero {
    position: relative;
    overflow: hidden;
    padding: 48px;
    border-radius: 32px;
    background:
      radial-gradient(520px 320px at 85% 10%, rgba(201, 129, 74, 0.42), transparent 62%),
      linear-gradient(135deg, #2b1a12, #5a3825);
    box-shadow: 0 30px 70px -30px rgba(43, 26, 18, 0.6);
    color: #fbf5ec;
    animation: pf-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .pf-hero-art {
    position: absolute;
    right: -10px;
    bottom: -34px;
    width: min(44%, 420px);
    pointer-events: none;
  }

  .pf-hero-art svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .pf-hero-body {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 36px;
  }

  .pf-avatar-wrap {
    position: relative;
    flex-shrink: 0;
    width: 156px;
    height: 156px;
  }

  .pf-ring {
    position: absolute;
    inset: -7px;
    border-radius: 50%;
    background: conic-gradient(from 0deg, #c9814a, #7cc18f, #fbf5ec, #c9814a);
    animation: pf-spin 9s linear infinite;
  }

  .pf-avatar {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
    border: 5px solid #3a2417;
    border-radius: 50%;
    background: #3a2417;
    object-fit: cover;
  }

  .pf-avatar-fallback {
    display: grid;
    place-items: center;
    background: #c9814a;
    color: #2b1a12;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 64px;
    font-weight: 900;
  }

  .pf-eyebrow {
    color: #e0b98f;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .pf-name {
    margin: 6px 0 4px;
    color: #fff;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: clamp(32px, 5vw, 54px);
    font-weight: 900;
    line-height: 1.05;
    overflow-wrap: anywhere;
  }

  .pf-email {
    margin: 0 0 16px;
    color: rgba(251, 245, 236, 0.82);
    font-size: 15px;
    overflow-wrap: anywhere;
  }

  .pf-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pf-chip {
    padding: 5px 14px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    font-size: 12.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
  }

  /* ----- Các ô thông tin: mỗi ô một trường riêng ----- */
  .pf-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
    margin-top: 24px;
  }

  .pf-card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 28px;
    overflow: hidden;
    border: 1px solid rgba(43, 26, 18, 0.07);
    border-radius: 26px;
    box-shadow: 0 14px 34px -20px rgba(43, 26, 18, 0.45);
    transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s;
    animation: pf-rise 0.8s cubic-bezier(0.16, 1, 0.3, 1) backwards;
    animation-delay: calc(var(--i, 0) * 0.1s + 0.25s);
  }

  .pf-card:hover,
  .pf-card:focus-within {
    transform: translateY(-4px);
    box-shadow: 0 24px 44px -22px rgba(43, 26, 18, 0.55);
  }

  .pf-card.image {
    grid-row: span 2;
    background: linear-gradient(160deg, #fff3e3, #f1dfcb);
  }

  .pf-card.name {
    background: linear-gradient(160deg, #fffaf2, #f6e6cf);
  }

  .pf-card.email {
    background: linear-gradient(160deg, #fffaf2, #e4efe0);
  }

  .pf-card.password {
    grid-column: 1 / -1;
    background: linear-gradient(135deg, #2b1a12, #4a2c1d);
    color: #fbf5ec;
  }

  .pf-card-mark {
    position: absolute;
    top: -18px;
    right: -18px;
    opacity: 0.07;
    pointer-events: none;
  }

  .pf-card-head {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .pf-card-badge {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 46px;
    height: 46px;
    border-radius: 15px;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-card.email .pf-card-badge {
    background: #2f6f4f;
  }

  .pf-card.image .pf-card-badge,
  .pf-card.password .pf-card-badge {
    background: #c9814a;
    color: #2b1a12;
  }

  .pf-card-title {
    margin: 0;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 22px;
    font-weight: 900;
    line-height: 1.2;
  }

  .pf-card-desc {
    margin: 2px 0 0;
    font-size: 13.5px;
    line-height: 1.5;
    opacity: 0.75;
  }

  .pf-fields {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .pf-fields.two {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 18px;
  }

  .pf-field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .pf-field label {
    font-size: 13px;
    font-weight: 600;
  }

  .pf-hint {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.5;
    opacity: 0.72;
  }

  .pf-input-wrap {
    position: relative;
  }

  .pf-input {
    width: 100%;
    padding: 12px 16px;
    border: 1.5px solid rgba(43, 26, 18, 0.2);
    border-radius: 14px;
    outline: none;
    background: #fff;
    color: #2b1a12;
    font: inherit;
    font-size: 15px;
    transition: border-color 0.2s, box-shadow 0.2s;
  }

  .pf-input::placeholder {
    color: #a39588;
  }

  .pf-input:focus {
    border-color: #c9814a;
    box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.2);
  }

  .pf-input.has-toggle {
    padding-right: 48px;
  }

  .pf-card.password .pf-input {
    border-color: rgba(255, 255, 255, 0.22);
    background: rgba(255, 255, 255, 0.08);
    color: #fbf5ec;
  }

  .pf-card.password .pf-input::placeholder {
    color: rgba(251, 245, 236, 0.5);
  }

  .pf-toggle {
    position: absolute;
    top: 50%;
    right: 8px;
    display: flex;
    padding: 8px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    opacity: 0.7;
    transform: translateY(-50%);
    transition: background 0.2s, opacity 0.2s;
  }

  .pf-toggle:hover {
    background: rgba(43, 26, 18, 0.08);
    opacity: 1;
  }

  .pf-card.password .pf-toggle {
    color: #fbf5ec;
  }

  .pf-card.password .pf-toggle:hover {
    background: rgba(255, 255, 255, 0.12);
  }

  .pf-page .pf-card.password button:focus-visible,
  .pf-page .pf-card.password input:focus-visible {
    outline-color: #e0b98f;
  }

  /* ----- Ô ảnh đại diện ----- */
  .pf-preview {
    position: relative;
    align-self: center;
    width: 170px;
    height: 170px;
    margin: 6px 0;
  }

  .pf-preview .pf-ring {
    inset: -6px;
  }

  .pf-preview .pf-avatar {
    border-color: #f1dfcb;
    background: #f1dfcb;
  }

  .pf-preview .pf-avatar-fallback {
    font-size: 68px;
  }

  .pf-file-input {
    display: none;
  }

  .pf-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }

  .pf-url-row {
    display: flex;
    gap: 10px;
  }

  .pf-url-row .pf-input {
    flex: 1;
    min-width: 0;
  }

  /* ----- Thanh đo độ mạnh mật khẩu ----- */
  .pf-meter {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 6px;
  }

  .pf-meter span {
    height: 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    transition: background 0.3s;
  }

  .pf-meter.level-0 span.on,
  .pf-meter.level-1 span.on {
    background: #e5563d;
  }

  .pf-meter.level-2 span.on {
    background: #f59e0b;
  }

  .pf-meter.level-3 span.on {
    background: #9be3b6;
  }

  .pf-meter.level-4 span.on {
    background: #4caf7d;
  }

  .pf-meter-label {
    min-height: 18px;
    margin: 6px 0 0;
    font-size: 12.5px;
    font-weight: 600;
    opacity: 0.85;
  }

  /* ----- Nút và thông báo ----- */
  .pf-foot {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: auto;
  }

  .pf-msg {
    flex: 1;
    min-width: 160px;
    margin: 0;
    font-size: 13.5px;
    font-weight: 600;
    line-height: 1.5;
  }

  .pf-msg.success {
    color: #1f6b3f;
  }

  .pf-msg.error {
    color: #b3261e;
  }

  .pf-card.password .pf-msg.success {
    color: #9be3b6;
  }

  .pf-card.password .pf-msg.error {
    color: #ffb4a8;
  }

  .pf-save,
  .pf-ghost {
    padding: 10px 22px;
    border-radius: 999px;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, color 0.2s, opacity 0.2s;
  }

  .pf-save {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
    border: none;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-save:hover:not(:disabled) {
    background: #a8642f;
  }

  .pf-card.email .pf-save {
    background: #2f6f4f;
  }

  .pf-card.email .pf-save:hover:not(:disabled) {
    background: #1f4d37;
  }

  .pf-card.password .pf-save {
    background: #c9814a;
    color: #2b1a12;
  }

  .pf-card.password .pf-save:hover:not(:disabled) {
    background: #e0a06b;
  }

  .pf-save:disabled,
  .pf-ghost:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .pf-ghost {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 1.5px solid rgba(43, 26, 18, 0.35);
    background: transparent;
    color: #2b1a12;
  }

  .pf-ghost:hover:not(:disabled) {
    background: #2b1a12;
    color: #fbf5ec;
  }

  /* ----- Hiệu ứng ----- */
  @keyframes pf-in {
    from {
      opacity: 0;
      transform: translateY(24px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes pf-rise {
    from {
      opacity: 0;
      transform: translateY(30px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  @keyframes pf-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .pf-steam {
    fill: none;
    stroke: #e8d8c6;
    stroke-width: 6;
    stroke-linecap: round;
    stroke-dasharray: 60 200;
    opacity: 0;
    animation: pf-steam 3.2s ease-in-out infinite;
    animation-delay: calc(var(--s, 0) * 0.7s);
  }

  @keyframes pf-steam {
    0% {
      opacity: 0;
      transform: translateY(14px);
      stroke-dashoffset: 60;
    }
    30% {
      opacity: 0.85;
    }
    100% {
      opacity: 0;
      transform: translateY(-22px);
      stroke-dashoffset: -40;
    }
  }

  .pf-float {
    transform-box: fill-box;
    transform-origin: center;
    animation: pf-floaty 6s ease-in-out infinite;
    animation-delay: calc(var(--s, 0) * -1.3s);
  }

  @keyframes pf-floaty {
    0%,
    100% {
      transform: translateY(0) rotate(0deg);
    }
    50% {
      transform: translateY(-14px) rotate(var(--r, 12deg));
    }
  }

  .pf-cup {
    animation: pf-bob 5s ease-in-out infinite;
  }

  @keyframes pf-bob {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-9px);
    }
  }

  /* ----- Màn hình hẹp ----- */
  @media (max-width: 900px) {
    .pf-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .pf-card.image {
      grid-row: auto;
    }

    .pf-hero {
      padding: 32px 24px;
    }

    .pf-hero-body {
      flex-direction: column;
      align-items: flex-start;
      gap: 24px;
    }

    .pf-hero-art {
      opacity: 0.35;
    }
  }

  @media (max-width: 600px) {
    .pf-page {
      padding: 0 14px 56px;
    }

    .pf-card {
      padding: 22px;
    }

    .pf-fields.two {
      grid-template-columns: minmax(0, 1fr);
    }

    .pf-url-row {
      flex-direction: column;
    }

    .pf-hero-art {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pf-hero,
    .pf-card,
    .pf-ring,
    .pf-steam,
    .pf-float,
    .pf-cup {
      animation: none;
    }

    .pf-steam {
      opacity: 0.6;
    }

    .pf-card,
    .pf-brand svg,
    .pf-meter span {
      transition: none;
    }

    .pf-card:hover,
    .pf-card:focus-within {
      transform: none;
    }
  }
`;

/* ========== Các thành phần nhỏ ========== */

// Ảnh đại diện; không có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu của tên
function PfAvatar(props: { name: string; image?: string }): React.ReactElement {
  const { name, image } = props;
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
  }, [image]);

  return image && !failed
    ? h("img", { className: "pf-avatar", src: image, alt: "", onError: () => setFailed(true) })
    : h("span", { className: "pf-avatar pf-avatar-fallback", "aria-hidden": true }, (name || "?").trim().charAt(0).toUpperCase());
}

function TextField(props: {
  id: string;
  label: string;
  type: "text" | "email";
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  hint?: string;
}): React.ReactElement {
  const { id, label, type, value, onChange, placeholder, autoComplete, hint } = props;

  return h(
    "div",
    { className: "pf-field" },
    h("label", { htmlFor: id }, label),
    h("input", {
      id,
      className: "pf-input",
      type,
      value,
      placeholder,
      autoComplete,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    }),
    hint ? h("p", { className: "pf-hint" }, hint) : null
  );
}

// Ô nhập mật khẩu có nút hiện / ẩn
function PasswordInput(props: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  placeholder?: string;
}): React.ReactElement {
  const { id, label, value, onChange, autoComplete, placeholder } = props;
  const [visible, setVisible] = useState<boolean>(false);

  return h(
    "div",
    { className: "pf-field" },
    h("label", { htmlFor: id }, label),
    h(
      "div",
      { className: "pf-input-wrap" },
      h("input", {
        id,
        className: "pf-input has-toggle",
        type: visible ? "text" : "password",
        value,
        placeholder,
        autoComplete,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
      }),
      h(
        "button",
        {
          className: "pf-toggle",
          type: "button",
          "aria-label": visible ? "Ẩn mật khẩu" : "Hiện mật khẩu",
          "aria-pressed": visible,
          onClick: () => setVisible((current) => !current),
        },
        visible ? EyeOffIcon() : EyeIcon()
      )
    )
  );
}

// Khung của mỗi ô: là một form riêng, có tiêu đề, biểu tượng chìm trang trí và nút lưu riêng
function Card(props: {
  tone: "image" | "name" | "email" | "password";
  index: number;
  id: string;
  title: string;
  desc: string;
  badge: React.ReactElement;
  mark: React.ReactElement;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  children?: React.ReactNode;
}): React.ReactElement {
  const { tone, index, id, title, desc, badge, mark, onSubmit, children } = props;

  return h(
    "form",
    {
      className: `pf-card ${tone}`,
      style: { "--i": index } as React.CSSProperties,
      "aria-labelledby": id,
      noValidate: true,
      onSubmit,
    },
    h("span", { className: "pf-card-mark", "aria-hidden": true }, mark),
    h(
      "div",
      { className: "pf-card-head" },
      h("span", { className: "pf-card-badge" }, badge),
      h("div", null, h("h2", { id, className: "pf-card-title" }, title), h("p", { className: "pf-card-desc" }, desc))
    ),
    children
  );
}

// Chân mỗi ô: thông báo kết quả và nút lưu (chỉ bấm được khi có thay đổi)
function CardFoot(props: { message: Message; saving: boolean; dirty: boolean; label?: string }): React.ReactElement {
  const { message, saving, dirty, label } = props;

  return h(
    "div",
    { className: "pf-foot" },
    message ? h("p", { className: `pf-msg ${message.type}`, role: message.type === "error" ? "alert" : "status" }, message.text) : null,
    h("button", { className: "pf-save", type: "submit", disabled: saving || !dirty }, saving ? "Đang lưu..." : label ?? "Lưu thay đổi")
  );
}

/* ========== Bốn ô chỉnh sửa ========== */

type CardProps = { user: StoredUser; index: number; onUpdated: (user: StoredUser) => void };

// Ô 1: ảnh đại diện (chọn ảnh từ máy hoặc dán liên kết)
function ImageCard(props: CardProps): React.ReactElement {
  const { user, index, onUpdated } = props;
  const [draft, setDraft] = useState<string>(user.image ?? "");
  const [url, setUrl] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);
  const saver = useSaver();

  useEffect(() => {
    setDraft(user.image ?? "");
  }, [user.image]);

  const dirty = draft !== (user.image ?? "");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file) {
      return;
    }

    try {
      setDraft(await fileToAvatarDataUrl(file));
      saver.setMessage(null);
    } catch (error) {
      saver.setMessage({ type: "error", text: error instanceof Error ? error.message : "Không đọc được ảnh này!" });
    }
  };

  const handleUseUrl = () => {
    const value = url.trim();

    if (!/^https?:\/\/\S+$/i.test(value)) {
      saver.setMessage({ type: "error", text: "Liên kết ảnh phải bắt đầu bằng http:// hoặc https://" });
      return;
    }

    setDraft(value);
    setUrl("");
    saver.setMessage(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    saver.run(async () => {
      const result = await api<{ user: StoredUser }>("/api/profile", { method: "PUT", body: { image: draft } });
      onUpdated(result.user);
      return draft ? "Đã cập nhật ảnh đại diện." : "Đã xóa ảnh đại diện.";
    });
  };

  return h(
    Card,
    {
      tone: "image",
      index,
      id: "pf-image-title",
      title: "Ảnh đại diện",
      desc: "Hiển thị ở trang chủ cạnh tên của bạn.",
      badge: CameraIcon(),
      mark: CameraIcon(150),
      onSubmit: handleSubmit,
    },
    h("div", { className: "pf-preview" }, h("span", { className: "pf-ring" }), h(PfAvatar, { name: user.name, image: draft })),
    h("input", { ref: fileRef, className: "pf-file-input", type: "file", accept: "image/*", tabIndex: -1, "aria-hidden": true, onChange: handleFile }),
    h(
      "div",
      { className: "pf-actions" },
      h("button", { className: "pf-ghost", type: "button", onClick: () => fileRef.current?.click() }, CameraIcon(18), "Chọn ảnh từ máy"),
      h("button", { className: "pf-ghost", type: "button", disabled: draft === "", onClick: () => setDraft("") }, "Xóa ảnh")
    ),
    h(
      "div",
      { className: "pf-field" },
      h("label", { htmlFor: "pf-image-url" }, "Hoặc dùng liên kết ảnh"),
      h(
        "div",
        { className: "pf-url-row" },
        h("input", {
          id: "pf-image-url",
          className: "pf-input",
          type: "text",
          value: url,
          placeholder: "https://...",
          autoComplete: "off",
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => setUrl(e.target.value),
        }),
        h("button", { className: "pf-ghost", type: "button", disabled: url.trim() === "", onClick: handleUseUrl }, "Dùng")
      ),
      h("p", { className: "pf-hint" }, "Ảnh chọn từ máy sẽ được cắt vuông và thu nhỏ. Nhớ bấm “Lưu thay đổi” để áp dụng.")
    ),
    h(CardFoot, { message: saver.message, saving: saver.saving, dirty, label: "Lưu ảnh" })
  );
}

// Ô 2: họ và tên
function NameCard(props: CardProps): React.ReactElement {
  const { user, index, onUpdated } = props;
  const [name, setName] = useState<string>(user.name);
  const saver = useSaver();

  useEffect(() => {
    setName(user.name);
  }, [user.name]);

  const dirty = name.trim() !== user.name;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = name.trim();

    if (!trimmed) {
      saver.setMessage({ type: "error", text: "Vui lòng nhập họ tên!" });
      return;
    }

    if (trimmed.length > 60) {
      saver.setMessage({ type: "error", text: "Họ tên tối đa 60 ký tự!" });
      return;
    }

    saver.run(async () => {
      const result = await api<{ user: StoredUser }>("/api/profile", { method: "PUT", body: { name: trimmed } });
      onUpdated(result.user);
      return "Đã cập nhật họ tên.";
    });
  };

  return h(
    Card,
    {
      tone: "name",
      index,
      id: "pf-name-title",
      title: "Họ và tên",
      desc: "Tên hiển thị của bạn trên trang web.",
      badge: UserIcon(),
      mark: UserIcon(150),
      onSubmit: handleSubmit,
    },
    h(
      "div",
      { className: "pf-fields" },
      h(TextField, { id: "pf-name", label: "Họ và tên", type: "text", value: name, onChange: setName, placeholder: "Nguyễn Văn A", autoComplete: "name" })
    ),
    h(CardFoot, { message: saver.message, saving: saver.saving, dirty })
  );
}

// Ô 3: email (đổi email phải nhập mật khẩu hiện tại để xác nhận)
function EmailCard(props: CardProps): React.ReactElement {
  const { user, index, onUpdated } = props;
  const [email, setEmail] = useState<string>(user.email);
  const [password, setPassword] = useState<string>("");
  const saver = useSaver();

  useEffect(() => {
    setEmail(user.email);
  }, [user.email]);

  const trimmed = email.trim().toLowerCase();
  const dirty = trimmed !== user.email.toLowerCase();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!EMAIL_REGEX.test(trimmed)) {
      saver.setMessage({ type: "error", text: "Email không hợp lệ!" });
      return;
    }

    if (!password) {
      saver.setMessage({ type: "error", text: "Vui lòng nhập mật khẩu hiện tại để xác nhận!" });
      return;
    }

    saver.run(async () => {
      const result = await api<{ user: StoredUser }>("/api/profile", {
        method: "PUT",
        body: { email: trimmed, currentPassword: password },
      });
      onUpdated(result.user);
      setPassword("");
      return "Đã cập nhật email.";
    });
  };

  return h(
    Card,
    {
      tone: "email",
      index,
      id: "pf-email-title",
      title: "Email",
      desc: "Dùng để đăng nhập vào tài khoản.",
      badge: MailIcon(),
      mark: MailIcon(150),
      onSubmit: handleSubmit,
    },
    h(
      "div",
      { className: "pf-fields" },
      h(TextField, { id: "pf-email", label: "Địa chỉ email", type: "email", value: email, onChange: setEmail, placeholder: "ban@example.com", autoComplete: "email" }),
      dirty
        ? h(PasswordInput, {
            id: "pf-email-password",
            label: "Mật khẩu hiện tại (để xác nhận)",
            value: password,
            onChange: setPassword,
            autoComplete: "current-password",
          })
        : h("p", { className: "pf-hint" }, "Khi đổi email, bạn sẽ cần nhập mật khẩu hiện tại để xác nhận.")
    ),
    h(CardFoot, { message: saver.message, saving: saver.saving, dirty })
  );
}

// Ô 4: mật khẩu (cần mật khẩu hiện tại, có thanh đo độ mạnh)
function PasswordCard(props: CardProps): React.ReactElement {
  const { index, onUpdated } = props;
  const [current, setCurrent] = useState<string>("");
  const [next, setNext] = useState<string>("");
  const [confirm, setConfirm] = useState<string>("");
  const saver = useSaver();

  const dirty = current !== "" || next !== "" || confirm !== "";
  const strength = passwordStrength(next);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!current) {
      saver.setMessage({ type: "error", text: "Vui lòng nhập mật khẩu hiện tại!" });
      return;
    }

    if (next.length < 6) {
      saver.setMessage({ type: "error", text: "Mật khẩu mới phải có ít nhất 6 ký tự!" });
      return;
    }

    if (next === current) {
      saver.setMessage({ type: "error", text: "Mật khẩu mới phải khác mật khẩu hiện tại!" });
      return;
    }

    if (next !== confirm) {
      saver.setMessage({ type: "error", text: "Mật khẩu xác nhận không khớp!" });
      return;
    }

    saver.run(async () => {
      const result = await api<{ user: StoredUser }>("/api/profile", {
        method: "PUT",
        body: { currentPassword: current, newPassword: next },
      });
      onUpdated(result.user);
      setCurrent("");
      setNext("");
      setConfirm("");
      return "Đã đổi mật khẩu.";
    });
  };

  return h(
    Card,
    {
      tone: "password",
      index,
      id: "pf-password-title",
      title: "Mật khẩu",
      desc: "Nên dùng mật khẩu dài, có chữ hoa, chữ thường, số và ký tự đặc biệt.",
      badge: LockIcon(),
      mark: LockIcon(150),
      onSubmit: handleSubmit,
    },
    h(
      "div",
      { className: "pf-fields two" },
      h(PasswordInput, { id: "pf-pw-current", label: "Mật khẩu hiện tại", value: current, onChange: setCurrent, autoComplete: "current-password" }),
      h("div", null),
      h(PasswordInput, { id: "pf-pw-new", label: "Mật khẩu mới", value: next, onChange: setNext, autoComplete: "new-password", placeholder: "Ít nhất 6 ký tự" }),
      h(PasswordInput, { id: "pf-pw-confirm", label: "Nhập lại mật khẩu mới", value: confirm, onChange: setConfirm, autoComplete: "new-password" })
    ),
    h(
      "div",
      null,
      h(
        "div",
        { className: `pf-meter level-${strength.score}`, "aria-hidden": true },
        ...[0, 1, 2, 3].map((i) => h("span", { key: i, className: i < strength.score ? "on" : undefined }))
      ),
      h("p", { className: "pf-meter-label" }, strength.label ? `Độ mạnh: ${strength.label}` : "")
    ),
    h(CardFoot, { message: saver.message, saving: saver.saving, dirty, label: "Đổi mật khẩu" })
  );
}

/* ========== Trang Profile ========== */

export default function Profile(): React.ReactElement | null {
  const navigate = useNavigate();
  const [user, setUser] = useState<StoredUser | null>(() => getStoredUser());

  // Chưa đăng nhập thì về trang login
  useEffect(() => {
    if (!getStoredUser()) {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  // Lấy thông tin mới nhất từ server (phòng khi dữ liệu đã đổi từ lúc đăng nhập)
  useEffect(() => {
    if (!getStoredUser()) {
      return;
    }

    const controller = new AbortController();

    api<StoredUser>("/api/profile", { signal: controller.signal })
      .then((fresh) => {
        setUser(fresh);
        saveStoredUser(fresh);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        // Tài khoản không còn tồn tại: đăng xuất
        if (error instanceof Error && error.message === "Vui lòng đăng nhập lại!") {
          sessionStorage.removeItem("user");
          navigate("/login", { replace: true });
        }
      });

    return () => controller.abort();
  }, [navigate]);

  const handleUpdated = (updated: StoredUser) => {
    setUser(updated);
    saveStoredUser(updated);
  };

  if (!user) {
    return null;
  }

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "div",
      { className: "pf-page" },

      // Thanh trên cùng
      h(
        "header",
        { className: "pf-top" },
        h("button", { className: "pf-brand", type: "button", "aria-label": "Eyyo Shop, về trang chủ", onClick: () => navigate("/home") }, PfMascot(), h("span", null, "Eyyo Shop")),
        h("button", { className: "pf-back", type: "button", onClick: () => navigate("/home") }, ArrowLeftIcon(), "Về trang chủ")
      ),

      h(
        "main",
        { className: "pf-main" },

        // Phần đầu: xem nhanh thông tin
        h(
          "section",
          { className: "pf-hero", "aria-label": "Thông tin tài khoản" },
          h("div", { className: "pf-hero-art", "aria-hidden": true, dangerouslySetInnerHTML: { __html: ART_SVG } }),
          h(
            "div",
            { className: "pf-hero-body" },
            h("div", { className: "pf-avatar-wrap" }, h("span", { className: "pf-ring" }), h(PfAvatar, { name: user.name, image: user.image })),
            h(
              "div",
              null,
              h("span", { className: "pf-eyebrow" }, "Hồ sơ của bạn"),
              h("h1", { className: "pf-name" }, user.name),
              h("p", { className: "pf-email" }, user.email),
              h(
                "ul",
                { className: "pf-chips" },
                h("li", { className: "pf-chip" }, `ID ${user.id}`),
                h("li", { className: "pf-chip" }, ROLE_LABELS[user.role] ?? user.role)
              )
            )
          )
        ),

        // Các ô chỉnh sửa, mỗi trường một ô riêng
        h(
          "div",
          { className: "pf-grid" },
          h(ImageCard, { user, index: 0, onUpdated: handleUpdated }),
          h(NameCard, { user, index: 1, onUpdated: handleUpdated }),
          h(EmailCard, { user, index: 2, onUpdated: handleUpdated }),
          h(PasswordCard, { user, index: 3, onUpdated: handleUpdated })
        )
      )
    )
  );
}