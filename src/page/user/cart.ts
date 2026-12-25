import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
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
/* ===== Trang Giỏ hàng ===== */
.cr-wrap { padding-bottom: 72px; }
.cr-title { margin: 32px 0 20px; font-family: var(--serif); font-size: clamp(32px, 5vw, 52px); font-weight: 900; }
.cr-layout { display: grid; grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr); align-items: start; gap: 24px; }
.cr-card { padding: 22px; border: 1px solid rgba(43, 26, 18, 0.07); border-radius: 26px; background: var(--milk); box-shadow: 0 16px 40px -26px rgba(43, 26, 18, 0.45); animation: cr-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) backwards; }
@keyframes cr-in { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
.cr-bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; padding-bottom: 14px; border-bottom: 1px solid rgba(43, 26, 18, 0.1); }
.cr-check { display: flex; align-items: center; gap: 10px; font-weight: 700; cursor: pointer; }
.cr-check input, .cr-box { width: 18px; height: 18px; accent-color: #2b1a12; cursor: pointer; }
.cr-link { padding: 4px 6px; border: none; background: none; color: var(--caramel-dark); font: inherit; font-size: 14px; font-weight: 700; text-decoration: none; cursor: pointer; }
.cr-link:hover { text-decoration: underline; }
.cr-link.danger { color: #b3261e; }
.cr-link:disabled { opacity: 0.4; cursor: default; text-decoration: none; }
.cr-list { margin: 0; padding: 0; list-style: none; }
.cr-item { display: grid; grid-template-columns: auto 88px minmax(0, 1fr) auto minmax(96px, auto) auto; align-items: center; gap: 14px; padding: 18px 0; border-bottom: 1px solid rgba(43, 26, 18, 0.08); }
.cr-item:last-child { border-bottom: none; }
.cr-thumb img { display: block; width: 88px; height: 88px; border-radius: 16px; background: var(--cream-2); object-fit: cover; }
.cr-info { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.cr-name { color: var(--espresso); font-family: var(--serif); font-size: 18px; font-weight: 700; text-decoration: none; overflow-wrap: anywhere; }
.cr-price { color: var(--muted); font-size: 14px; }
.cr-options { display: flex; flex-wrap: wrap; gap: 8px; }
.cr-select { padding: 6px 10px; border: 1.5px solid rgba(43, 26, 18, 0.2); border-radius: 10px; background: #fff; color: var(--espresso); font: inherit; font-size: 13px; }
.cr-select.missing { border-color: #b3261e; color: #b3261e; }
.cr-qty { display: inline-flex; align-items: center; overflow: hidden; border: 1.5px solid rgba(43, 26, 18, 0.22); border-radius: 999px; background: #fff; }
.cr-qty button { width: 34px; height: 36px; border: none; background: none; color: var(--espresso); font-size: 18px; cursor: pointer; }
.cr-qty button:disabled { opacity: 0.3; cursor: default; }
.cr-qty input { width: 58px; height: 36px; border: none; background: none; color: var(--espresso); font: inherit; font-weight: 700; text-align: center; }
.cr-sum { color: var(--caramel-dark); text-align: right; }
.cr-summary { display: flex; flex-direction: column; gap: 12px; }
.cr-summary h2 { margin: 6px 0 0; font-family: var(--serif); font-size: 20px; }
.cr-muted { margin: 0; color: var(--muted); font-size: 14px; }
.cr-addresses { display: flex; flex-direction: column; gap: 8px; }
.cr-address { display: flex; gap: 10px; padding: 12px; border: 1.5px solid rgba(43, 26, 18, 0.14); border-radius: 16px; background: #fff; cursor: pointer; }
.cr-address.active { border-color: var(--espresso); background: #fbf3e6; }
.cr-address input { accent-color: #2b1a12; }
.cr-address strong, .cr-address small { display: block; overflow-wrap: anywhere; }
.cr-address small { color: var(--muted); font-size: 13px; line-height: 1.5; }
.cr-note { min-height: 70px; padding: 10px 14px; border: 1.5px solid rgba(43, 26, 18, 0.18); border-radius: 14px; background: #fff; color: var(--espresso); font: inherit; font-size: 14px; resize: vertical; }
.cr-line { display: flex; justify-content: space-between; gap: 12px; font-size: 14.5px; }
.cr-line.total { align-items: baseline; padding-top: 12px; border-top: 1px dashed rgba(43, 26, 18, 0.25); }
.cr-line.total strong { color: var(--caramel-dark); font-family: var(--serif); font-size: 28px; }
.cr-error { margin: 0; padding: 10px 14px; border-radius: 10px; background: #fbe3df; color: #8f2418; font-size: 14px; }
.cr-order { display: inline-block; padding: 14px 28px; border: none; border-radius: 999px; background: var(--espresso); color: var(--cream); font: inherit; font-size: 15px; font-weight: 700; text-align: center; text-decoration: none; cursor: pointer; transition: background 0.2s; }
.cr-order:hover:not(:disabled) { background: var(--caramel-dark); }
.cr-order:disabled { background: #8d8177; cursor: not-allowed; }
.cr-success { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; margin-bottom: 20px; padding: 14px 20px; border-radius: 16px; background: #e4efe0; color: #1f4d37; font-weight: 700; }
.cr-empty { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 56px 20px; text-align: center; }
.cr-empty strong { font-family: var(--serif); font-size: 24px; }
@media (max-width: 1000px) { .cr-layout { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 900px) {
  .header-inner { flex-wrap: wrap; gap: 12px; padding: 12px 16px; }
  .shop-name { order: 1; flex: 1; text-align: left; }
  .header-actions { order: 2; }
  .main-nav { order: 3; flex-basis: 100%; justify-content: center; overflow-x: auto; }
  .search-wrap { order: 4; flex-basis: 100%; max-width: 100%; }
  .user-name { display: none; }
  .footer-inner { grid-template-columns: minmax(0, 1fr); padding: 56px 20px 24px; }
}
@media (max-width: 640px) {
  .wrap { padding-inline: 16px; }
  .cr-item { grid-template-columns: auto 72px minmax(0, 1fr); }
  .cr-thumb img { width: 72px; height: 72px; }
  .cr-item .cr-qty { grid-column: 2 / -1; justify-self: start; }
  .cr-sum { grid-column: 2 / 3; text-align: left; }
}
@media (prefers-reduced-motion: reduce) { .cr-card { animation: none; } }
`;

/* ========== Trang Giỏ hàng ========== */

interface Address {
  id: number;
  fullName: string;
  phone: string;
  address: string;
  isDefault: boolean;
}

const SIZES = ["S", "M", "L", "XL"];
const ICE_OPTIONS = ["Không đá", "Ít đá", "Nhiều đá"];

// Mỗi dòng trong giỏ được phân biệt bằng sản phẩm + size + lượng đá
const lineKey = (item: CartItem) => `${item.id}|${item.size ?? ""}|${item.ice ?? ""}`;

async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: { "Content-Type": "application/json", "x-user-id": String(getStoredUser()?.id ?? "") },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.message || "Thao tác thất bại!");
  }

  return result as T;
}

// Ô số lượng: bấm − / + hoặc gõ trực tiếp, không giới hạn
function QuantityBox(props: { value: number; name: string; onChange: (value: number) => void }): React.ReactElement {
  const { value, name, onChange } = props;
  const [text, setText] = useState<string>(String(value));

  useEffect(() => setText(String(value)), [value]);

  const commit = () => {
    const next = Math.max(1, Number(text) || 1);
    setText(String(next));
    onChange(next);
  };

  return h(
    "div",
    { className: "cr-qty", role: "group", "aria-label": `Số lượng ${name}` },
    h("button", { type: "button", "aria-label": "Giảm", disabled: value <= 1, onClick: () => onChange(value - 1) }, "−"),
    h("input", {
      type: "text",
      inputMode: "numeric",
      maxLength: 9,
      "aria-label": "Số lượng",
      value: text,
      onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setText(e.target.value.replace(/\D/g, "")),
      onBlur: commit,
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") e.currentTarget.blur();
      },
    }),
    h("button", { type: "button", "aria-label": "Tăng", onClick: () => onChange(value + 1) }, "+")
  );
}

export default function CartPage(): React.ReactElement | null {
  const navigate = useNavigate();
  const user = useMemo(getStoredUser, []);

  const [items, setItems] = useState<CartItem[]>(() => readList<CartItem>("cart"));
  const [unchecked, setUnchecked] = useState<string[]>([]); // mặc định chọn tất cả
  const [products, setProducts] = useState<Product[]>([]);
  const [productsReady, setProductsReady] = useState<boolean>(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [addressReady, setAddressReady] = useState<boolean>(false);
  const [note, setNote] = useState<string>("");
  const [keyword, setKeyword] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [ordering, setOrdering] = useState<boolean>(false);
  const [orderId, setOrderId] = useState<number | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);

  useEffect(() => {
    if (!user) navigate("/login", { replace: true });
  }, [user, navigate]);

  useEffect(() => {
    fetch(`${API_URL}/api/products`)
      .then((response) => (response.ok ? response.json() : []))
      .then((list: Product[]) => setProducts(list))
      .catch(() => undefined)
      .finally(() => setProductsReady(true));

    api<{ addresses?: Address[] }>("/api/profile")
      .then((profile) => {
        const list = profile.addresses ?? [];
        setAddresses(list);
        setAddressId((list.find((a) => a.isDefault) ?? list[0])?.id ?? null);
      })
      .catch(() => setError("Không tải được địa chỉ. Hãy kiểm tra server."))
      .finally(() => setAddressReady(true));
  }, []);

  useEffect(() => {
    if (!showLogoutConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowLogoutConfirm(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showLogoutConfirm]);

  const save = (next: CartItem[]) => {
    setItems(next);
    writeList("cart", next);
    setError("");
  };

  // Đổi số lượng, size hoặc đá; nếu trùng với dòng khác thì gộp lại
  const updateItem = (key: string, changes: Partial<CartItem>) => {
    const next: CartItem[] = [];

    items.forEach((item) => {
      const updated = lineKey(item) === key ? { ...item, ...changes } : { ...item };
      const same = next.find((other) => lineKey(other) === lineKey(updated));

      if (same) same.quantity += updated.quantity;
      else next.push(updated);
    });

    save(next);
  };

  const removeItems = (keys: string[]) => save(items.filter((item) => !keys.includes(lineKey(item))));

  const selected = items.filter((item) => !unchecked.includes(lineKey(item)));
  const total = selected.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cups = selected.reduce((sum, item) => sum + item.quantity, 0);
  const allSelected = items.length > 0 && selected.length === items.length;

  const placeOrder = async () => {
    setError("");

    if (selected.length === 0) return setError("Vui lòng chọn ít nhất một sản phẩm!");
    if (selected.some((item) => !item.size || !item.ice)) return setError("Vui lòng chọn kích cỡ và lượng đá cho các món được đánh dấu đỏ!");
    if (addressId === null) return setError("Vui lòng thêm địa chỉ nhận hàng!");

    setOrdering(true);

    try {
      const result = await api<{ order: { id: number } }>("/api/orders", {
        method: "POST",
        body: {
          addressId,
          note,
          items: selected.map((item) => ({ productId: item.id, quantity: item.quantity, size: item.size, ice: item.ice })),
        },
      });

      removeItems(selected.map(lineKey));
      setOrderId(result.order.id);
      setNote("");
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
    } finally {
      setOrdering(false);
    }
  };

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/product?search=${encodeURIComponent(q)}` : "/product");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  if (!user) return null;

  const optionSelect = (item: CartItem, field: "size" | "ice", label: string, options: string[]) =>
    h(
      "select",
      {
        className: item[field] ? "cr-select" : "cr-select missing",
        "aria-label": `${label} của ${item.name}`,
        value: item[field] ?? "",
        onChange: (e: React.ChangeEvent<HTMLSelectElement>) => updateItem(lineKey(item), { [field]: e.target.value }),
      },
      h("option", { value: "", disabled: true }, `Chọn ${label.toLowerCase()}`),
      ...options.map((option) => h("option", { key: option, value: option }, field === "size" ? `Size ${option}` : option))
    );

  const list = h(
    "section",
    { className: "cr-card", "aria-label": "Sản phẩm trong giỏ" },
    h(
      "div",
      { className: "cr-bar" },
      h(
        "label",
        { className: "cr-check" },
        h("input", { type: "checkbox", checked: allSelected, onChange: () => setUnchecked(allSelected ? items.map(lineKey) : []) }),
        `Chọn tất cả (${items.length})`
      ),
      h("button", { className: "cr-link", type: "button", disabled: selected.length === 0, onClick: () => removeItems(selected.map(lineKey)) }, "Xóa mục đã chọn")
    ),
    h(
      "ul",
      { className: "cr-list" },
      ...items.map((item) => {
        const key = lineKey(item);
        const checked = !unchecked.includes(key);

        return h(
          "li",
          { key, className: "cr-item" },
          h("input", {
            className: "cr-box",
            type: "checkbox",
            "aria-label": `Chọn ${item.name}`,
            checked,
            onChange: () => setUnchecked((current) => (checked ? [...current, key] : current.filter((k) => k !== key))),
          }),
          h(Link, { to: `/product/${item.id}`, className: "cr-thumb" }, h("img", { src: item.image, alt: item.name })),
          h(
            "div",
            { className: "cr-info" },
            h(Link, { to: `/product/${item.id}`, className: "cr-name" }, item.name),
            h("span", { className: "cr-price" }, formatVND(item.price)),
            h("div", { className: "cr-options" }, optionSelect(item, "size", "Kích cỡ", SIZES), optionSelect(item, "ice", "Lượng đá", ICE_OPTIONS))
          ),
          h(QuantityBox, { value: item.quantity, name: item.name, onChange: (quantity: number) => updateItem(key, { quantity }) }),
          h("strong", { className: "cr-sum" }, formatVND(item.price * item.quantity)),
          h("button", { className: "cr-link danger", type: "button", "aria-label": `Xóa ${item.name}`, onClick: () => removeItems([key]) }, "Xóa")
        );
      })
    )
  );

  const summary = h(
    "aside",
    { className: "cr-card cr-summary", "aria-label": "Thanh toán" },
    h("h2", null, "Địa chỉ nhận hàng"),
    !addressReady
      ? h("p", { className: "cr-muted" }, "Đang tải địa chỉ...")
      : addresses.length === 0
        ? h("p", { className: "cr-muted" }, "Bạn chưa có địa chỉ nào. ", h(Link, { to: "/profile", className: "cr-link" }, "Thêm địa chỉ"))
        : h(
            "div",
            { className: "cr-addresses", role: "radiogroup", "aria-label": "Địa chỉ nhận hàng" },
            ...addresses.map((a) =>
              h(
                "label",
                { key: a.id, className: addressId === a.id ? "cr-address active" : "cr-address" },
                h("input", { type: "radio", name: "cr-address", checked: addressId === a.id, onChange: () => setAddressId(a.id) }),
                h("span", null, h("strong", null, `${a.fullName} · ${a.phone}`), h("small", null, a.address))
              )
            ),
            h(Link, { to: "/profile", className: "cr-link" }, "Quản lý địa chỉ")
          ),
    h("h2", null, "Ghi chú"),
    h("textarea", {
      className: "cr-note",
      value: note,
      maxLength: 200,
      "aria-label": "Ghi chú cho đơn hàng",
      placeholder: "Ví dụ: ít ngọt, giao giờ hành chính...",
      onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setNote(e.target.value),
    }),
    h("div", { className: "cr-line" }, h("span", null, "Số ly đã chọn"), h("span", null, cups)),
    h("div", { className: "cr-line" }, h("span", null, "Thanh toán"), h("span", null, "Khi nhận hàng (COD)")),
    h("div", { className: "cr-line total" }, h("span", null, "Tổng cộng"), h("strong", null, formatVND(total))),
    error ? h("p", { className: "cr-error", role: "alert" }, error) : null,
    h("button", { className: "cr-order", type: "button", disabled: ordering || selected.length === 0, onClick: placeOrder }, ordering ? "Đang đặt hàng..." : "Đặt hàng")
  );

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "div",
      { className: "home-page" },
      h(Header, {
        user,
        cartCount: items.length,
        keyword,
        products,
        productsReady,
        onKeywordChange: setKeyword,
        onSearch: handleSearch,
        onPickProduct: (picked: Product) => navigate(`/product/${picked.id}`),
        onProtectedClick: () => undefined,
        onGoHome: () => navigate("/home"),
        onGoCart: () => window.scrollTo(0, 0),
        onUserClick: () => navigate("/profile"),
        onLogout: () => setShowLogoutConfirm(true),
      }),
      h(
        "main",
        { className: "home-main" },
        h(
          "div",
          { className: "wrap cr-wrap" },
          h("h1", { className: "cr-title" }, "Giỏ hàng của bạn"),
          orderId !== null
            ? h(
                "div",
                { className: "cr-success", role: "status" },
                h("span", null, `Đặt hàng thành công! Mã đơn #${orderId}.`),
                h(Link, { to: "/profile", className: "cr-link" }, "Xem đơn hàng")
              )
            : null,
          items.length === 0
            ? h(
                "div",
                { className: "cr-card cr-empty" },
                h("strong", null, "Giỏ hàng đang trống"),
                h("p", { className: "cr-muted" }, "Chọn vài món ngon rồi quay lại đây nhé."),
                h(Link, { to: "/product", className: "cr-order" }, "Xem sản phẩm")
              )
            : h("div", { className: "cr-layout" }, list, summary)
        )
      ),
      h(Footer, { onGoHome: () => navigate("/home") }),
      showLogoutConfirm ? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) }) : null
    )
  );
}