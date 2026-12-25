import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { NotificationBell } from "./notificationBell";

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

interface Address {
  id: number;
  fullName: string;
  phone: string;
  address: string;
  isDefault: boolean;
}

// Thông tin đầy đủ của trang Profile (ngoài phần lưu trong phiên đăng nhập còn có số điện thoại, giới tính, địa chỉ)
interface ProfileData extends StoredUser {
  phone?: string;
  gender?: string;
  addresses?: Address[];
}

interface OrderItem {
  size?: string;
  ice?: string;
  productId?: number;
  name: string;
  image?: string;
  price: number;
  quantity: number;
}

interface Order {
  id: number;
  createdAt?: number | string;
  status?: string;
  items?: OrderItem[];
  total?: number;
}

const GENDER_OPTIONS = [
  { value: "male", label: "Nam" },
  { value: "female", label: "Nữ" },
  { value: "other", label: "Khác" },
];

const PHONE_REGEX = /^\+?[0-9][0-9\s.-]{7,14}$/;
const MAX_ADDRESSES = 10;

const ORDER_STATUS: Record<string, string> = {
  pending: "Chờ xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn thành",
  cancelled: "Đã hủy",
};

const vndFormatter = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

const ACCOUNT_LABELS: Record<string, string> = {
  admin: "Tài khoản quản trị",
  user: "Tài khoản khách hàng",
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

function saveStoredUser(user: ProfileData): void {
  try {
    // Phiên đăng nhập chỉ giữ phần cần thiết, không lưu số điện thoại hay địa chỉ
    const { id, name, email, role, image } = user;
    sessionStorage.setItem("user", JSON.stringify({ id, name, email, role, image }));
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

const SparkleIcon = (size = 18) =>
  icon(size, h("path", { key: 1, d: "M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z", fill: "currentColor" }));

const PinIcon = (size = 22) =>
  icon(size, h("path", { key: 1, d: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" }), h("circle", { key: 2, cx: 12, cy: 10, r: 3 }));

const PhoneIcon = (size = 22) =>
  icon(
    size,
    h("path", {
      key: 1,
      d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z",
    })
  );

const ReceiptIcon = (size = 22) =>
  icon(
    size,
    h("path", { key: 1, d: "M4 2v20l3-2 3 2 3-2 3 2 3-2V2l-3 2-3-2-3 2-3-2-3 2z" }),
    h("line", { key: 2, x1: 8, y1: 9, x2: 16, y2: 9 }),
    h("line", { key: 3, x1: 8, y1: 13, x2: 14, y2: 13 })
  );

const PackageIcon = (size = 22) =>
  icon(
    size,
    h("path", { key: 1, d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" }),
    h("polyline", { key: 2, points: "3.27 6.96 12 12.01 20.73 6.96" }),
    h("line", { key: 3, x1: 12, y1: 22.08, x2: 12, y2: 12 })
  );

const PlusIcon = (size = 18) =>
  icon(size, h("line", { key: 1, x1: 12, y1: 5, x2: 12, y2: 19 }), h("line", { key: 2, x1: 5, y1: 12, x2: 19, y2: 12 }));

const EditIcon = (size = 18) =>
  icon(size, h("path", { key: 1, d: "M12 20h9" }), h("path", { key: 2, d: "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" }));

const TrashIcon = (size = 18) =>
  icon(
    size,
    h("polyline", { key: 1, points: "3 6 5 6 21 6" }),
    h("path", { key: 2, d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" })
  );

const CheckIcon = (size = 18) => icon(size, h("polyline", { key: 1, points: "20 6 9 17 4 12" }));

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
      className: "pf-overlay",
      onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          props.onClose();
        }
      },
    },
    h("div", { ref: dialogRef, className: "pf-dialog", role: "dialog", "aria-modal": true, "aria-labelledby": props.labelId }, props.children)
  );
}

/* ========== Header và Footer (giống trang Home) ========== */

// Các mục điều hướng nằm bên trái thanh tìm kiếm
const NAV_ITEMS = [
	{ to: "/product", label: "Sản Phẩm" },
	{ to: "/contact", label: "Liên Hệ" },
	{ to: "/menu", label: "Thực Đơn" },
];

interface Product {
	id: number;
	name: string;
	image: string;
	price: number;
	category: string;
	quantity: number;
	description: string;
}

interface CartItem {
	id: number;
	name: string;
	image: string;
	price: number;
	quantity: number;
	size?: string; // kích cỡ ly (S, M, L, XL) khi đặt từ trang chi tiết
	ice?: string; // lượng đá khi đặt từ trang chi tiết
}

// Đọc / ghi danh sách trong localStorage (giỏ hàng, yêu thích)
function readList<T>(key: string): T[] {
	try {
		const raw = localStorage.getItem(key);
		const list = raw ? JSON.parse(raw) : [];
		return Array.isArray(list) ? (list as T[]) : [];
	} catch {
		return [];
	}
}

// Đếm số loại sản phẩm trong giỏ hàng
function getCartCount(): number {
	return readList<CartItem>("cart").length;
}

// Bỏ dấu tiếng Việt và chữ hoa để so sánh khi tìm kiếm
function normalizeText(text: string): string {
	return text
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/đ/g, "d")
		.toLowerCase()
		.trim();
}

// Tạo icon SVG đơn giản (stroke theo màu chữ)
function navIcon(...children: React.ReactNode[]): React.ReactElement {
	return h(
		"svg",
		{
			width: 22,
			height: 22,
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

const NavSearchIcon = () =>
	navIcon(
		h("circle", { key: 1, cx: 11, cy: 11, r: 7 }),
		h("path", { key: 2, d: "M21 21l-4.3-4.3" })
	);

const NavCartIcon = () =>
	navIcon(
		h("circle", { key: 1, cx: 9, cy: 21, r: 1 }),
		h("circle", { key: 2, cx: 20, cy: 21, r: 1 }),
		h("path", {
			key: 3,
			d: "M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6",
		})
	);

const NavUserIcon = () =>
	navIcon(
		h("path", { key: 1, d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" }),
		h("circle", { key: 2, cx: 12, cy: 7, r: 4 })
	);

const NavHeartIcon = () =>
	navIcon(
		h("path", {
			key: 1,
			d: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z",
		})
	);

const NavLogoutIcon = () =>
	navIcon(
		h("path", { key: 1, d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }),
		h("polyline", { key: 2, points: "16 17 21 12 16 7" }),
		h("line", { key: 3, x1: 21, y1: 12, x2: 9, y2: 12 })
	);

// Nhân vật ly trà sữa trân châu (dùng cho nút chat)
const NavMascot = () =>
	h(
		"svg",
		{ width: 44, height: 44, viewBox: "0 0 64 64", "aria-hidden": true },
		// ống hút
		h("line", { key: 1, x1: 40, y1: 5, x2: 36, y2: 20, stroke: "#e53935", strokeWidth: 4, strokeLinecap: "round" }),
		// thân ly (nền kem sữa)
		h("path", { key: 2, d: "M16 24h32l-4 32a4 4 0 0 1-4 3.5H24a4 4 0 0 1-4-3.5z", fill: "#fdf3e7" }),
		// lớp trà
		h("path", { key: 3, d: "M18.5 44h27l-1.5 12a4 4 0 0 1-4 3.5H24a4 4 0 0 1-4-3.5z", fill: "#c68b59" }),
		// viền ly
		h("path", {
			key: 4,
			d: "M16 24h32l-4 32a4 4 0 0 1-4 3.5H24a4 4 0 0 1-4-3.5z",
			fill: "none",
			stroke: "#6b4a3a",
			strokeWidth: 2,
			strokeLinejoin: "round",
		}),
		// nắp ly
		h("rect", { key: 5, x: 13, y: 19, width: 38, height: 6, rx: 3, fill: "#2b1a12" }),
		// trân châu
		h("circle", { key: 6, cx: 26, cy: 53, r: 2.3, fill: "#3b2417" }),
		h("circle", { key: 7, cx: 32, cy: 50.5, r: 2.3, fill: "#3b2417" }),
		h("circle", { key: 8, cx: 38, cy: 53, r: 2.3, fill: "#3b2417" }),
		h("circle", { key: 9, cx: 32, cy: 56, r: 2.3, fill: "#3b2417" }),
		// mắt, miệng, má hồng
		h("circle", { key: 10, cx: 27, cy: 32, r: 2, fill: "#2a1a12" }),
		h("circle", { key: 11, cx: 37, cy: 32, r: 2, fill: "#2a1a12" }),
		h("path", { key: 12, d: "M28.5 37q3.5 3.5 7 0", fill: "none", stroke: "#2a1a12", strokeWidth: 1.8, strokeLinecap: "round" }),
		h("circle", { key: 13, cx: 23, cy: 36, r: 2.2, fill: "#f9a8b8", opacity: 0.8 }),
		h("circle", { key: 14, cx: 41, cy: 36, r: 2.2, fill: "#f9a8b8", opacity: 0.8 })
	);

const MAX_SUGGESTIONS = 6; // số gợi ý tối đa trong bảng tìm kiếm

// Ảnh đại diện của người dùng; không có ảnh hoặc ảnh lỗi thì hiện chữ cái đầu của tên
function Avatar(props: { name: string; image?: string }): React.ReactElement {
	const [failed, setFailed] = useState<boolean>(false);
	const initial = (props.name || "?").trim().charAt(0).toUpperCase();

	return props.image && !failed
		? h("img", { className: "user-avatar", src: props.image, alt: "", onError: () => setFailed(true) })
		: h("span", { className: "user-avatar user-avatar-fallback", "aria-hidden": true }, initial);
}

// Ô tìm kiếm: gõ từ khóa thì hiện bảng nhỏ bên dưới với ảnh và tên sản phẩm, không có thì báo "Không tìm thấy kết quả"
function SearchBox(props: {
	keyword: string;
	products: Product[];
	ready: boolean;
	onKeywordChange: (value: string) => void;
	onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
	onPick: (product: Product) => void;
}): React.ReactElement {
	const { keyword, products, ready, onKeywordChange, onSubmit, onPick } = props;
	const [open, setOpen] = useState<boolean>(false);
	const [active, setActive] = useState<number>(-1);
	const wrapRef = useRef<HTMLDivElement>(null);
	const listId = useId();

	const query = normalizeText(keyword);
	const matches = useMemo(
		() => (query ? products.filter((p) => normalizeText(p.name).includes(query)).slice(0, MAX_SUGGESTIONS) : []),
		[products, query]
	);

	const showPanel = open && query !== "";
	const hasList = showPanel && ready && matches.length > 0;

	// Bấm ra ngoài ô tìm kiếm thì đóng bảng gợi ý
	useEffect(() => {
		const onPointerDown = (e: PointerEvent) => {
			if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
				setOpen(false);
				setActive(-1);
			}
		};

		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, []);

	const pick = (product: Product) => {
		setOpen(false);
		setActive(-1);
		onPick(product);
	};

	// Phím mũi tên chọn gợi ý, Enter mở gợi ý đang chọn, Esc đóng bảng
	const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		if ((e.key === "ArrowDown" || e.key === "ArrowUp") && matches.length > 0) {
			e.preventDefault();
			setOpen(true);

			const step = e.key === "ArrowDown" ? 1 : -1;
			setActive((current) =>
				current === -1 ? (step === 1 ? 0 : matches.length - 1) : (current + step + matches.length) % matches.length
			);
		} else if (e.key === "Enter" && hasList && active >= 0) {
			e.preventDefault();
			pick(matches[active]);
		} else if (e.key === "Escape" && showPanel) {
			e.stopPropagation();
			setOpen(false);
			setActive(-1);
		}
	};

	let panel: React.ReactNode = null;

	if (showPanel) {
		if (!ready) {
			panel = h("p", { className: "search-empty", role: "status" }, "Đang tải sản phẩm...");
		} else if (matches.length === 0) {
			panel = h("p", { className: "search-empty", role: "status" }, "Không tìm thấy kết quả");
		} else {
			panel = h(
				React.Fragment,
				null,
				h(
					"ul",
					{ id: listId, className: "search-list", role: "listbox", "aria-label": "Gợi ý sản phẩm" },
					...matches.map((product, index) =>
						h(
							"li",
							{
								key: product.id,
								id: `${listId}-${index}`,
								className: index === active ? "search-item active" : "search-item",
								role: "option",
								"aria-selected": index === active,
								onMouseEnter: () => setActive(index),
								onClick: () => pick(product),
							},
							h("img", { className: "search-thumb", src: product.image, alt: "" }),
							h("span", { className: "search-name" }, product.name)
						)
					)
				),
				h("p", { className: "search-foot" }, "Nhấn Enter để xem tất cả kết quả")
			);
		}
	}

	return h(
		"div",
		{ ref: wrapRef, className: "search-wrap" },
		h(
			"form",
			{
				className: "search-form",
				role: "search",
				onSubmit: (e: React.FormEvent<HTMLFormElement>) => {
					setOpen(false);
					setActive(-1);
					onSubmit(e);
				},
			},
			h("input", {
				type: "search",
				placeholder: "Tìm kiếm sản phẩm...",
				"aria-label": "Tìm kiếm sản phẩm",
				role: "combobox",
				"aria-expanded": hasList,
				"aria-controls": hasList ? listId : undefined,
				"aria-autocomplete": "list",
				"aria-activedescendant": hasList && active >= 0 ? `${listId}-${active}` : undefined,
				autoComplete: "off",
				value: keyword,
				onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
					onKeywordChange(e.target.value);
					setOpen(true);
					setActive(-1);
				},
				onFocus: () => setOpen(true),
				onKeyDown: handleKeyDown,
			}),
			h("button", { type: "submit", "aria-label": "Tìm kiếm" }, h(NavSearchIcon))
		),
		showPanel ? h("div", { className: "search-panel" }, panel) : null
	);
}

function Header(props: {
	user: StoredUser | null;
	cartCount: number;
	keyword: string;
	products: Product[];
	productsReady: boolean;
	onKeywordChange: (value: string) => void;
	onSearch: (e: React.FormEvent<HTMLFormElement>) => void;
	onPickProduct: (product: Product) => void;
	onProtectedClick: (e: React.MouseEvent<HTMLElement>) => void;
	onGoHome: () => void;
	onGoCart: () => void;
	onUserClick: () => void;
	onLogout: () => void;
}): React.ReactElement {
	const {
		user,
		cartCount,
		keyword,
		products,
		productsReady,
		onKeywordChange,
		onSearch,
		onPickProduct,
		onProtectedClick,
		onGoHome,
		onGoCart,
		onUserClick,
		onLogout,
	} = props;

	return h(
		"header",
		{ className: "home-header" },
		h(
			"div",
			{ className: "header-inner" },

			// Tên shop kèm nhân vật ly trà sữa
			h(
				"button",
				{ className: "shop-name", type: "button", "aria-label": "Eyyo Shop, về trang chủ", onClick: onGoHome },
				h("span", { className: "shop-mark" }, h(NavMascot)),
				h("span", null, "Eyyo ", h("span", { className: "shop-name-light" }, "Shop"))
			),

			// Menu: Sản Phẩm, Liên Hệ, Thực Đơn (khách bấm vào sẽ được yêu cầu đăng nhập)
			h(
				"nav",
				{ className: "main-nav", "aria-label": "Điều hướng chính" },
				...NAV_ITEMS.map((item) =>
					h(
						NavLink,
						{
							key: item.to,
							to: item.to,
							onClick: onProtectedClick,
							className: ({ isActive }: { isActive: boolean }) => (isActive ? "nav-link active" : "nav-link"),
						},
						h("span", { className: "roll" }, h("span", null, item.label), h("span", { "aria-hidden": true }, item.label))
					)
				)
			),

			// Thanh tìm kiếm có bảng gợi ý
			h(SearchBox, {
				keyword,
				products,
				ready: productsReady,
				onKeywordChange,
				onSubmit: onSearch,
				onPick: onPickProduct,
			}),

			h(
				"div",
				{ className: "header-actions" },

				// Giỏ hàng
				h(
					"button",
					{ className: "action-btn", type: "button", "aria-label": "Giỏ hàng", title: "Giỏ hàng", onClick: onGoCart },
					h(NavCartIcon),
					cartCount > 0 ? h("span", { className: "cart-badge" }, cartCount) : null
				),

				// Hộp thư thông báo (chỉ khi đã đăng nhập)
				user ? h(NotificationBell, null) : null,

				// Người dùng: đã đăng nhập thì hiện ảnh đại diện + tên, chưa thì là nút Đăng nhập
				user
					? h(
						  "button",
						  { className: "action-btn", type: "button", title: "Trang cá nhân", "aria-label": `Trang cá nhân của ${user.name}`, onClick: onUserClick },
						  h(Avatar, { key: user.image ?? "no-image", name: user.name, image: user.image }),
						  h("span", { className: "user-name" }, user.name)
					  )
					: h(
						  "button",
						  { className: "action-btn", type: "button", "aria-label": "Đăng nhập", title: "Đăng nhập", onClick: onUserClick },
						  h(NavUserIcon),
						  h("span", { className: "user-name" }, "Đăng nhập")
					  ),

				// Thoát (chỉ khi đã đăng nhập)
				user
					? h(
						  "button",
						  { className: "action-btn logout-btn", type: "button", "aria-label": "Đăng xuất", title: "Đăng xuất", onClick: onLogout },
						  h(NavLogoutIcon)
					  )
					: null
			)
		)
	);
}

function Footer(props: { onGoHome: () => void }): React.ReactElement {
	return h(
		"footer",
		{ className: "home-footer" },
		h(
			"div",
			{ className: "footer-inner" },

			h(
				"div",
				null,
				h("h3", null, "Eyyo Shop"),
				h("p", null, "Cà phê và trà thơm ngon, giá tốt, giao hàng nhanh chóng đến tận nơi.")
			),

			h(
				"div",
				null,
				h("h3", null, "Liên kết"),
				h(
					"ul",
					{ className: "footer-links" },
					h("li", null, h("button", { type: "button", onClick: props.onGoHome }, "Trang chủ")),
					h("li", null, h("button", { type: "button" }, "Sản phẩm")),
					h("li", null, h("button", { type: "button" }, "Chính sách đổi trả"))
				)
			),

			h(
				"div",
				null,
				h("h3", null, "Liên hệ"),
				h("p", null, "Địa chỉ: TP. Hồ Chí Minh"),
				h("p", null, "Email: support@eyyoshop.vn"),
				h("p", null, "Hotline: 0123 456 789")
			)
		),

		// Chữ khổng lồ làm điểm nhấn, một phần chìm sau dòng bản quyền
		h("p", { className: "footer-big", "aria-hidden": true }, "Eyyo"),
		h("div", { className: "footer-bottom" }, `© ${new Date().getFullYear()} Eyyo Shop. Bảo lưu mọi quyền.`)
	);
}

// Thông báo nhỏ ở trên cùng màn hình hỏi xác nhận đăng xuất
function LogoutConfirm(props: { onConfirm: () => void; onCancel: () => void }): React.ReactElement {
	const cancelRef = useRef<HTMLButtonElement>(null);

	// Mặc định focus vào "Không" để tránh lỡ tay bấm Enter là đăng xuất
	useEffect(() => {
		cancelRef.current?.focus();
	}, []);

	return h(
		"div",
		{ className: "logout-confirm", role: "alertdialog", "aria-labelledby": "logout-confirm-text" },
		h("p", { id: "logout-confirm-text", className: "logout-confirm-text" }, "Bạn có muốn đăng xuất khỏi trang web không?"),
		h(
			"div",
			{ className: "logout-confirm-actions" },
			h("button", { className: "confirm-yes", type: "button", onClick: props.onConfirm }, "Có"),
			h("button", { className: "confirm-no", type: "button", ref: cancelRef, onClick: props.onCancel }, "Không")
		)
	);
}

const styles = `@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700&family=Playfair+Display:wght@600;700;900&display=swap');

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: #fbf5ec;
}

.home-page {
  --cream: #fbf5ec;
  --cream-2: #f3e8d8;
  --milk: #fffaf2;
  --espresso: #2b1a12;
  --roast: #4a2c1d;
  --caramel: #c9814a;
  --caramel-dark: #a8642f;
  --matcha: #2f6f4f;
  --matcha-dark: #1f4d37;
  --matcha-light: #e4efe0;
  --muted: #7a6a5e;
  --serif: 'Playfair Display', Georgia, 'Times New Roman', serif;
  --sans: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--cream);
  color: var(--espresso);
  font-family: var(--sans);
}

.home-page a:focus-visible,
.home-page button:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

.wrap {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 24px;
}

/* ===== Header ===== */
.home-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgba(251, 245, 236, 0.86);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(43, 26, 18, 0.08);
}

.header-inner {
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: 1240px;
  margin: 0 auto;
  padding: 12px 24px;
}

.shop-name {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  color: var(--espresso);
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 900;
  letter-spacing: -0.01em;
  white-space: nowrap;
  cursor: pointer;
}

.shop-mark svg {
  display: block;
  width: 36px;
  height: 36px;
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.shop-name:hover .shop-mark svg {
  transform: rotate(-12deg) scale(1.1);
}

.shop-name-light {
  color: var(--caramel-dark);
  font-weight: 700;
}

.main-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  border-radius: 999px;
  color: var(--espresso);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-decoration: none;
  text-transform: uppercase;
  white-space: nowrap;
  transition: background 0.3s, color 0.3s;
}

.nav-link.active {
  background: var(--espresso);
  color: var(--cream);
}

.roll {
  position: relative;
  display: inline-block;
  overflow: hidden;
  line-height: 1.3;
}

.roll > span {
  display: block;
  transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

.roll > span + span {
  position: absolute;
  inset: 0;
  transform: translateY(100%);
}

@media (hover: hover) {
  .nav-link:not(.active):hover {
    background: var(--cream-2);
  }

  .nav-link:hover .roll > span:first-child {
    transform: translateY(-100%);
  }

  .nav-link:hover .roll > span + span {
    transform: translateY(0);
  }
}

.search-wrap {
  position: relative;
  flex: 1;
  max-width: 480px;
  margin: 0 auto;
}

.search-form {
  display: flex;
  border: 1.5px solid rgba(43, 26, 18, 0.15);
  border-radius: 999px;
  overflow: hidden;
  background: var(--milk);
  transition: border-color 0.2s, box-shadow 0.2s;
}

.search-form:focus-within {
  border-color: var(--caramel);
  box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.18);
}

.search-form input {
  flex: 1;
  min-width: 0;
  padding: 11px 18px;
  border: none;
  outline: none;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 14.5px;
}

.search-form input::placeholder {
  color: var(--muted);
}

.search-form button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 18px;
  border: none;
  background: var(--espresso);
  color: var(--cream);
  cursor: pointer;
  transition: background 0.2s;
}

.search-form button:hover {
  background: var(--caramel-dark);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.action-btn {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.action-btn:hover {
  background: var(--cream-2);
}

.logout-btn:hover {
  background: #fbe3df;
  color: #b3291b;
}

.user-name {
  max-width: 140px;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cart-badge {
  position: absolute;
  top: 0;
  right: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--caramel-dark);
  color: #fff;
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

/* ===== Bảng gợi ý tìm kiếm ===== */
.search-panel {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  z-index: 20;
  max-height: 380px;
  padding: 8px;
  overflow-y: auto;
  border: 1px solid rgba(43, 26, 18, 0.08);
  border-radius: 18px;
  background: var(--milk);
  box-shadow: 0 20px 40px -12px rgba(43, 26, 18, 0.35);
  animation: panel-in 0.18s ease-out;
}

@keyframes panel-in {
  from {
	opacity: 0;
	transform: translateY(-6px);
  }
  to {
	opacity: 1;
	transform: none;
  }
}

.search-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.search-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border-radius: 12px;
  cursor: pointer;
}

.search-item.active {
  background: var(--cream-2);
}

.search-thumb {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: var(--cream-2);
  object-fit: cover;
}

.search-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 14.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-empty {
  margin: 0;
  padding: 16px 12px;
  color: var(--muted);
  font-size: 14.5px;
  text-align: center;
}

.search-foot {
  margin: 4px 0 0;
  padding: 8px 8px 4px;
  border-top: 1px solid rgba(43, 26, 18, 0.08);
  color: var(--muted);
  font-size: 12.5px;
  text-align: center;
}

/* ===== Ảnh đại diện + thông báo cần đăng nhập ===== */
.user-avatar {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border: 2px solid var(--caramel);
  border-radius: 50%;
  object-fit: cover;
}

.user-avatar-fallback {
  display: grid;
  place-items: center;
  background: var(--caramel);
  color: var(--espresso);
  font-size: 14px;
  font-weight: 700;
}

/* ===== Tiêu đề từng khu vực ===== */
.search-head {
  max-width: 1240px;
  margin: 0 auto;
  padding: 56px 24px 0;
}


	/* ===== Thông báo xác nhận đăng xuất ===== */
	.logout-confirm {
		position: fixed;
		top: 16px;
		left: 50%;
		transform: translateX(-50%);
		z-index: 30;
		display: flex;
		align-items: center;
		gap: 16px;
		width: max-content;
		max-width: calc(100vw - 32px);
		padding: 14px 18px;
		border-radius: 12px;
		background: #2b1a12;
		color: #fff;
		box-shadow: 0 10px 30px rgba(43, 26, 18, 0.4);
		animation: confirm-drop 0.25s ease-out;
	}

	@keyframes confirm-drop {
		from {
			opacity: 0;
			transform: translate(-50%, -16px);
		}
		to {
			opacity: 1;
			transform: translate(-50%, 0);
		}
	}

	.logout-confirm-text {
		margin: 0;
		font-size: 15px;
	}

	.logout-confirm-actions {
		display: flex;
		gap: 8px;
		flex-shrink: 0;
	}

	.confirm-yes,
	.confirm-no {
		padding: 8px 18px;
		border: 1px solid transparent;
		border-radius: 8px;
		font-size: 14px;
		cursor: pointer;
		transition: background 0.2s;
	}

	.confirm-yes {
		background: #e53935;
		color: #fff;
	}

	.confirm-yes:hover {
		background: #c62828;
	}

	.confirm-no {
		background: transparent;
		color: #fff;
		border-color: rgba(255, 255, 255, 0.5);
	}

	.confirm-no:hover {
		background: rgba(255, 255, 255, 0.12);
	}

	.logout-confirm button:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}

	@media (max-width: 520px) {
		.logout-confirm {
			flex-direction: column;
			align-items: stretch;
			text-align: center;
		}

		.logout-confirm-actions {
			justify-content: center;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.logout-confirm,
		.chat-panel {
			animation: none;
		}

		.chat-toggle {
			transition: none;
		}
	}


/* ===== Footer ===== */
.home-footer {
  position: relative;
  overflow: hidden;
  background: var(--espresso);
  color: #d9cbbd;
}

.footer-inner {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr;
  gap: 40px;
  max-width: 1240px;
  margin: 0 auto;
  padding: 72px 24px 32px;
}

.footer-inner h3 {
  margin: 0 0 16px;
  color: #fff;
  font-family: var(--serif);
  font-size: 18px;
}

.footer-inner p {
  margin: 0 0 8px;
  font-size: 14.5px;
  line-height: 1.7;
}

.footer-links {
  margin: 0;
  padding: 0;
  list-style: none;
}

.footer-links li {
  margin-bottom: 8px;
}

.footer-links button {
  padding: 0;
  border: none;
  background: none;
  color: #d9cbbd;
  font: inherit;
  font-size: 14.5px;
  cursor: pointer;
  transition: color 0.2s;
}

.footer-links button:hover {
  color: var(--caramel);
  text-decoration: underline;
}

.home-page .home-footer a:focus-visible,
.home-page .home-footer button:focus-visible {
  outline-color: var(--caramel);
}

.footer-big {
  position: relative;
  z-index: 0;
  margin: 0 0 -0.12em;
  color: transparent;
  font-family: var(--serif);
  font-size: clamp(90px, 24vw, 340px);
  font-weight: 900;
  line-height: 0.82;
  letter-spacing: -0.04em;
  text-align: center;
  text-transform: uppercase;
  white-space: nowrap;
  user-select: none;
  -webkit-text-stroke: 1.5px rgba(201, 129, 74, 0.6);
}

.footer-bottom {
  position: relative;
  z-index: 1;
  padding: 16px 24px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  background: var(--espresso);
  color: #b6a695;
  font-size: 13px;
  text-align: center;
}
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

  .pf-main {
    max-width: 1120px;
    margin: 0 auto;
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

  .pf-file-input {
    display: none;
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
  /* ===== Giao diện mới: banner, tóm tắt, bố cục hai cột ===== */
  .pf-banner {
    position: relative;
    overflow: hidden;
    padding: 46px 52px;
    border-radius: 32px;
    background:
      radial-gradient(520px 320px at 85% 10%, rgba(201, 129, 74, 0.42), transparent 62%),
      linear-gradient(135deg, #2b1a12, #5a3825);
    box-shadow: 0 30px 70px -30px rgba(43, 26, 18, 0.6);
    color: #fbf5ec;
    animation: pf-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .pf-banner-copy {
    position: relative;
    z-index: 1;
  }

  .pf-banner-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: #e0b98f;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .pf-banner-title {
    margin: 12px 0 10px;
    color: #fff;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: clamp(34px, 5.4vw, 60px);
    font-weight: 900;
    line-height: 1.05;
    overflow-wrap: anywhere;
  }

  .pf-spark {
    display: inline-block;
    margin-left: 12px;
    color: #c9814a;
    vertical-align: middle;
    animation: pf-twinkle 3s ease-in-out infinite;
  }

  .pf-banner-sub {
    max-width: 440px;
    margin: 0;
    color: rgba(251, 245, 236, 0.82);
    font-size: 15px;
    line-height: 1.6;
  }

  .pf-banner-art {
    position: absolute;
    top: 50%;
    right: 44px;
    width: min(34%, 320px);
    pointer-events: none;
    transform: translateY(-50%);
  }

  .pf-banner-art svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .pf-orbit {
    position: absolute;
    border: 1px solid rgba(201, 129, 74, 0.5);
    border-radius: 50%;
  }

  .pf-orbit.one {
    inset: -8% -12%;
    transform: rotate(-16deg);
  }

  .pf-orbit.two {
    inset: 6% 0;
    border-color: rgba(124, 193, 143, 0.4);
    transform: rotate(12deg);
  }

  .pf-summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 20px 28px;
    margin-top: 20px;
    padding: 24px 28px;
    border: 1px solid rgba(43, 26, 18, 0.07);
    border-radius: 28px;
    background: #fffaf2;
    box-shadow: 0 14px 34px -20px rgba(43, 26, 18, 0.45);
    animation: pf-rise 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.15s backwards;
  }

  .pf-who {
    display: flex;
    align-items: center;
    gap: 22px;
    min-width: 0;
  }

  .pf-me {
    position: relative;
    flex-shrink: 0;
    width: 92px;
    height: 92px;
  }

  .pf-me .pf-avatar {
    border-color: #fffaf2;
    background: #fffaf2;
  }

  .pf-me .pf-avatar-fallback {
    background: #c9814a;
    font-size: 40px;
  }

  .pf-online {
    position: absolute;
    right: 2px;
    bottom: 2px;
    z-index: 2;
    width: 18px;
    height: 18px;
    border: 3px solid #fffaf2;
    border-radius: 50%;
    background: #3fae7a;
  }

  .pf-who-eyebrow {
    color: #a8642f;
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }

  .pf-who-name {
    margin: 4px 0 6px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 28px;
    font-weight: 900;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }

  .pf-who-mail {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 10px;
    color: #7a6a5e;
    font-size: 14.5px;
    overflow-wrap: anywhere;
  }

  .pf-role {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 12px;
    border-radius: 999px;
    background: #f1dfcb;
    color: #6b3f1d;
    font-size: 12.5px;
    font-weight: 700;
  }

  .pf-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pf-stat {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 20px 12px 14px;
    border: 1px solid rgba(43, 26, 18, 0.1);
    border-radius: 18px;
    background: #fbf3e6;
  }

  .pf-stat-icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 42px;
    height: 42px;
    border-radius: 13px;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-stat small {
    display: block;
    color: #7a6a5e;
    font-size: 12px;
  }

  .pf-stat strong {
    font-size: 15px;
  }

  .pf-layout {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    gap: 20px;
    margin-top: 20px;
  }

  .pf-col {
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }

  .pf-section-title {
    margin: 40px 0 16px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 28px;
    font-weight: 900;
  }

  .pf-security {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    gap: 20px;
  }

  .pf-security .pf-card.password {
    grid-column: auto;
  }

  .pf-card.personal {
    background: linear-gradient(160deg, #fffaf2, #f6e6cf);
  }

  .pf-card.address {
    background: linear-gradient(160deg, #fffaf2, #f9eddc);
  }

  .pf-card.orders {
    background: linear-gradient(160deg, #fffaf2, #e4efe0);
  }

  .pf-card.address .pf-card-badge,
  .pf-card.personal .pf-card-badge {
    background: #2b1a12;
  }

  .pf-card.orders .pf-card-badge {
    background: #2f6f4f;
  }

  .pf-card-head > div {
    min-width: 0;
  }

  .pf-card-head .pf-add-btn {
    margin-left: auto;
  }

  .pf-icon-left {
    position: absolute;
    top: 50%;
    left: 14px;
    color: #7a6a5e;
    pointer-events: none;
    transform: translateY(-50%);
  }

  .pf-input.has-icon {
    padding-left: 44px;
  }

  textarea.pf-input {
    min-height: 84px;
    resize: vertical;
  }

  /* ----- Ô thông tin cá nhân ----- */
  .pf-avatar-row {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 16px;
    border: 1px solid rgba(43, 26, 18, 0.1);
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.55);
  }

  .pf-avatar-sm {
    position: relative;
    flex-shrink: 0;
    width: 68px;
    height: 68px;
  }

  .pf-avatar-sm .pf-ring {
    inset: -4px;
  }

  .pf-avatar-sm .pf-avatar {
    border-width: 3px;
    border-color: #f6e6cf;
    background: #f6e6cf;
  }

  .pf-avatar-sm .pf-avatar-fallback {
    background: #c9814a;
    font-size: 30px;
  }

  .pf-avatar-info {
    min-width: 0;
  }

  .pf-avatar-info strong {
    display: block;
    font-size: 15px;
  }

  .pf-avatar-btns {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }

  .pf-chip-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 14px;
    border: 1.5px solid rgba(43, 26, 18, 0.3);
    border-radius: 999px;
    background: transparent;
    color: #2b1a12;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }

  .pf-chip-btn:hover:not(:disabled) {
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-chip-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .pf-url-row {
    display: flex;
    gap: 10px;
  }

  .pf-url-row .pf-input {
    flex: 1;
    min-width: 0;
  }

  .pf-readonly {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-radius: 16px;
    background: rgba(43, 26, 18, 0.05);
  }

  .pf-readonly-icon {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 11px;
    background: #fffaf2;
    color: #2b1a12;
  }

  .pf-readonly small {
    display: block;
    color: #7a6a5e;
    font-size: 12px;
  }

  .pf-readonly strong {
    font-size: 14.5px;
    overflow-wrap: anywhere;
  }

  .pf-fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .pf-fieldset legend {
    margin-bottom: 8px;
    padding: 0;
    font-size: 13px;
    font-weight: 600;
  }

  .pf-seg {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .pf-seg label {
    position: relative;
  }

  .pf-seg input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  .pf-seg span {
    display: block;
    padding: 10px 24px;
    border: 1.5px solid rgba(43, 26, 18, 0.2);
    border-radius: 999px;
    background: #fff;
    font-size: 14px;
    font-weight: 600;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
  }

  .pf-seg input:checked + span {
    border-color: #2b1a12;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-seg input:focus-visible + span {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  /* ----- Ô địa chỉ và đơn hàng ----- */
  .pf-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 18px;
    border: none;
    border-radius: 999px;
    background: #c9814a;
    color: #2b1a12;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
    cursor: pointer;
    transition: background 0.2s, transform 0.2s;
  }

  .pf-add-btn:hover:not(:disabled) {
    background: #e0a06b;
    transform: translateY(-1px);
  }

  .pf-add-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .pf-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .pf-address {
    padding: 16px;
    border: 1px solid rgba(43, 26, 18, 0.1);
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.7);
  }

  .pf-address-top {
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }

  .pf-address-pin {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-address-main {
    flex: 1;
    min-width: 0;
  }

  .pf-address-name {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
  }

  .pf-address-phone {
    margin: 2px 0 0;
    color: #7a6a5e;
    font-size: 13.5px;
  }

  .pf-address-text {
    margin: 8px 0 0;
    font-size: 14px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .pf-badge-default {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 10px;
    border-radius: 999px;
    background: #e4efe0;
    color: #1f4d37;
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
  }

  .pf-address-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px 14px;
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px solid rgba(43, 26, 18, 0.1);
  }

  .pf-link-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 6px;
    border: none;
    border-radius: 8px;
    background: none;
    color: #a8642f;
    font: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
  }

  .pf-link-btn:hover {
    background: rgba(43, 26, 18, 0.06);
  }

  .pf-link-btn.danger {
    color: #b3261e;
  }

  .pf-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding: 24px 12px;
    color: #7a6a5e;
    text-align: center;
  }

  .pf-empty strong {
    color: #2b1a12;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 18px;
  }

  .pf-empty p {
    max-width: 300px;
    margin: 0;
    font-size: 14px;
    line-height: 1.55;
  }

  .pf-order {
    overflow: hidden;
    border: 1px solid rgba(43, 26, 18, 0.1);
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.75);
  }

  .pf-order-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 14px 16px;
    background: rgba(43, 26, 18, 0.04);
  }

  .pf-order-code {
    margin: 0;
    font-size: 14.5px;
    font-weight: 700;
  }

  .pf-order-date {
    margin: 2px 0 0;
    color: #7a6a5e;
    font-size: 12.5px;
  }

  .pf-status {
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
  }

  .pf-status.pending {
    background: #fdecc8;
    color: #7a4b00;
  }

  .pf-status.shipping {
    background: #d9ecf2;
    color: #14485c;
  }

  .pf-status.completed {
    background: #e4efe0;
    color: #1f4d37;
  }

  .pf-status.cancelled {
    background: #fbe3df;
    color: #8f2418;
  }

  .pf-status.other {
    background: #ece8e3;
    color: #5b5148;
  }

  .pf-order-items {
    margin: 0;
    padding: 10px 16px;
    list-style: none;
  }

  .pf-order-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 0;
  }

  .pf-order-thumb {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: #f3e8d8;
    object-fit: cover;
  }

  .pf-order-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .pf-order-qty {
    color: #7a6a5e;
    font-size: 13px;
  }

  .pf-order-price {
    color: #a8642f;
    font-size: 13.5px;
    font-weight: 700;
    white-space: nowrap;
  }

  .pf-order-more {
    margin: 0;
    padding: 0 16px 8px;
    color: #7a6a5e;
    font-size: 13px;
  }

  .pf-order-foot {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 12px 16px;
    border-top: 1px solid rgba(43, 26, 18, 0.08);
    font-size: 14px;
  }

  .pf-order-total {
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 19px;
    font-weight: 900;
  }

  .pf-more-btn {
    align-self: center;
  }

  /* ----- Hộp thoại (thêm / sửa địa chỉ, xác nhận xóa) ----- */
  .pf-overlay {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 20px;
    background: rgba(43, 26, 18, 0.55);
    backdrop-filter: blur(3px);
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
    animation: pf-fade 0.2s ease-out;
  }

  .pf-dialog {
    width: min(480px, 100%);
    max-height: calc(100vh - 40px);
    padding: 28px;
    overflow-y: auto;
    border-radius: 22px;
    background: #fffaf2;
    color: #2b1a12;
    box-shadow: 0 30px 80px -20px rgba(0, 0, 0, 0.5);
    animation: pf-pop 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .pf-dialog h2 {
    margin: 0 0 6px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 24px;
    font-weight: 900;
    line-height: 1.2;
  }

  .pf-dialog-sub {
    margin: 0 0 18px;
    color: #7a6a5e;
    font-size: 14px;
    line-height: 1.55;
  }

  .pf-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .pf-form-error {
    margin: 0;
    padding: 10px 12px;
    border-radius: 10px;
    background: #fbe3df;
    color: #8f2418;
    font-size: 14px;
  }

  .pf-check {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 14px;
    cursor: pointer;
  }

  .pf-check input {
    width: 18px;
    height: 18px;
    accent-color: #2b1a12;
  }

  .pf-dialog-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
  }

  .pf-cancel,
  .pf-confirm {
    padding: 10px 22px;
    border-radius: 999px;
    font: inherit;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .pf-cancel {
    border: 1.5px solid rgba(43, 26, 18, 0.3);
    background: transparent;
    color: #2b1a12;
  }

  .pf-cancel:hover {
    background: #f3e8d8;
  }

  .pf-confirm {
    border: none;
    background: #2b1a12;
    color: #fbf5ec;
  }

  .pf-confirm:hover:not(:disabled) {
    background: #a8642f;
  }

  .pf-confirm.danger {
    background: #d32f2f;
  }

  .pf-confirm.danger:hover:not(:disabled) {
    background: #b71c1c;
  }

  .pf-confirm:disabled {
    background: #8d8177;
    cursor: not-allowed;
  }

  .pf-overlay button:focus-visible,
  .pf-overlay input:focus-visible,
  .pf-overlay textarea:focus-visible {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  @keyframes pf-twinkle {
    0%,
    100% {
      opacity: 1;
      transform: scale(1) rotate(0deg);
    }
    50% {
      opacity: 0.6;
      transform: scale(0.82) rotate(18deg);
    }
  }

  @keyframes pf-fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  @keyframes pf-pop {
    from {
      opacity: 0;
      transform: translateY(16px) scale(0.97);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  /* ----- Màn hình hẹp ----- */
  @media (max-width: 960px) {
    .pf-layout,
    .pf-security {
      grid-template-columns: minmax(0, 1fr);
    }

    .pf-banner {
      padding: 32px 24px;
    }

    .pf-banner-art {
      opacity: 0.28;
    }
  }

  @media (max-width: 600px) {
    .pf-page {
      padding: 0 14px 56px;
    }

    .pf-card {
      padding: 22px;
    }

    .pf-banner-art {
      display: none;
    }

    .pf-summary {
      padding: 20px;
    }

    .pf-who {
      align-items: flex-start;
      flex-direction: column;
    }

    .pf-fields.two {
      grid-template-columns: minmax(0, 1fr);
    }

    .pf-avatar-row {
      align-items: flex-start;
      flex-direction: column;
    }

    .pf-url-row {
      flex-direction: column;
    }

    .pf-card-head {
      flex-wrap: wrap;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pf-banner,
    .pf-summary,
    .pf-card,
    .pf-ring,
    .pf-spark,
    .pf-steam,
    .pf-float,
    .pf-cup,
    .pf-overlay,
    .pf-dialog {
      animation: none;
    }

    .pf-steam {
      opacity: 0.6;
    }

    .pf-card,
    .pf-brand svg,
    .pf-meter span,
    .pf-add-btn {
      transition: none;
    }

    .pf-card:hover,
    .pf-card:focus-within {
      transform: none;
    }
  }

/* ===== Ghép header / footer vào trang Profile ===== */
.pf-page {
  flex: 1;
  min-height: 0;
  padding-top: 24px;
}

@media (max-width: 900px) {
  .header-inner {
    flex-wrap: wrap;
    gap: 12px;
    padding: 12px 16px;
  }

  .shop-name {
    order: 1;
    flex: 1;
    text-align: left;
  }

  .header-actions {
    order: 2;
  }

  .main-nav {
    order: 3;
    flex-basis: 100%;
    justify-content: center;
    overflow-x: auto;
  }

  .search-wrap {
    order: 4;
    flex-basis: 100%;
    max-width: 100%;
  }

  .user-name {
    display: none;
  }

  .footer-inner {
    grid-template-columns: minmax(0, 1fr);
    padding: 56px 20px 24px;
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
  type: "text" | "email" | "tel";
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
  hint?: string;
  icon?: React.ReactElement;
}): React.ReactElement {
  const { id, label, type, value, onChange, placeholder, autoComplete, hint, icon } = props;

  return h(
    "div",
    { className: "pf-field" },
    h("label", { htmlFor: id }, label),
    h(
      "div",
      { className: "pf-input-wrap" },
      icon ? h("span", { className: "pf-icon-left", "aria-hidden": true }, icon) : null,
      h("input", {
        id,
        className: icon ? "pf-input has-icon" : "pf-input",
        type,
        value,
        placeholder,
        autoComplete,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
      })
    ),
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

// Khung của mỗi ô: có tiêu đề, biểu tượng chìm trang trí. Có onSubmit thì là một form riêng với nút lưu riêng
function Card(props: {
  tone: "personal" | "address" | "orders" | "email" | "password";
  index: number;
  id: string;
  title: string;
  desc: string;
  badge: React.ReactElement;
  mark: React.ReactElement;
  action?: React.ReactNode;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  children?: React.ReactNode;
}): React.ReactElement {
  const { tone, index, id, title, desc, badge, mark, action, onSubmit, children } = props;

  const attributes: Record<string, unknown> = {
    className: `pf-card ${tone}`,
    style: { "--i": index } as React.CSSProperties,
    "aria-labelledby": id,
  };

  if (onSubmit) {
    attributes.noValidate = true;
    attributes.onSubmit = onSubmit;
  }

  return h(
    onSubmit ? "form" : "section",
    attributes,
    h("span", { className: "pf-card-mark", "aria-hidden": true }, mark),
    h(
      "div",
      { className: "pf-card-head" },
      h("span", { className: "pf-card-badge" }, badge),
      h("div", null, h("h2", { id, className: "pf-card-title" }, title), h("p", { className: "pf-card-desc" }, desc)),
      action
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

/* ========== Các ô thông tin ========== */

type CardProps = { user: ProfileData; index: number; onUpdated: (user: ProfileData) => void };

// Ô Thông tin cá nhân: ảnh đại diện, họ tên, số điện thoại, giới tính (cùng một form, một nút lưu)
function PersonalCard(props: CardProps): React.ReactElement {
  const { user, index, onUpdated } = props;
  const [name, setName] = useState<string>(user.name);
  const [phone, setPhone] = useState<string>(user.phone ?? "");
  const [gender, setGender] = useState<string>(user.gender ?? "");
  const [draft, setDraft] = useState<string>(user.image ?? "");
  const [url, setUrl] = useState<string>("");
  const [showUrl, setShowUrl] = useState<boolean>(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const saver = useSaver();

  useEffect(() => setName(user.name), [user.name]);
  useEffect(() => setPhone(user.phone ?? ""), [user.phone]);
  useEffect(() => setGender(user.gender ?? ""), [user.gender]);
  useEffect(() => setDraft(user.image ?? ""), [user.image]);

  const dirty =
    name.trim() !== user.name ||
    phone.trim() !== (user.phone ?? "") ||
    gender !== (user.gender ?? "") ||
    draft !== (user.image ?? "");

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
    setShowUrl(false);
    saver.setMessage(null);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      saver.setMessage({ type: "error", text: "Vui lòng nhập họ tên!" });
      return;
    }

    if (trimmedName.length > 60) {
      saver.setMessage({ type: "error", text: "Họ tên tối đa 60 ký tự!" });
      return;
    }

    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      saver.setMessage({ type: "error", text: "Số điện thoại không hợp lệ!" });
      return;
    }

    // Chỉ gửi những trường đã thay đổi
    const body: Record<string, unknown> = {};
    if (trimmedName !== user.name) body.name = trimmedName;
    if (trimmedPhone !== (user.phone ?? "")) body.phone = trimmedPhone;
    if (gender !== (user.gender ?? "")) body.gender = gender;
    if (draft !== (user.image ?? "")) body.image = draft;

    saver.run(async () => {
      const result = await api<{ user: ProfileData }>("/api/profile", { method: "PUT", body });
      onUpdated(result.user);
      return "Đã lưu thông tin cá nhân.";
    });
  };

  return h(
    Card,
    {
      tone: "personal",
      index,
      id: "pf-personal-title",
      title: "Thông tin cá nhân",
      desc: "Cập nhật thông tin liên hệ của bạn.",
      badge: UserIcon(),
      mark: UserIcon(150),
      onSubmit: handleSubmit,
    },

    // Ảnh đại diện
    h(
      "div",
      { className: "pf-avatar-row" },
      h("div", { className: "pf-avatar-sm" }, h("span", { className: "pf-ring" }), h(PfAvatar, { name: user.name, image: draft })),
      h(
        "div",
        { className: "pf-avatar-info" },
        h("strong", null, "Ảnh đại diện"),
        h("small", { className: "pf-hint" }, "JPG, PNG, WEBP hoặc GIF · tối đa 5 MB"),
        h(
          "div",
          { className: "pf-avatar-btns" },
          h("button", { className: "pf-chip-btn", type: "button", onClick: () => fileRef.current?.click() }, EditIcon(14), "Thay đổi ảnh"),
          h("button", { className: "pf-chip-btn", type: "button", disabled: draft === "", onClick: () => setDraft("") }, "Xóa ảnh"),
          h("button", { className: "pf-chip-btn", type: "button", "aria-expanded": showUrl, onClick: () => setShowUrl((open) => !open) }, "Dùng liên kết")
        )
      )
    ),
    h("input", {
      ref: fileRef,
      className: "pf-file-input",
      type: "file",
      accept: "image/jpeg,image/png,image/webp,image/gif",
      tabIndex: -1,
      "aria-hidden": true,
      onChange: handleFile,
    }),
    showUrl
      ? h(
          "div",
          { className: "pf-field" },
          h("label", { htmlFor: "pf-image-url" }, "Liên kết ảnh"),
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
            h("button", { className: "pf-chip-btn", type: "button", disabled: url.trim() === "", onClick: handleUseUrl }, "Dùng")
          )
        )
      : null,

    // Email đăng nhập (chỉ xem, đổi email ở mục Bảo mật bên dưới)
    h(
      "div",
      { className: "pf-readonly" },
      h("span", { className: "pf-readonly-icon", "aria-hidden": true }, MailIcon(18)),
      h("div", null, h("small", null, "Email đăng nhập (đổi ở mục Bảo mật)"), h("strong", null, user.email))
    ),

    // Họ tên + số điện thoại
    h(
      "div",
      { className: "pf-fields two" },
      h(TextField, { id: "pf-name", label: "Họ và tên", type: "text", value: name, onChange: setName, placeholder: "Nguyễn Văn A", autoComplete: "name", icon: UserIcon(18) }),
      h(TextField, { id: "pf-phone", label: "Số điện thoại", type: "tel", value: phone, onChange: setPhone, placeholder: "0901 234 567", autoComplete: "tel", icon: PhoneIcon(18) })
    ),

    // Giới tính
    h(
      "fieldset",
      { className: "pf-fieldset" },
      h("legend", null, "Giới tính"),
      h(
        "div",
        { className: "pf-seg" },
        ...GENDER_OPTIONS.map((option) =>
          h(
            "label",
            { key: option.value },
            h("input", {
              type: "radio",
              name: "pf-gender",
              value: option.value,
              checked: gender === option.value,
              onChange: () => setGender(option.value),
            }),
            h("span", null, option.label)
          )
        )
      )
    ),

    h(CardFoot, { message: saver.message, saving: saver.saving, dirty })
  );
}

/* ========== Địa chỉ nhận hàng ========== */

// Form thêm / sửa địa chỉ
function AddressModal(props: {
  editing: Address | null;
  isFirst: boolean;
  onClose: () => void;
  onSaved: (addresses: Address[], message: string) => void;
}): React.ReactElement {
  const { editing, isFirst, onClose, onSaved } = props;

  const [fullName, setFullName] = useState<string>(editing?.fullName ?? "");
  const [phone, setPhone] = useState<string>(editing?.phone ?? "");
  const [address, setAddress] = useState<string>(editing?.address ?? "");
  const [isDefault, setIsDefault] = useState<boolean>(editing?.isDefault ?? isFirst);
  const [error, setError] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  // Địa chỉ đầu tiên hoặc địa chỉ đang là mặc định thì không bỏ chọn được
  const defaultLocked = isFirst || editing?.isDefault === true;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const body = { fullName: fullName.trim(), phone: phone.trim(), address: address.trim(), isDefault };

    if (!body.fullName) {
      setError("Vui lòng nhập họ tên người nhận!");
      return;
    }

    if (!PHONE_REGEX.test(body.phone)) {
      setError("Số điện thoại không hợp lệ!");
      return;
    }

    if (!body.address) {
      setError("Vui lòng nhập địa chỉ nhận hàng!");
      return;
    }

    setSaving(true);

    try {
      const result = editing
        ? await api<{ addresses: Address[] }>(`/api/profile/addresses/${editing.id}`, { method: "PUT", body })
        : await api<{ addresses: Address[] }>("/api/profile/addresses", { method: "POST", body });

      onSaved(result.addresses, editing ? "Đã cập nhật địa chỉ." : "Đã thêm địa chỉ mới.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSaving(false);
    }
  };

  return h(
    Modal,
    { labelId: "pf-address-title", onClose },
    h("h2", { id: "pf-address-title" }, editing ? "Sửa địa chỉ" : "Thêm địa chỉ"),
    h("p", { className: "pf-dialog-sub" }, "Thông tin người nhận sẽ được dùng khi bạn đặt hàng."),
    h(
      "form",
      { className: "pf-form", onSubmit: handleSubmit },
      h(TextField, { id: "pf-ad-name", label: "Họ tên người nhận", type: "text", value: fullName, onChange: setFullName, placeholder: "Nguyễn Văn A", autoComplete: "name", icon: UserIcon(18) }),
      h(TextField, { id: "pf-ad-phone", label: "Số điện thoại", type: "tel", value: phone, onChange: setPhone, placeholder: "0901 234 567", autoComplete: "tel", icon: PhoneIcon(18) }),
      h(
        "div",
        { className: "pf-field" },
        h("label", { htmlFor: "pf-ad-text" }, "Địa chỉ nhận hàng"),
        h("textarea", {
          id: "pf-ad-text",
          className: "pf-input",
          rows: 3,
          maxLength: 200,
          value: address,
          placeholder: "Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố",
          onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setAddress(e.target.value),
        })
      ),
      h(
        "label",
        { className: "pf-check" },
        h("input", {
          type: "checkbox",
          checked: isDefault,
          disabled: defaultLocked,
          onChange: (e: React.ChangeEvent<HTMLInputElement>) => setIsDefault(e.target.checked),
        }),
        "Đặt làm địa chỉ mặc định"
      ),
      error ? h("p", { className: "pf-form-error", role: "alert" }, error) : null,
      h(
        "div",
        { className: "pf-dialog-actions" },
        h("button", { className: "pf-cancel", type: "button", onClick: onClose }, "Hủy"),
        h("button", { className: "pf-confirm", type: "submit", disabled: saving }, saving ? "Đang lưu..." : editing ? "Lưu thay đổi" : "Thêm địa chỉ")
      )
    )
  );
}

// Hộp thoại xác nhận (dùng khi xóa địa chỉ)
function ConfirmModal(props: {
  title: string;
  text: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}): React.ReactElement {
  const { title, text, confirmLabel, onClose, onConfirm } = props;
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const handleConfirm = async () => {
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
    { labelId: "pf-confirm-title", onClose },
    h("h2", { id: "pf-confirm-title" }, title),
    h("p", { className: "pf-dialog-sub" }, text),
    error ? h("p", { className: "pf-form-error", role: "alert" }, error) : null,
    h(
      "div",
      { className: "pf-dialog-actions" },
      h("button", { className: "pf-cancel", type: "button", "data-autofocus": "", onClick: onClose }, "Không"),
      h("button", { className: "pf-confirm danger", type: "button", disabled: saving, onClick: handleConfirm }, saving ? "Đang xóa..." : confirmLabel)
    )
  );
}

// Ô Địa chỉ nhận hàng: danh sách, thêm, sửa, xóa, đặt mặc định
function AddressCard(props: {
  user: ProfileData;
  loaded: boolean;
  index: number;
  onChanged: (addresses: Address[]) => void;
}): React.ReactElement {
  const { user, loaded, index, onChanged } = props;

  // Địa chỉ mặc định luôn nằm trên cùng
  const addresses = [...(user.addresses ?? [])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

  const [form, setForm] = useState<{ mode: "add" } | { mode: "edit"; address: Address } | null>(null);
  const [removing, setRemoving] = useState<Address | null>(null);
  const [message, setMessage] = useState<Message>(null);

  // Thông báo tự tắt sau 4 giây
  useEffect(() => {
    if (!message) {
      return;
    }

    const timer = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const handleSaved = (list: Address[], text: string) => {
    onChanged(list);
    setForm(null);
    setMessage({ type: "success", text });
  };

  const handleDefault = async (address: Address) => {
    try {
      const result = await api<{ addresses: Address[] }>(`/api/profile/addresses/${address.id}/default`, { method: "POST" });
      onChanged(result.addresses);
      setMessage({ type: "success", text: "Đã đặt làm địa chỉ mặc định." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!" });
    }
  };

  const handleRemove = async () => {
    if (!removing) {
      return;
    }

    const result = await api<{ addresses: Address[] }>(`/api/profile/addresses/${removing.id}`, { method: "DELETE" });
    onChanged(result.addresses);
    setRemoving(null);
    setMessage({ type: "success", text: "Đã xóa địa chỉ." });
  };

  let body: React.ReactNode;

  if (!loaded && addresses.length === 0) {
    body = h("p", { className: "pf-hint" }, "Đang tải địa chỉ...");
  } else if (addresses.length === 0) {
    body = h(
      "div",
      { className: "pf-empty" },
      PinIcon(40),
      h("strong", null, "Chưa có địa chỉ nào"),
      h("p", null, "Thêm địa chỉ nhận hàng để đặt hàng nhanh hơn.")
    );
  } else {
    body = h(
      "ul",
      { className: "pf-list" },
      ...addresses.map((address) =>
        h(
          "li",
          { key: address.id, className: "pf-address" },
          h(
            "div",
            { className: "pf-address-top" },
            h("span", { className: "pf-address-pin", "aria-hidden": true }, PinIcon(18)),
            h(
              "div",
              { className: "pf-address-main" },
              h("p", { className: "pf-address-name" }, address.fullName),
              h("p", { className: "pf-address-phone" }, address.phone),
              h("p", { className: "pf-address-text" }, address.address)
            ),
            address.isDefault ? h("span", { className: "pf-badge-default" }, CheckIcon(12), "Mặc định") : null
          ),
          h(
            "div",
            { className: "pf-address-actions" },
            address.isDefault
              ? null
              : h("button", { className: "pf-link-btn", type: "button", onClick: () => handleDefault(address) }, CheckIcon(14), "Đặt mặc định"),
            h("button", { className: "pf-link-btn", type: "button", "aria-label": `Sửa địa chỉ của ${address.fullName}`, onClick: () => setForm({ mode: "edit", address }) }, EditIcon(14), "Sửa"),
            h("button", { className: "pf-link-btn danger", type: "button", "aria-label": `Xóa địa chỉ của ${address.fullName}`, onClick: () => setRemoving(address) }, TrashIcon(14), "Xóa")
          )
        )
      )
    );
  }

  return h(
    React.Fragment,
    null,
    h(
      Card,
      {
        tone: "address",
        index,
        id: "pf-address-card-title",
        title: "Địa chỉ nhận hàng",
        desc: "Lưu sẵn để đặt hàng nhanh hơn.",
        badge: PinIcon(),
        mark: PinIcon(150),
        action: h(
          "button",
          {
            className: "pf-add-btn",
            type: "button",
            disabled: addresses.length >= MAX_ADDRESSES,
            title: addresses.length >= MAX_ADDRESSES ? `Tối đa ${MAX_ADDRESSES} địa chỉ` : undefined,
            onClick: () => setForm({ mode: "add" }),
          },
          PlusIcon(16),
          "Thêm địa chỉ"
        ),
      },
      body,
      message ? h("p", { className: `pf-msg ${message.type}`, role: message.type === "error" ? "alert" : "status" }, message.text) : null
    ),
    form
      ? h(AddressModal, {
          key: form.mode === "edit" ? `edit-${form.address.id}` : "add",
          editing: form.mode === "edit" ? form.address : null,
          isFirst: addresses.length === 0,
          onClose: () => setForm(null),
          onSaved: handleSaved,
        })
      : null,
    removing
      ? h(ConfirmModal, {
          title: "Xóa địa chỉ?",
          text: `Bạn có chắc muốn xóa địa chỉ của “${removing.fullName}” không?`,
          confirmLabel: "Xóa",
          onClose: () => setRemoving(null),
          onConfirm: handleRemove,
        })
      : null
  );
}

/* ========== Đơn hàng đã đặt ========== */

function formatOrderDate(value: number | string | undefined): string {
  if (value === undefined) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${date.toLocaleDateString("vi-VN")} · ${date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
}

// Ô Đơn hàng: các đơn người dùng đã đặt, mới nhất ở trên
function OrdersCard(props: { orders: Order[]; state: "loading" | "ready" | "error"; index: number }): React.ReactElement {
  const { orders, state, index } = props;
  const navigate = useNavigate();
  const [showAll, setShowAll] = useState<boolean>(false);

  const visible = showAll ? orders : orders.slice(0, 3);

  let body: React.ReactNode;

  if (state === "loading") {
    body = h("p", { className: "pf-hint" }, "Đang tải đơn hàng...");
  } else if (state === "error") {
    body = h("p", { className: "pf-msg error", role: "alert" }, "Không tải được danh sách đơn hàng. Vui lòng thử lại sau.");
  } else if (orders.length === 0) {
    body = h(
      "div",
      { className: "pf-empty" },
      PackageIcon(40),
      h("strong", null, "Chưa có đơn hàng nào"),
      h("p", null, "Các đơn bạn đặt sẽ hiện ở đây để theo dõi."),
      h("button", { className: "pf-chip-btn", type: "button", onClick: () => navigate("/home") }, "Khám phá thực đơn")
    );
  } else {
    body = h(
      React.Fragment,
      null,
      h(
        "ul",
        { className: "pf-list" },
        ...visible.map((order) => {
          const items = order.items ?? [];
          const shown = items.slice(0, 3);
          const more = items.length - shown.length;
          const total = order.total ?? items.reduce((sum, item) => sum + item.price * item.quantity, 0);
          const status = order.status && ORDER_STATUS[order.status] ? order.status : "other";

          return h(
            "li",
            { key: order.id, className: "pf-order" },
            h(
              "div",
              { className: "pf-order-head" },
              h("div", null, h("p", { className: "pf-order-code" }, `Đơn hàng #${order.id}`), h("p", { className: "pf-order-date" }, formatOrderDate(order.createdAt))),
              h("span", { className: `pf-status ${status}` }, ORDER_STATUS[status] ?? order.status ?? "Không rõ")
            ),
            h(
              "ul",
              { className: "pf-order-items" },
              ...shown.map((item, i) =>
                h(
                  "li",
                  { key: `${order.id}-${i}`, className: "pf-order-item" },
                  item.image ? h("img", { className: "pf-order-thumb", src: item.image, alt: "", loading: "lazy" }) : h("span", { className: "pf-order-thumb" }),
                  h("span", { className: "pf-order-name" }, item.size ? `${item.name} (${item.size}, ${item.ice})` : item.name),
                  h("span", { className: "pf-order-qty" }, `x${item.quantity}`),
                  h("span", { className: "pf-order-price" }, vndFormatter.format(item.price * item.quantity))
                )
              )
            ),
            more > 0 ? h("p", { className: "pf-order-more" }, `và ${more} sản phẩm khác`) : null,
            h("div", { className: "pf-order-foot" }, h("span", null, "Tổng cộng"), h("span", { className: "pf-order-total" }, vndFormatter.format(total)))
          );
        })
      ),
      orders.length > 3
        ? h("button", { className: "pf-chip-btn pf-more-btn", type: "button", onClick: () => setShowAll((open) => !open) }, showAll ? "Thu gọn" : `Xem tất cả (${orders.length})`)
        : null
    );
  }

  return h(
    Card,
    {
      tone: "orders",
      index,
      id: "pf-orders-title",
      title: "Đơn hàng của bạn",
      desc: "Theo dõi các đơn bạn đã đặt.",
      badge: ReceiptIcon(),
      mark: ReceiptIcon(150),
    },
    body
  );
}

