import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { NotificationBell } from "./notificationBell";

const h = React.createElement;

const API_URL = "http://localhost:3000";

// Các mục điều hướng nằm bên trái thanh tìm kiếm
const NAV_ITEMS = [
	{ to: "/product", label: "Sản Phẩm" },
	{ to: "/contact", label: "Liên Hệ" },
	{ to: "/menu", label: "Thực Đơn" },
];

interface StoredUser {
	id: number;
	name: string;
	email: string;
	role: string;
	image?: string; // ảnh đại diện (trường image trong data.json)
}

// Lấy thông tin người dùng đã lưu khi đăng nhập (login.ts)
function getStoredUser(): StoredUser | null {
	try {
		const raw = sessionStorage.getItem("user");
		return raw ? (JSON.parse(raw) as StoredUser) : null;
	} catch {
		return null;
	}
}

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

function writeList<T>(key: string, list: T[]): void {
	try {
		localStorage.setItem(key, JSON.stringify(list));
	} catch {
		// localStorage đầy hoặc bị chặn: bỏ qua
	}
}

// Đếm số loại sản phẩm trong giỏ hàng
function getCartCount(): number {
	return readList<CartItem>("cart").length;
}

// Thêm 1 sản phẩm vào giỏ, trả về số loại sản phẩm trong giỏ
function addToCartStorage(product: Product): number {
	const cart = readList<CartItem>("cart");
	const existing = cart.find((item) => item.id === product.id && !item.size && !item.ice);

	if (existing) {
		existing.quantity += 1;
	} else {
		cart.push({
			id: product.id,
			name: product.name,
			image: product.image,
			price: product.price,
			quantity: 1,
		});
	}

	writeList("cart", cart);
	return cart.length;
}

const vndFormatter = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