/* ========== Bảo mật: email và mật khẩu ========== */

// Ô Email (đổi email phải nhập mật khẩu hiện tại để xác nhận)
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
      const result = await api<{ user: ProfileData }>("/api/profile", {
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

// Ô Mật khẩu (cần mật khẩu hiện tại, có thanh đo độ mạnh)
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
      const result = await api<{ user: ProfileData }>("/api/profile", {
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
      { className: "pf-fields" },
      h(PasswordInput, { id: "pf-pw-current", label: "Mật khẩu hiện tại", value: current, onChange: setCurrent, autoComplete: "current-password" }),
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
  const [user, setUser] = useState<ProfileData | null>(() => getStoredUser());
  const [loaded, setLoaded] = useState<boolean>(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersState, setOrdersState] = useState<"loading" | "ready" | "error">("loading");

  // Chưa đăng nhập thì về trang login
  useEffect(() => {
    if (!getStoredUser()) {
      navigate("/login", { replace: true });
    }
  }, [navigate]);

  // Lấy hồ sơ mới nhất từ server (số điện thoại, giới tính, địa chỉ...)
  useEffect(() => {
    if (!getStoredUser()) {
      return;
    }

    const controller = new AbortController();

    api<ProfileData>("/api/profile", { signal: controller.signal })
      .then((fresh) => {
        setUser(fresh);
        saveStoredUser(fresh);
        setLoaded(true);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        // Tài khoản không còn tồn tại: đăng xuất
        if (error instanceof Error && error.message === "Vui lòng đăng nhập lại!") {
          sessionStorage.removeItem("user");
          navigate("/login", { replace: true });
          return;
        }

        setLoaded(true);
      });

    return () => controller.abort();
  }, [navigate]);

  // Lấy các đơn hàng đã đặt
  useEffect(() => {
    if (!getStoredUser()) {
      return;
    }

    const controller = new AbortController();

    api<Order[]>("/api/orders", { signal: controller.signal })
      .then((list) => {
        setOrders(list);
        setOrdersState("ready");
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setOrdersState("error");
      });

    return () => controller.abort();
  }, []);

  const handleUpdated = (updated: ProfileData) => {
    setUser((current) => (current ? { ...current, ...updated } : updated));
    saveStoredUser(updated);
  };

  const handleAddresses = (addresses: Address[]) => {
    setUser((current) => (current ? { ...current, addresses } : current));
  };

  // Dữ liệu cho header: tìm kiếm, giỏ hàng, hộp xác nhận đăng xuất
  const [keyword, setKeyword] = useState<string>("");
  const [products, setProducts] = useState<Product[]>([]);
  const [productsReady, setProductsReady] = useState<boolean>(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
  const cartCount = getCartCount();

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_URL}/api/products`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then((list: Product[]) => {
        setProducts(list);
        setProductsReady(true);
      })
      .catch((error) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setProductsReady(true);
        }
      });

    return () => controller.abort();
  }, []);

  // Nhấn Esc để đóng hộp xác nhận đăng xuất
  useEffect(() => {
    if (!showLogoutConfirm) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowLogoutConfirm(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLogoutConfirm]);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/product?search=${encodeURIComponent(q)}` : "/product");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  if (!user) {
    return null;
  }

  const addressCount = (user.addresses ?? []).length;

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "div",
      { className: "home-page" },
      h(Header, {
        user,
        cartCount,
        keyword,
        products,
        productsReady,
        onKeywordChange: setKeyword,
        onSearch: handleSearch,
        onPickProduct: (picked: Product) => navigate(`/product/${picked.id}`),
        onProtectedClick: () => undefined,
        onGoHome: () => navigate("/home"),
        onGoCart: () => navigate("/cart"),
        onUserClick: () => window.scrollTo({ top: 0 }),
        onLogout: () => setShowLogoutConfirm(true),
      }),

      h(
        "div",
        { className: "pf-page" },

      h(
        "main",
        { className: "pf-main" },

        // Banner chào mừng
        h(
          "section",
          { className: "pf-banner", "aria-label": "Chào mừng" },
          h(
            "div",
            { className: "pf-banner-art", "aria-hidden": true },
            h("span", { className: "pf-orbit one" }),
            h("span", { className: "pf-orbit two" }),
            h("div", { dangerouslySetInnerHTML: { __html: ART_SVG } })
          ),
          h(
            "div",
            { className: "pf-banner-copy" },
            h("span", { className: "pf-banner-eyebrow" }, SparkleIcon(14), "Không gian của bạn"),
            h("h1", { className: "pf-banner-title" }, `Xin chào, ${user.name}`, h("span", { className: "pf-spark", "aria-hidden": true }, SparkleIcon(40))),
            h("p", { className: "pf-banner-sub" }, "Quản lý hồ sơ, địa chỉ nhận hàng, đơn hàng và bảo mật tài khoản tại đây.")
          )
        ),

        // Thanh tóm tắt tài khoản
        h(
          "section",
          { className: "pf-summary", "aria-label": "Tóm tắt tài khoản" },
          h(
            "div",
            { className: "pf-who" },
            h("div", { className: "pf-me" }, h("span", { className: "pf-ring" }), h(PfAvatar, { name: user.name, image: user.image }), h("span", { className: "pf-online", "aria-hidden": true })),
            h(
              "div",
              null,
              h("span", { className: "pf-who-eyebrow" }, "Thành viên Eyyo"),
              h("p", { className: "pf-who-name" }, user.name),
              h("p", { className: "pf-who-mail" }, MailIcon(16), user.email),
              h("span", { className: "pf-role" }, SparkleIcon(12), ACCOUNT_LABELS[user.role] ?? user.role)
            )
          ),
          h(
            "ul",
            { className: "pf-stats" },
            h("li", { className: "pf-stat" }, h("span", { className: "pf-stat-icon", "aria-hidden": true }, PinIcon(20)), h("div", null, h("small", null, "Số địa chỉ"), h("strong", null, `${addressCount} địa chỉ`))),
            h("li", { className: "pf-stat" }, h("span", { className: "pf-stat-icon", "aria-hidden": true }, ReceiptIcon(20)), h("div", null, h("small", null, "Đơn hàng"), h("strong", null, ordersState === "ready" ? `${orders.length} đơn` : "—")))
          )
        ),

        // Hai cột: thông tin cá nhân | địa chỉ + đơn hàng
        h(
          "div",
          { className: "pf-layout" },
          h("div", { className: "pf-col" }, h(PersonalCard, { user, index: 0, onUpdated: handleUpdated })),
          h(
            "div",
            { className: "pf-col" },
            h(AddressCard, { user, loaded, index: 1, onChanged: handleAddresses }),
            h(OrdersCard, { orders, state: ordersState, index: 2 })
          )
        ),

        // Bảo mật: email và mật khẩu, mỗi thứ một ô riêng
        h("h2", { className: "pf-section-title" }, "Bảo mật tài khoản"),
        h(
          "div",
          { className: "pf-security" },
          h(EmailCard, { user, index: 3, onUpdated: handleUpdated }),
          h(PasswordCard, { user, index: 4, onUpdated: handleUpdated })
        )
      )
      ),

      h(Footer, { onGoHome: () => navigate("/home") }),

      showLogoutConfirm ? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) }) : null
    )
  );
}