function formatVND(price: number): string {
	return vndFormatter.format(price);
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
function icon(...children: React.ReactNode[]): React.ReactElement {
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

const SearchIcon = () =>
	icon(
		h("circle", { key: 1, cx: 11, cy: 11, r: 7 }),
		h("path", { key: 2, d: "M21 21l-4.3-4.3" })
	);

const CartIcon = () =>
	icon(
		h("circle", { key: 1, cx: 9, cy: 21, r: 1 }),
		h("circle", { key: 2, cx: 20, cy: 21, r: 1 }),
		h("path", {
			key: 3,
			d: "M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6",
		})
	);

const UserIcon = () =>
	icon(
		h("path", { key: 1, d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" }),
		h("circle", { key: 2, cx: 12, cy: 7, r: 4 })
	);

const HeartIcon = () =>
	icon(
		h("path", {
			key: 1,
			d: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z",
		})
	);

const LogoutIcon = () =>
	icon(
		h("path", { key: 1, d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }),
		h("polyline", { key: 2, points: "16 17 21 12 16 7" }),
		h("line", { key: 3, x1: 21, y1: 12, x2: 9, y2: 12 })
	);

// Nhân vật ly trà sữa trân châu (dùng cho nút chat)
const DrinkMascot = () =>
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
			h("button", { type: "submit", "aria-label": "Tìm kiếm" }, h(SearchIcon))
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
				h("span", { className: "shop-mark" }, h(DrinkMascot)),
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
					h(CartIcon),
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
						  h(UserIcon),
						  h("span", { className: "user-name" }, "Đăng nhập")
					  ),

				// Thoát (chỉ khi đã đăng nhập)
				user
					? h(
						  "button",
						  { className: "action-btn logout-btn", type: "button", "aria-label": "Đăng xuất", title: "Đăng xuất", onClick: onLogout },
						  h(LogoutIcon)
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

.home-main {
  flex: 1;
  width: 100%;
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

/* ===== Trang Sản phẩm ===== */
.ct-banner {
  position: relative;
  margin-top: 24px;
  padding: 46px 52px;
  overflow: hidden;
  border-radius: 32px;
  background:
    radial-gradient(520px 320px at 85% 10%, rgba(201, 129, 74, 0.42), transparent 62%),
    linear-gradient(135deg, #2b1a12, #5a3825);
  box-shadow: 0 30px 70px -30px rgba(43, 26, 18, 0.6);
  color: #fbf5ec;
  animation: ct-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.ct-banner-ghost {
  position: absolute;
  right: -8px;
  bottom: -40px;
  color: transparent;
  font-family: var(--serif);
  font-size: clamp(96px, 17vw, 210px);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.03em;
  text-transform: uppercase;
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
  -webkit-text-stroke: 1.5px rgba(201, 129, 74, 0.55);
}

.ct-banner-copy {
  position: relative;
  z-index: 1;
}

.ct-eyebrow {
  color: #e0b98f;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.ct-title {
  margin: 10px 0 10px;
  color: #fff;
  font-family: var(--serif);
  font-size: clamp(34px, 5.4vw, 60px);
  font-weight: 900;
  line-height: 1.05;
}

.ct-sub {
  max-width: 460px;
  margin: 0;
  color: rgba(251, 245, 236, 0.82);
  font-size: 15px;
  line-height: 1.6;
}

@keyframes ct-in {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ===== Trang Liên hệ ===== */
.ct-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  align-items: start;
  gap: 24px;
  margin-top: 24px;
}

.ct-col {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.ct-card {
  padding: 28px;
  border: 1px solid rgba(43, 26, 18, 0.07);
  border-radius: 28px;
  background: var(--milk);
  box-shadow: 0 16px 40px -26px rgba(43, 26, 18, 0.45);
  animation: ct-rise 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.15s backwards;
}

.ct-card h2 {
  margin: 0 0 6px;
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 900;
}

.ct-card-sub {
  margin: 0 0 20px;
  color: var(--muted);
  font-size: 14.5px;
  line-height: 1.6;
}

.ct-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ct-me {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-radius: 18px;
  background: linear-gradient(135deg, #f6e6cf, #f1dfcb);
}

.ct-me strong {
  display: block;
  font-size: 15px;
}

.ct-me small {
  color: var(--muted);
  font-size: 13px;
}

.ct-avatar .user-avatar {
  width: 46px;
  height: 46px;
  font-size: 19px;
}

.ct-fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.ct-fieldset legend,
.ct-label {
  display: block;
  margin-bottom: 8px;
  padding: 0;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.ct-optional {
  color: var(--muted);
  font-weight: 500;
}

.ct-topics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ct-topic {
  position: relative;
}

.ct-topic input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.ct-topic span {
  display: block;
  padding: 9px 18px;
  border: 1.5px solid rgba(43, 26, 18, 0.22);
  border-radius: 999px;
  background: #fff;
  font-size: 14px;
  font-weight: 600;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}

.ct-topic:hover span {
  border-color: var(--caramel-dark);
}

.ct-topic input:checked + span {
  border-color: var(--espresso);
  background: var(--espresso);
  color: var(--cream);
}

.ct-topic input:focus-visible + span {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

.ct-pick {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.ct-pick-star {
  position: relative;
  display: flex;
  color: #d9cfc4;
  cursor: pointer;
  transition: color 0.15s, transform 0.15s;
}

.ct-pick-star.on {
  color: #f5a524;
}

.ct-pick-star:hover {
  transform: scale(1.15);
}

.ct-pick-star input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.ct-pick-star input:focus-visible + svg {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
  border-radius: 6px;
}

.ct-pick-text {
  margin-left: 12px;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}

.ct-clear {
  margin-left: 8px;
  padding: 2px 8px;
  border: none;
  border-radius: 8px;
  background: none;
  color: var(--caramel-dark);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.ct-textarea {
  width: 100%;
  min-height: 150px;
  padding: 14px 16px;
  border: 1.5px solid rgba(43, 26, 18, 0.2);
  border-radius: 16px;
  outline: none;
  background: #fff;
  color: var(--espresso);
  font: inherit;
  font-size: 15px;
  line-height: 1.6;
  resize: vertical;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.ct-textarea:focus {
  border-color: var(--caramel);
  box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.2);
}

.ct-attach {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.ct-file-input {
  display: none;
}

.ct-ghost {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border: 1.5px dashed rgba(43, 26, 18, 0.4);
  border-radius: 999px;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.ct-ghost:hover {
  background: var(--espresso);
  color: var(--cream);
}

.ct-preview {
  position: relative;
  width: 96px;
  height: 96px;
}

.ct-preview img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 16px;
  object-fit: cover;
  box-shadow: 0 8px 20px -10px rgba(43, 26, 18, 0.6);
}

.ct-preview button {
  position: absolute;
  top: -8px;
  right: -8px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid var(--milk);
  border-radius: 50%;
  background: #b3261e;
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.ct-hint {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
}

.ct-error {
  margin: 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fbe3df;
  color: #8f2418;
  font-size: 14px;
}

.ct-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.ct-send {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 13px 30px;
  border: none;
  border-radius: 999px;
  background: var(--espresso);
  color: var(--cream);
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}

.ct-send:hover:not(:disabled) {
  background: var(--caramel-dark);
  transform: translateY(-2px);
}

.ct-send:disabled {
  background: #8d8177;
  cursor: not-allowed;
}

.ct-info-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ct-info-list li {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.ct-info-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 13px;
  background: var(--espresso);
  color: var(--cream);
}

.ct-info-list small {
  display: block;
  color: var(--muted);
  font-size: 12.5px;
}

.ct-info-list strong {
  font-size: 15px;
  overflow-wrap: anywhere;
}

.ct-tip {
  margin: 18px 0 0;
  padding: 14px 16px;
  border-radius: 16px;
  background: #e4efe0;
  color: #1f4d37;
  font-size: 14px;
  line-height: 1.6;
}

.ct-history {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.ct-item {
  padding: 16px 18px;
  border: 1px solid rgba(43, 26, 18, 0.1);
  border-radius: 20px;
  background: #fff;
}

.ct-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  margin-bottom: 8px;
}

.ct-chip {
  padding: 3px 12px;
  border-radius: 999px;
  background: #f1dfcb;
  color: #6b3f1d;
  font-size: 12px;
  font-weight: 700;
}

.ct-status {
  padding: 3px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.ct-status.new {
  background: #fdecc8;
  color: #7a4b00;
}

.ct-status.replied {
  background: #e4efe0;
  color: #1f4d37;
}

.ct-item-text {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ct-item-img {
  display: block;
  width: 84px;
  height: 84px;
  margin-top: 10px;
  border-radius: 12px;
  object-fit: cover;
}

.ct-item-time {
  display: block;
  margin-top: 8px;
  color: var(--muted);
  font-size: 12.5px;
}

.ct-reply {
  margin-top: 12px;
  padding: 12px 16px;
  border-left: 4px solid var(--caramel);
  border-radius: 10px;
  background: #fbf3e6;
}

.ct-reply strong {
  display: block;
  margin-bottom: 4px;
  font-size: 13px;
}

.ct-reply p {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ct-stars {
  position: relative;
  display: inline-flex;
}

.ct-stars-bg,
.ct-stars-fg {
  display: inline-flex;
}

.ct-stars-bg {
  color: #d9cfc4;
}

.ct-stars-fg {
  position: absolute;
  top: 0;
  left: 0;
  overflow: hidden;
  color: #f5a524;
  white-space: nowrap;
}

.ct-stars svg {
  flex-shrink: 0;
}

.ct-status-text {
  margin: 0;
  color: var(--muted);
  font-size: 14.5px;
}

.ct-toast {
  position: fixed;
  top: 16px;
  left: 50%;
  z-index: 90;
  max-width: calc(100vw - 32px);
  padding: 13px 22px;
  border-left: 5px solid var(--caramel);
  border-radius: 12px;
  background: var(--espresso);
  box-shadow: 0 10px 30px rgba(43, 26, 18, 0.4);
  color: var(--cream);
  font-size: 14.5px;
  transform: translateX(-50%);
  animation: confirm-drop 0.25s ease-out;
}

.ct-bottom-space {
  height: 72px;
}

@keyframes ct-rise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.home-page .ct-send:focus-visible,
.home-page .ct-ghost:focus-visible,
.home-page .ct-clear:focus-visible,
.home-page .ct-preview button:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

/* ===== Màn hình hẹp ===== */
@media (max-width: 960px) {
  .ct-layout {
    grid-template-columns: minmax(0, 1fr);
  }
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

  .ct-banner {
    padding: 32px 24px;
  }
}

@media (max-width: 700px) {
  .wrap {
    padding-inline: 16px;
  }

  .ct-card {
    padding: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ct-banner,
  .ct-card {
    animation: none;
  }

  .ct-send,
  .ct-pick-star,
  .ct-topic span {
    transition: none;
  }

  .ct-send:hover:not(:disabled),
  .ct-pick-star:hover {
    transform: none;
  }
}
`;

/* ========== Trang Liên hệ ========== */

interface Contact {
  id: number;
  topic: string;
  message: string;
  rating: number;
  image?: string;
  createdAt: number;
  status: "new" | "replied";
  reply?: { text: string; repliedAt: number };
}

const TOPICS = ["Góp ý", "Đánh giá sản phẩm","Thái Độ" , "Dịch vụ & giao hàng", "Khác"];
const RATING_TEXT = ["Rất tệ", "Tệ", "Bình thường", "Tốt", "Tuyệt vời",];
const MAX_MESSAGE = 1000;

// Gọi API (kèm id người dùng để server biết ai gửi)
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

// Thu nhỏ ảnh đính kèm (tối đa 1024px) và nén JPEG để gửi gọn lên server
function fileToContactImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Vui lòng chọn một tệp ảnh!"));
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("Ảnh quá lớn, vui lòng chọn ảnh dưới 8 MB!"));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let maxSide = 1024;
      let quality = 0.82;

      // Giảm dần kích thước và chất lượng cho tới khi đủ nhẹ
      for (let attempt = 0; attempt < 5; attempt++) {
        const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));

        const context = canvas.getContext("2d");

        if (!context) {
          reject(new Error("Trình duyệt không xử lý được ảnh này!"));
          return;
        }

        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);

        const data = canvas.toDataURL("image/jpeg", quality);

        if (data.length <= 280000) {
          resolve(data);
          return;
        }

        maxSide = Math.round(maxSide * 0.8);
        quality = Math.max(0.5, quality - 0.08);
      }

      reject(new Error("Không thu nhỏ được ảnh đủ nhẹ, vui lòng chọn ảnh khác!"));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Không đọc được ảnh này!"));
    };

    image.src = objectUrl;
  });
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

const MailIcon = () =>
  icon(
    h("path", { key: 1, d: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }),
    h("polyline", { key: 2, points: "22 6 12 13 2 6" })
  );

const PinIcon = () =>
  icon(h("path", { key: 1, d: "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" }), h("circle", { key: 2, cx: 12, cy: 10, r: 3 }));

const PhoneIcon = () =>
  icon(
    h("path", {
      key: 1,
      d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z",
    })
  );

const ImageIcon = () =>
  icon(
    h("rect", { key: 1, x: 3, y: 3, width: 18, height: 18, rx: 2 }),
    h("circle", { key: 2, cx: 8.5, cy: 8.5, r: 1.5 }),
    h("polyline", { key: 3, points: "21 15 16 10 5 21" })
  );

// Hàng sao chỉ để xem
function StarRow(props: { value: number; size?: number }): React.ReactElement {
  const size = props.size ?? 15;
  const row = () => [0, 1, 2, 3, 4].map((i) => h("span", { key: i, style: { display: "flex" } }, StarSvg(size)));

  return h(
    "span",
    { className: "ct-stars", role: "img", "aria-label": `${props.value} trên 5 sao` },
    h("span", { className: "ct-stars-bg", "aria-hidden": true }, ...row()),
    h("span", { className: "ct-stars-fg", "aria-hidden": true, style: { width: `${(props.value / 5) * 100}%` } }, ...row())
  );
}

// Chọn số sao (không bắt buộc), bấm "Bỏ chọn" để xóa
function StarPicker(props: { value: number; onChange: (value: number) => void }): React.ReactElement {
  const [hover, setHover] = useState<number>(0);
  const shown = hover || props.value;

  return h(
    "div",
    { className: "ct-pick", role: "radiogroup", "aria-label": "Chọn số sao hài lòng", onMouseLeave: () => setHover(0) },
    ...[1, 2, 3, 4, 5].map((n) =>
      h(
        "label",
        { key: n, className: n <= shown ? "ct-pick-star on" : "ct-pick-star", title: `${n} sao`, onMouseEnter: () => setHover(n) },
        h("input", { type: "radio", name: "ct-rating", value: n, checked: props.value === n, "aria-label": `${n} sao`, onChange: () => props.onChange(n) }),
        StarSvg(32)
      )
    ),
    h("span", { className: "ct-pick-text" }, shown ? `${shown} sao · ${RATING_TEXT[shown - 1]}` : "Chưa chọn"),
    props.value > 0 ? h("button", { className: "ct-clear", type: "button", onClick: () => props.onChange(0) }, "Bỏ chọn") : null
  );
}

export default function ContactPage(): React.ReactElement | null {
  const navigate = useNavigate();
  const user = useMemo(getStoredUser, []);

  const [keyword, setKeyword] = useState<string>("");
  const [products, setProducts] = useState<Product[]>([]);
  const [productsReady, setProductsReady] = useState<boolean>(false);
  const [cartCount, setCartCount] = useState<number>(getCartCount);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);

  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [rating, setRating] = useState<number>(0);
  const [message, setMessage] = useState<string>("");
  const [image, setImage] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>("");
  const [history, setHistory] = useState<Contact[]>([]);
  const [historyState, setHistoryState] = useState<"loading" | "ready" | "error">("loading");
  const fileRef = useRef<HTMLInputElement>(null);

  // Chưa đăng nhập thì về trang login
  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  // Nhấn Esc để đóng thông báo đăng xuất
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

  // Thông báo nhỏ tự tắt sau 4 giây
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Lấy danh sách sản phẩm (cho gợi ý tìm kiếm ở header)
  useEffect(() => {
    const controller = new AbortController();

    fetch(`${API_URL}/api/products`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : []))
      .then((list: Product[]) => {
        setProducts(list);
        setProductsReady(true);
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setProductsReady(true);
        }
      });

    return () => controller.abort();
  }, []);

  // Lấy các liên hệ mình đã gửi (kèm phản hồi của admin)
  useEffect(() => {
    if (!getStoredUser()) {
      return;
    }

    const controller = new AbortController();

    api<Contact[]>("/api/contacts/mine", { signal: controller.signal })
      .then((list) => {
        setHistory(list);
        setHistoryState("ready");
      })
      .catch((err) => {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          setHistoryState("error");
        }
      });

    return () => controller.abort();
  }, []);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/product?search=${encodeURIComponent(q)}` : "/product");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";

    if (!file) {
      return;
    }

    try {
      setImage(await fileToContactImage(file));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được ảnh này!");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const text = message.trim();

    if (!text) {
      setError("Vui lòng nhập nội dung bạn muốn gửi!");
      return;
    }

    setSending(true);

    try {
      const result = await api<{ contact: Contact }>("/api/contacts", {
        method: "POST",
        body: { topic, rating, message: text, image },
      });

      setHistory((list) => [result.contact, ...list]);
      setHistoryState("ready");
      setMessage("");
      setRating(0);
      setImage("");
      setNotice("Đã gửi ý kiến của bạn. Cảm ơn bạn! Khi có phản hồi, thông báo sẽ hiện ở hộp thư trên đầu trang.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
    } finally {
      setSending(false);
    }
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
        onGoCart: () => {
          setCartCount(getCartCount());
          navigate("/cart");
        },
        onUserClick: () => navigate("/profile"),
        onLogout: () => setShowLogoutConfirm(true),
      }),

      h(
        "main",
        { className: "home-main" },
        h(
          "div",
          { className: "wrap" },

          // Banner tiêu đề
          h(
            "section",
            { className: "ct-banner", "aria-labelledby": "ct-title" },
            h("span", { className: "ct-banner-ghost", "aria-hidden": true }, "Hello"),
            h(
              "div",
              { className: "ct-banner-copy" },
              h("span", { className: "ct-eyebrow" }, "Liên hệ với Eyyo"),
              h("h1", { id: "ct-title", className: "ct-title" }, "Chúng tôi luôn lắng nghe bạn"),
              h("p", { className: "ct-sub" }, "Góp ý, đánh giá dịch vụ hay chia sẻ trải nghiệm của bạn. Mỗi ý kiến đều giúp Eyyo Shop tốt hơn mỗi ngày.")
            )
          ),

          h(
            "div",
            { className: "ct-layout" },

            // Cột trái: form gửi ý kiến
            h(
              "div",
              { className: "ct-col" },
              h(
                "form",
                { className: "ct-card ct-form", noValidate: true, onSubmit: handleSubmit, "aria-labelledby": "ct-form-title" },
                h("div", null, h("h2", { id: "ct-form-title" }, "Gửi ý kiến của bạn"), h("p", { className: "ct-card-sub", style: { margin: 0 } }, "Ý kiến sẽ được gửi đến quản trị viên và phản hồi về hộp thư của bạn.")),

                h(
                  "div",
                  { className: "ct-me" },
                  h("span", { className: "ct-avatar" }, h(Avatar, { key: user.image ?? "none", name: user.name, image: user.image })),
                  h("div", null, h("strong", null, user.name), h("small", null, user.email))
                ),

                h(
                  "fieldset",
                  { className: "ct-fieldset" },
                  h("legend", null, "Chủ đề"),
                  h(
                    "div",
                    { className: "ct-topics" },
                    ...TOPICS.map((item) =>
                      h(
                        "label",
                        { key: item, className: "ct-topic" },
                        h("input", { type: "radio", name: "ct-topic", value: item, checked: topic === item, onChange: () => setTopic(item) }),
                        h("span", null, item)
                      )
                    )
                  )
                ),

                h(
                  "fieldset",
                  { className: "ct-fieldset" },
                  h("legend", null, "Mức độ hài lòng ", h("span", { className: "ct-optional" }, "(không bắt buộc)")),
                  h(StarPicker, { value: rating, onChange: setRating })
                ),

                h(
                  "div",
                  null,
                  h("label", { className: "ct-label", htmlFor: "ct-message" }, "Nội dung"),
                  h("textarea", {
                    id: "ct-message",
                    className: "ct-textarea",
                    value: message,
                    maxLength: MAX_MESSAGE,
                    placeholder: "Bạn muốn góp ý hay đánh giá điều gì về sản phẩm, dịch vụ của Eyyo Shop?",
                    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value),
                  })
                ),

                h(
                  "div",
                  null,
                  h("span", { className: "ct-label" }, "Ảnh đính kèm ", h("span", { className: "ct-optional" }, "(không bắt buộc)")),
                  h(
                    "div",
                    { className: "ct-attach" },
                    h("input", { ref: fileRef, className: "ct-file-input", type: "file", accept: "image/*", tabIndex: -1, "aria-hidden": true, onChange: handleFile }),
                    h("button", { className: "ct-ghost", type: "button", onClick: () => fileRef.current?.click() }, ImageIcon(), image ? "Đổi ảnh" : "Chọn ảnh từ máy"),
                    image
                      ? h(
                          "span",
                          { className: "ct-preview" },
                          h("img", { src: image, alt: "Ảnh đính kèm" }),
                          h("button", { type: "button", "aria-label": "Xóa ảnh đính kèm", onClick: () => setImage("") }, "×")
                        )
                      : h("p", { className: "ct-hint" }, "Ảnh sản phẩm, đơn hàng hoặc nội dung bạn muốn nói đến.")
                  )
                ),

                error ? h("p", { className: "ct-error", role: "alert" }, error) : null,

                h(
                  "div",
                  { className: "ct-foot" },
                  h("p", { className: "ct-hint" }, `${message.length}/${MAX_MESSAGE} ký tự`),
                  h("button", { className: "ct-send", type: "submit", disabled: sending }, sending ? "Đang gửi..." : "Gửi ý kiến")
                )
              )
            ),

            // Cột phải: thông tin liên hệ + các ý kiến đã gửi
            h(
              "div",
              { className: "ct-col" },
              h(
                "section",
                { className: "ct-card", "aria-labelledby": "ct-info-title" },
                h("h2", { id: "ct-info-title" }, "Thông tin liên hệ"),
                h("p", { className: "ct-card-sub" }, "Bạn cũng có thể liên hệ trực tiếp với chúng tôi."),
                h(
                  "ul",
                  { className: "ct-info-list" },
                  h("li", null, h("span", { className: "ct-info-icon", "aria-hidden": true }, PinIcon()), h("div", null, h("small", null, "Địa chỉ"), h("strong", null, "TP. Hồ Chí Minh"))),
                  h("li", null, h("span", { className: "ct-info-icon", "aria-hidden": true }, MailIcon()), h("div", null, h("small", null, "Email"), h("strong", null, "support@eyyoshop.vn"))),
                  h("li", null, h("span", { className: "ct-info-icon", "aria-hidden": true }, PhoneIcon()), h("div", null, h("small", null, "Hotline"), h("strong", null, "0123 456 789")))
                ),
                h("p", { className: "ct-tip" }, "Phản hồi của chúng tôi sẽ được gửi vào biểu tượng hộp thư ở góc trên bên phải của trang.")
              ),

              h(
                "section",
                { className: "ct-card", "aria-labelledby": "ct-history-title" },
                h("h2", { id: "ct-history-title" }, "Ý kiến bạn đã gửi"),
                historyState === "loading"
                  ? h("p", { className: "ct-status-text" }, "Đang tải...")
                  : historyState === "error"
                    ? h("p", { className: "ct-error", role: "alert" }, "Không tải được danh sách ý kiến.")
                    : history.length === 0
                      ? h("p", { className: "ct-status-text" }, "Bạn chưa gửi ý kiến nào.")
                      : h(
                          "ul",
                          { className: "ct-history" },
                          ...history.map((item) =>
                            h(
                              "li",
                              { key: item.id, className: "ct-item" },
                              h(
                                "div",
                                { className: "ct-item-head" },
                                h("span", { className: "ct-chip" }, item.topic),
                                item.rating > 0 ? StarRow({ value: item.rating }) : null,
                                h("span", { className: `ct-status ${item.status}` }, item.status === "replied" ? "Đã phản hồi" : "Đang chờ phản hồi")
                              ),
                              h("p", { className: "ct-item-text" }, item.message),
                              item.image ? h("img", { className: "ct-item-img", src: item.image, alt: "Ảnh đính kèm" }) : null,
                              h("span", { className: "ct-item-time" }, formatDateTime(item.createdAt)),
                              item.reply
                                ? h("div", { className: "ct-reply" }, h("strong", null, `Phản hồi từ Eyyo Shop · ${formatDateTime(item.reply.repliedAt)}`), h("p", null, item.reply.text))
                                : null
                            )
                          )
                        )
              )
            )
          ),
          h("div", { className: "ct-bottom-space" })
        )
      ),

      h(Footer, { onGoHome: () => navigate("/home") }),

      notice ? h("div", { className: "ct-toast", role: "status" }, notice) : null,

      showLogoutConfirm ? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) }) : null
    )
  );
}