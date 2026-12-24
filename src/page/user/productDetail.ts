import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useParams } from "react-router-dom";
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
	images?: string[]; // ảnh phụ (không bắt buộc)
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

function ProductCard(props: {
	product: Product;
	index: number;
	isFavorite: boolean;
	onProtectedClick: (e: React.MouseEvent<HTMLElement>) => void;
	onAddToCart: (product: Product) => void;
	onBuy: (product: Product) => void;
	onToggleFavorite: (product: Product) => void;
}): React.ReactElement {
	const { product, index, isFavorite, onProtectedClick, onAddToCart, onBuy, onToggleFavorite } = props;
	const soldOut = product.quantity <= 0;
	const description = (product.description ?? "").trim();

	return h(
		"article",
		// --i: thứ tự thẻ trong hàng, dùng để các thẻ hiện ra lần lượt
		{ className: "product-card", style: { "--i": index } as React.CSSProperties },

		// Bấm vào ảnh / tên / giá để xem chi tiết
		h(
			Link,
			{ to: `/product/${product.id}`, className: "product-link", onClick: onProtectedClick },
			h(
				"div",
				{ className: "product-media" },
				h("span", { className: "product-tag" }, product.category),
				h("img", { src: product.image, alt: product.name, className: "product-image", loading: "lazy" }),
				// Mô tả lấp ló từ dưới ảnh lên khi rê chuột / chọn sản phẩm
				description ? h("div", { className: "product-peek", "aria-hidden": true }, description) : null
			),
			h("h3", { className: "product-name" }, product.name),
			h("p", { className: "product-price" }, formatVND(product.price)),
			soldOut ? h("p", { className: "sold-out" }, "Hết hàng") : null
		),

		h(
			"div",
			{ className: "button-container" },
			h(
				"button",
				{
					className: "cart-btn",
					type: "button",
					title: "Thêm vào giỏ hàng",
					"aria-label": `Thêm ${product.name} vào giỏ hàng`,
					disabled: soldOut,
					onClick: () => onAddToCart(product),
				},
				h(CartIcon)
			),
			h(
				"button",
				{
					className: isFavorite ? "favorite-btn active" : "favorite-btn",
					type: "button",
					title: isFavorite ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích",
					"aria-label": isFavorite ? `Bỏ ${product.name} khỏi yêu thích` : `Thêm ${product.name} vào yêu thích`,
					"aria-pressed": isFavorite,
					onClick: () => onToggleFavorite(product),
				},
				h(HeartIcon)
			),
			h(
				"button",
				{ className: "buy-btn", type: "button", disabled: soldOut, onClick: () => onBuy(product) },
				"Mua ngay"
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

.product-card {
  display: flex;
  flex-direction: column;
  padding: 12px;
  border-radius: 22px;
  background: var(--milk);
  color: var(--espresso);
  box-shadow: 0 10px 30px -14px rgba(0, 0, 0, 0.35);
  transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.3s;
}

.product-card:hover,
.product-card:focus-within {
  transform: translateY(-8px);
  box-shadow: 0 22px 40px -16px rgba(0, 0, 0, 0.45);
}

.product-link {
  flex: 1;
  color: inherit;
  text-decoration: none;
}

.product-media {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  background: var(--cream-2);
}

.product-image {
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
}

.product-card:hover .product-image,
.product-card:focus-within .product-image {
  transform: scale(1.08);
}

.product-tag {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 1;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 250, 242, 0.92);
  color: var(--espresso);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.product-peek {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  display: -webkit-box;
  padding: 30px 12px 12px;
  overflow: hidden;
  background: linear-gradient(to top, rgba(43, 26, 18, 0.94) 60%, rgba(43, 26, 18, 0));
  color: #fff;
  font-size: 12px;
  line-height: 1.45;
  transform: translateY(100%);
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
}

.product-card:hover .product-peek,
.product-card:focus-within .product-peek {
  transform: translateY(0);
}

.product-name {
  display: -webkit-box;
  margin: 14px 4px 4px;
  overflow: hidden;
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.25;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.product-price {
  margin: 0 4px;
  color: var(--caramel-dark);
  font-size: 16px;
  font-weight: 700;
}

.sold-out {
  margin: 4px 4px 0;
  color: var(--muted);
  font-size: 13px;
}

.button-container {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}

.cart-btn,
.favorite-btn {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 1.5px solid rgba(43, 26, 18, 0.18);
  border-radius: 50%;
  background: transparent;
  color: var(--espresso);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s, background 0.2s;
}

.cart-btn svg,
.favorite-btn svg {
  width: 18px;
  height: 18px;
}

.cart-btn:hover {
  border-color: var(--caramel-dark);
  color: var(--caramel-dark);
}

.favorite-btn:hover,
.favorite-btn.active {
  border-color: #c0392b;
  color: #c0392b;
}

.favorite-btn.active svg {
  fill: currentColor;
}

.buy-btn {
  flex: 1;
  height: 40px;
  border: none;
  border-radius: 999px;
  background: var(--espresso);
  color: var(--cream);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background 0.2s;
}

.buy-btn:hover {
  background: var(--caramel-dark);
}

.product-card button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
/* ===== Trang chi tiết sản phẩm ===== */
.pd-crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 24px 0 16px;
  color: var(--muted);
  font-size: 13.5px;
}

.pd-crumbs button {
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.pd-crumbs button:hover {
  color: var(--caramel-dark);
  text-decoration: underline;
}

.pd-crumbs [aria-current='page'] {
  color: var(--espresso);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.pd-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
  gap: 40px;
  padding: 28px;
  border: 1px solid rgba(43, 26, 18, 0.07);
  border-radius: 28px;
  background: var(--milk);
  box-shadow: 0 20px 50px -28px rgba(43, 26, 18, 0.45);
  animation: pd-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) both;
}

/* ----- Thư viện ảnh ----- */
.pd-gallery {
  min-width: 0;
}

.pd-stage {
  position: relative;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  border-radius: 22px;
  background: var(--cream-2);
}

.pd-stage img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.25s ease-out;
}

@media (hover: hover) {
  .pd-stage {
    cursor: zoom-in;
  }

  .pd-stage:hover img.zoomable {
    transform: scale(1.7);
    transform-origin: var(--zx, 50%) var(--zy, 50%);
  }
}

.pd-nav-btn {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 250, 242, 0.92);
  box-shadow: 0 4px 12px rgba(43, 26, 18, 0.25);
  color: var(--espresso);
  cursor: pointer;
  transform: translateY(-50%);
  transition: background 0.2s;
}

.pd-nav-btn:hover {
  background: var(--caramel);
}

.pd-nav-btn.prev {
  left: 12px;
}

.pd-nav-btn.next {
  right: 12px;
}

.pd-counter-badge {
  position: absolute;
  right: 12px;
  bottom: 12px;
  z-index: 2;
  padding: 3px 12px;
  border-radius: 999px;
  background: rgba(43, 26, 18, 0.75);
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
}

.pd-thumbs {
  display: flex;
  gap: 10px;
  margin-top: 14px;
  padding: 4px;
  overflow-x: auto;
}

.pd-thumb {
  flex: 0 0 80px;
  width: 80px;
  height: 80px;
  padding: 0;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: 14px;
  background: var(--cream-2);
  cursor: pointer;
  transition: border-color 0.2s, transform 0.2s;
}

.pd-thumb:hover {
  transform: translateY(-2px);
}

.pd-thumb.active {
  border-color: var(--caramel-dark);
}

.pd-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* ----- Thông tin và lựa chọn ----- */
.pd-info {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.pd-cat {
  align-self: flex-start;
  padding: 4px 14px;
  border-radius: 999px;
  background: #f1dfcb;
  color: #6b3f1d;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.pd-name {
  margin: 0;
  font-family: var(--serif);
  font-size: clamp(28px, 3.6vw, 42px);
  font-weight: 900;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.pd-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 18px;
  color: var(--muted);
  font-size: 14px;
}

.pd-meta strong {
  color: var(--espresso);
}

.pd-meta-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.pd-price-box {
  padding: 16px 22px;
  border-radius: 18px;
  background: linear-gradient(135deg, #f6e6cf, #f1dfcb);
}

.pd-price {
  margin: 0;
  color: var(--caramel-dark);
  font-family: var(--serif);
  font-size: clamp(28px, 3.4vw, 38px);
  font-weight: 900;
}

.pd-short {
  margin: 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.65;
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.pd-option {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 10px 16px;
}

.pd-option-label {
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.pd-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pd-choice {
  position: relative;
}

.pd-choice input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.pd-choice span {
  display: block;
  min-width: 52px;
  padding: 9px 20px;
  border: 1.5px solid rgba(43, 26, 18, 0.22);
  border-radius: 999px;
  background: #fff;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}

.pd-choice:hover span {
  border-color: var(--caramel-dark);
}

.pd-choice input:checked + span {
  border-color: var(--espresso);
  background: var(--espresso);
  color: var(--cream);
}

.pd-choice input:focus-visible + span {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

.pd-qty-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}

.pd-qty {
  display: inline-flex;
  align-items: center;
  overflow: hidden;
  border: 1.5px solid rgba(43, 26, 18, 0.25);
  border-radius: 999px;
  background: #fff;
}

.pd-qty button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--espresso);
  cursor: pointer;
  transition: background 0.2s;
}

.pd-qty button:hover:not(:disabled) {
  background: var(--cream-2);
}

.pd-qty button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.pd-qty output {
  min-width: 52px;
  font-size: 16px;
  font-weight: 700;
  text-align: center;
}

.pd-stock {
  color: var(--muted);
  font-size: 13.5px;
}

.pd-subtotal {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
}

.pd-subtotal strong {
  color: var(--espresso);
  font-family: var(--serif);
  font-size: 20px;
}

.pd-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.pd-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 14px 28px;
  border: 2px solid var(--espresso);
  border-radius: 999px;
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s, transform 0.2s;
}

.pd-btn:hover:not(:disabled) {
  transform: translateY(-2px);
}

.pd-btn.cart {
  background: transparent;
  color: var(--espresso);
}

.pd-btn.cart:hover:not(:disabled) {
  background: var(--espresso);
  color: var(--cream);
}

.pd-btn.buy {
  background: var(--espresso);
  color: var(--cream);
}

.pd-btn.buy:hover:not(:disabled) {
  border-color: var(--caramel-dark);
  background: var(--caramel-dark);
}

.pd-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pd-fav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  padding: 0;
  border: 2px solid rgba(43, 26, 18, 0.25);
  border-radius: 50%;
  background: transparent;
  color: var(--espresso);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.pd-fav svg {
  width: 22px;
  height: 22px;
}

.pd-fav:hover,
.pd-fav.active {
  border-color: #c0392b;
  color: #c0392b;
}

.pd-fav.active svg {
  fill: currentColor;
}

/* ----- Mô tả, đánh giá, bình luận ----- */
.pd-section {
  margin-top: 24px;
  padding: 28px;
  border: 1px solid rgba(43, 26, 18, 0.07);
  border-radius: 28px;
  background: var(--milk);
  animation: pd-rise 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.15s backwards;
}

.pd-section h2 {
  margin: 0 0 18px;
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 900;
}

.pd-spec {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 10px 16px;
  margin: 0 0 18px;
}

.pd-spec dt {
  color: var(--muted);
  font-size: 14px;
}

.pd-spec dd {
  margin: 0;
  font-size: 14.5px;
  font-weight: 600;
}

.pd-desc {
  margin: 0;
  line-height: 1.75;
  white-space: pre-line;
}

.pd-stars {
  position: relative;
  display: inline-flex;
  vertical-align: middle;
}

.pd-stars-bg,
.pd-stars-fg {
  display: inline-flex;
}

.pd-stars-bg {
  color: #d9cfc4;
}

.pd-stars-fg {
  position: absolute;
  top: 0;
  left: 0;
  overflow: hidden;
  color: #f5a524;
  white-space: nowrap;
}

.pd-stars svg {
  flex-shrink: 0;
}

.pd-rv-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 28px;
  margin-bottom: 22px;
  padding: 18px 22px;
  border-radius: 20px;
  background: linear-gradient(135deg, #f6e6cf, #f1dfcb);
}

.pd-rv-score {
  color: var(--caramel-dark);
  font-family: var(--serif);
  font-size: 54px;
  font-weight: 900;
  line-height: 1;
}

.pd-rv-score small {
  color: var(--muted);
  font-size: 18px;
  font-weight: 700;
}

.pd-rv-count {
  margin: 4px 0 0;
  color: var(--muted);
  font-size: 14px;
}

.pd-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 20px;
  border: 1px solid rgba(43, 26, 18, 0.1);
  border-radius: 20px;
  background: #fff;
}

.pd-form-user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pd-form-user strong {
  display: block;
  font-size: 15px;
}

.pd-form-user small {
  color: var(--muted);
  font-size: 12.5px;
}

.pd-avatar .user-avatar {
  width: 46px;
  height: 46px;
  font-size: 19px;
}

.pd-pick {
  display: flex;
  align-items: center;
  gap: 4px;
}

.pd-pick-star {
  position: relative;
  display: flex;
  color: #d9cfc4;
  cursor: pointer;
  transition: color 0.15s, transform 0.15s;
}

.pd-pick-star.on {
  color: #f5a524;
}

.pd-pick-star:hover {
  transform: scale(1.15);
}

.pd-pick-star input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.pd-pick-star input:focus-visible + svg {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
  border-radius: 6px;
}

.pd-pick-text {
  margin-left: 12px;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
}

.pd-textarea {
  width: 100%;
  min-height: 104px;
  padding: 12px 16px;
  border: 1.5px solid rgba(43, 26, 18, 0.2);
  border-radius: 14px;
  outline: none;
  background: #fff;
  color: var(--espresso);
  font: inherit;
  font-size: 15px;
  line-height: 1.55;
  resize: vertical;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.pd-textarea:focus {
  border-color: var(--caramel);
  box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.2);
}

.pd-form-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}

.pd-form-hint {
  margin: 0;
  color: var(--muted);
  font-size: 12.5px;
}

.pd-form-error {
  margin: 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fbe3df;
  color: #8f2418;
  font-size: 14px;
}

.pd-post {
  padding: 11px 26px;
  border: none;
  border-radius: 999px;
  background: var(--espresso);
  color: var(--cream);
  font: inherit;
  font-size: 14.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
}

.pd-post:hover:not(:disabled) {
  background: var(--caramel-dark);
}

.pd-post:disabled {
  background: #8d8177;
  cursor: not-allowed;
}

.pd-reviews {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.pd-review {
  display: flex;
  gap: 14px;
  padding: 20px 0;
  border-bottom: 1px solid rgba(43, 26, 18, 0.08);
}

.pd-review:last-child {
  border-bottom: none;
}

.pd-review-body {
  min-width: 0;
}

.pd-review-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
}

.pd-review-name {
  font-weight: 700;
}

.pd-review-date {
  color: var(--muted);
  font-size: 12.5px;
}

.pd-review-text {
  margin: 8px 0 0;
  font-size: 15px;
  line-height: 1.65;
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.pd-more {
  display: block;
  margin: 8px auto 0;
  padding: 10px 24px;
  border: 1.5px solid rgba(43, 26, 18, 0.3);
  border-radius: 999px;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.pd-more:hover {
  background: var(--espresso);
  color: var(--cream);
}

.pd-related-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 20px;
}

.pd-status {
  margin: 0;
  padding: 72px 0;
  color: var(--muted);
  font-size: 15px;
  text-align: center;
}

.pd-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 72px 16px;
  color: var(--muted);
  text-align: center;
}

.pd-empty strong {
  color: var(--espresso);
  font-family: var(--serif);
  font-size: 24px;
}

.pd-chip-btn {
  padding: 10px 22px;
  border: 1.5px solid rgba(43, 26, 18, 0.3);
  border-radius: 999px;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
}

.pd-chip-btn:hover {
  background: var(--espresso);
  color: var(--cream);
}

.pd-toast {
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

.pd-bottom-space {
  height: 72px;
}

@keyframes pd-in {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes pd-rise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.home-page .pd-btn:focus-visible,
.home-page .pd-fav:focus-visible,
.home-page .pd-thumb:focus-visible,
.home-page .pd-nav-btn:focus-visible,
.home-page .pd-qty button:focus-visible,
.home-page .pd-post:focus-visible,
.home-page .pd-more:focus-visible,
.home-page .pd-chip-btn:focus-visible,
.home-page .pd-crumbs button:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

/* ===== Màn hình hẹp ===== */
@media (max-width: 1100px) {
  .pd-related-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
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

  .pd-main {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
}

@media (max-width: 700px) {
  .wrap {
    padding-inline: 16px;
  }

  .pd-main,
  .pd-section {
    padding: 18px;
  }

  .pd-option {
    grid-template-columns: minmax(0, 1fr);
    gap: 8px;
  }

  .pd-spec {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }

  .pd-spec dd {
    margin-bottom: 10px;
  }

  .pd-related-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .product-name {
    font-size: 16px;
  }

  .pd-btn {
    flex: 1;
    justify-content: center;
    padding-inline: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pd-main,
  .pd-section {
    animation: none;
  }

  .product-card,
  .product-image,
  .product-peek,
  .shop-mark svg,
  .pd-stage img,
  .pd-thumb,
  .pd-btn,
  .pd-pick-star {
    transition: none;
  }

  .pd-btn:hover:not(:disabled),
  .pd-thumb:hover,
  .pd-pick-star:hover {
    transform: none;
  }
}

/* ----- Lựa chọn còn thiếu ----- */
.pd-option.invalid .pd-option-label {
  color: #b3261e;
}

.pd-option.invalid .pd-choice span {
  border-color: #d9776e;
}

/* ----- Ảnh trong bình luận ----- */
.pd-file-input {
  display: none;
}

.pd-attach {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.pd-attach-item {
  position: relative;
  width: 84px;
  height: 84px;
}

.pd-attach-item img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 14px;
  object-fit: cover;
}

.pd-attach-item button {
  position: absolute;
  top: -8px;
  right: -8px;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #b3261e;
  color: #fff;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.pd-attach-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 84px;
  height: 84px;
  padding: 0;
  border: 1.5px dashed rgba(43, 26, 18, 0.35);
  border-radius: 14px;
  background: var(--milk);
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.2s, color 0.2s;
}

.pd-attach-add:hover:not(:disabled) {
  border-color: var(--caramel-dark);
  color: var(--caramel-dark);
}

.pd-attach-plus {
  font-size: 26px;
  font-weight: 400;
  line-height: 1;
}

.pd-review-images {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 12px;
}

.pd-review-img {
  width: 96px;
  height: 96px;
  padding: 0;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: 14px;
  background: var(--cream-2);
  cursor: zoom-in;
  transition: border-color 0.2s;
}

.pd-review-img:hover {
  border-color: var(--caramel);
}

.pd-review-img img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pd-viewer {
  position: fixed;
  inset: 0;
  z-index: 95;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(20, 12, 8, 0.86);
}

.pd-viewer img {
  max-width: min(900px, 100%);
  max-height: calc(100vh - 80px);
  border-radius: 14px;
  object-fit: contain;
}

.pd-viewer-close {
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

.home-page .pd-attach-add:focus-visible,
.home-page .pd-attach-item button:focus-visible,
.home-page .pd-review-img:focus-visible,
.home-page .pd-viewer-close:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

/* ----- Ô nhập số lượng ----- */
.pd-qty input {
  width: 92px;
  height: 42px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 16px;
  font-weight: 700;
  text-align: center;
}

.pd-qty input:focus {
  outline: none;
  background: var(--cream-2);
}

/* ----- Thích, không thích, trả lời ----- */
.pd-review-body {
  flex: 1;
}

.pd-reacts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.pd-react {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid rgba(43, 26, 18, 0.15);
  border-radius: 999px;
  background: #fff;
  color: var(--muted);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}

.pd-react:hover {
  border-color: var(--caramel);
  color: var(--caramel-dark);
}

.pd-react.like.active {
  border-color: #2f6f4f;
  background: #e4efe0;
  color: #1f4d37;
}

.pd-react.dislike.active {
  border-color: #b3261e;
  background: #fbe3df;
  color: #8f2418;
}

.pd-react.reply {
  border-color: transparent;
  background: transparent;
  color: var(--caramel-dark);
}

.pd-react.reply:hover {
  background: var(--cream-2);
}

.pd-replies {
  margin: 14px 0 6px;
  padding: 0 0 0 16px;
  border-left: 3px solid var(--cream-2);
  list-style: none;
}

.pd-reply {
  display: flex;
  gap: 10px;
  padding: 10px 0;
}

.pd-avatar.small .user-avatar {
  width: 34px;
  height: 34px;
  font-size: 14px;
}

.pd-mention {
  color: var(--caramel-dark);
}

.pd-reply-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.pd-reply-input {
  min-height: 72px;
}

.pd-reply-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.home-page .pd-react:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}
`;

/* ========== Trang chi tiết sản phẩm ========== */

type Reaction = "like" | "dislike";

interface Reply {
  id: number;
  userId: number;
  name: string;
  image?: string;
  text: string;
  createdAt: number;
  replyTo?: string; // tên người được trả lời
  likes: number;
  dislikes: number;
  myReaction: Reaction | null;
}

interface Review {
  id: number;
  userId: number;
  name: string;
  image?: string;
  rating: number;
  comment: string;
  images?: string[]; // ảnh người dùng đính kèm
  createdAt: number;
  likes: number;
  dislikes: number;
  myReaction: Reaction | null;
  replies: Reply[];
}

interface ReviewsResponse {
  count: number;
  average: number;
  reviews: Review[];
}

type ReviewSummary = { count: number; average: number };
type GalleryItem = { src: string; crop?: { x: number; y: number } };

const SIZES = ["S", "M", "L", "XL"];
const ICE_OPTIONS = ["Không đá", "Ít đá", "Nhiều đá"];
const RATING_TEXT = ["Rất tệ", "Tệ", "Bình thường", "Tốt", "Tuyệt vời"];
const MAX_COMMENT = 500;
const REVIEWS_PER_VIEW = 5;
const MAX_REVIEW_IMAGES = 3;

// Gọi API (kèm id người dùng để server biết ai đang bình luận)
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

// Thêm vào giỏ kèm lựa chọn size, lượng đá và số lượng (cùng sản phẩm, size, đá thì cộng dồn)
function addToCartWithOptions(product: Product, options: { size: string; ice: string; quantity: number }): number {
  const cart = readList<CartItem>("cart");
  const existing = cart.find((item) => item.id === product.id && item.size === options.size && item.ice === options.ice);

  if (existing) {
    existing.quantity += options.quantity;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      image: product.image,
      price: product.price,
      quantity: options.quantity,
      size: options.size,
      ice: options.ice,
    });
  }

  writeList("cart", cart);
  return cart.length;
}

// Thu nhỏ ảnh bình luận (tối đa 900px) và nén JPEG để gửi gọn lên server
function fileToReviewImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Vui lòng chọn tệp ảnh!"));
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

      let maxSide = 900;
      let quality = 0.8;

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

        if (data.length <= 190000) {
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

// Xem ảnh bình luận cỡ lớn: nhấn Esc hoặc bấm ra ngoài để đóng
function ImageViewer(props: { src: string; onClose: () => void }): React.ReactElement {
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
      className: "pd-viewer",
      role: "dialog",
      "aria-modal": true,
      "aria-label": "Ảnh bình luận",
      onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) {
          props.onClose();
        }
      },
    },
    h("img", { src: props.src, alt: "Ảnh trong bình luận" }),
    h("button", { ref: closeRef, className: "pd-viewer-close", type: "button", "aria-label": "Đóng ảnh", onClick: props.onClose }, "×")
  );
}

function summaryOf(reviews: Review[]): ReviewSummary {
  const count = reviews.length;
  const average = count ? Math.round((reviews.reduce((sum, item) => sum + item.rating, 0) / count) * 10) / 10 : 0;
  return { count, average };
}

function formatReviewDate(value: number): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return `${date.toLocaleDateString("vi-VN")} · ${date.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`;
}

// Danh sách ảnh: dùng trường images trong data.json nếu có. Chưa có ảnh phụ thì lấy các góc phóng to của ảnh chính làm ảnh "chi tiết"
function buildGallery(product: Product): GalleryItem[] {
  const extra = (product.images ?? []).filter((src) => src && src !== product.image);

  if (extra.length > 0) {
    return [product.image, ...extra].map((src) => ({ src }));
  }

  return [
    { src: product.image },
    { src: product.image, crop: { x: 25, y: 30 } },
    { src: product.image, crop: { x: 75, y: 35 } },
    { src: product.image, crop: { x: 50, y: 80 } },
  ];
}

const StarSvg = (size: number) =>
  h(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true },
    h("path", { d: "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" })
  );

const ChevronLeftIcon = () => icon(h("polyline", { key: 1, points: "15 18 9 12 15 6" }));
const ChevronRightIcon = () => icon(h("polyline", { key: 1, points: "9 18 15 12 9 6" }));
const MinusIcon = () => icon(h("line", { key: 1, x1: 5, y1: 12, x2: 19, y2: 12 }));
const PlusIcon = () => icon(h("line", { key: 1, x1: 12, y1: 5, x2: 12, y2: 19 }), h("line", { key: 2, x1: 5, y1: 12, x2: 19, y2: 12 }));

// Hàng 5 sao chỉ để xem (tô được cả số lẻ, ví dụ 4.5 sao)
function StarRow(props: { value: number; size?: number }): React.ReactElement {
  const size = props.size ?? 16;
  const row = () => [0, 1, 2, 3, 4].map((i) => h("span", { key: i, style: { display: "flex" } }, StarSvg(size)));

  return h(
    "span",
    { className: "pd-stars", role: "img", "aria-label": `${props.value} trên 5 sao` },
    h("span", { className: "pd-stars-bg", "aria-hidden": true }, ...row()),
    h("span", { className: "pd-stars-fg", "aria-hidden": true, style: { width: `${(props.value / 5) * 100}%` } }, ...row())
  );
}

// Chọn số sao đánh giá từ 1 đến 5 (rê chuột để xem trước, dùng được cả bằng bàn phím)
function StarPicker(props: { value: number; onChange: (value: number) => void }): React.ReactElement {
  const [hover, setHover] = useState<number>(0);
  const shown = hover || props.value;

  return h(
    "div",
    { className: "pd-pick", role: "radiogroup", "aria-label": "Chọn số sao đánh giá", onMouseLeave: () => setHover(0) },
    ...[1, 2, 3, 4, 5].map((n) =>
      h(
        "label",
        { key: n, className: n <= shown ? "pd-pick-star on" : "pd-pick-star", title: `${n} sao`, onMouseEnter: () => setHover(n) },
        h("input", { type: "radio", name: "pd-rating", value: n, checked: props.value === n, "aria-label": `${n} sao`, onChange: () => props.onChange(n) }),
        StarSvg(30)
      )
    ),
    h("span", { className: "pd-pick-text" }, shown ? `${shown} sao · ${RATING_TEXT[shown - 1]}` : "Chưa chọn")
  );
}

// Nhóm lựa chọn dạng nút tròn (chọn size, chọn lượng đá)
function ChoiceGroup(props: {
  label: string;
  name: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}): React.ReactElement {
  const { label, name, options, value, onChange, invalid } = props;

  return h(
    "div",
    { className: invalid ? "pd-option invalid" : "pd-option", role: "radiogroup", "aria-label": label, "aria-invalid": invalid ? true : undefined },
    h("span", { className: "pd-option-label" }, label),
    h(
      "div",
      { className: "pd-choices" },
      ...options.map((option) =>
        h(
          "label",
          { key: option, className: "pd-choice" },
          h("input", { type: "radio", name, value: option, checked: value === option, onChange: () => onChange(option) }),
          h("span", null, option)
        )
      )
    )
  );
}

// Thư viện ảnh: ảnh lớn (rê chuột để phóng to), nút trước / sau và dải ảnh nhỏ bên dưới
function Gallery(props: { product: Product }): React.ReactElement {
  const { product } = props;
  const items = buildGallery(product);
  const [index, setIndex] = useState<number>(0);
  const stageRef = useRef<HTMLDivElement>(null);

  const current = items[index];
  const go = (next: number) => setIndex((next + items.length) % items.length);

  const cropStyle = (item: GalleryItem): React.CSSProperties | undefined =>
    item.crop ? { transform: "scale(2.2)", transformOrigin: `${item.crop.x}% ${item.crop.y}%` } : undefined;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;

    if (!stage || e.pointerType !== "mouse") {
      return;
    }

    const rect = stage.getBoundingClientRect();
    stage.style.setProperty("--zx", `${((e.clientX - rect.left) / rect.width) * 100}%`);
    stage.style.setProperty("--zy", `${((e.clientY - rect.top) / rect.height) * 100}%`);
  };

  return h(
    "div",
    { className: "pd-gallery" },
    h(
      "div",
      { ref: stageRef, className: "pd-stage", onPointerMove: handleMove },
      h("img", {
        key: index,
        className: current.crop ? undefined : "zoomable",
        src: current.src,
        alt: product.name,
        style: cropStyle(current),
      }),
      items.length > 1
        ? h(
            React.Fragment,
            null,
            h("button", { className: "pd-nav-btn prev", type: "button", "aria-label": "Ảnh trước", onClick: () => go(index - 1) }, ChevronLeftIcon()),
            h("button", { className: "pd-nav-btn next", type: "button", "aria-label": "Ảnh sau", onClick: () => go(index + 1) }, ChevronRightIcon()),
            h("span", { className: "pd-counter-badge", "aria-hidden": true }, `${index + 1}/${items.length}`)
          )
        : null
    ),
    items.length > 1
      ? h(
          "div",
          { className: "pd-thumbs" },
          ...items.map((item, i) =>
            h(
              "button",
              {
                key: i,
                className: i === index ? "pd-thumb active" : "pd-thumb",
                type: "button",
                "aria-label": `Xem ảnh ${i + 1}`,
                "aria-current": i === index ? "true" : undefined,
                onClick: () => setIndex(i),
              },
              h("img", { src: item.src, alt: "", style: cropStyle(item) })
            )
          )
        )
      : null
  );
}

const ThumbIcon = (down: boolean) =>
  h(
    "svg",
    {
      width: 16,
      height: 16,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": true,
      style: down ? { transform: "rotate(180deg)" } : undefined,
    },
    h("path", { d: "M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" })
  );

// Hàng nút Thích, Không thích, Trả lời dưới mỗi bình luận và câu trả lời
function ReactionBar(props: {
  likes: number;
  dislikes: number;
  mine: Reaction | null;
  name: string;
  onReact: (type: Reaction) => void;
  onReply: () => void;
}): React.ReactElement {
  const { likes, dislikes, mine, name, onReact, onReply } = props;

  const button = (type: Reaction, count: number, label: string) =>
    h(
      "button",
      {
        className: mine === type ? `pd-react ${type} active` : `pd-react ${type}`,
        type: "button",
        title: label,
        "aria-label": `${label} bình luận của ${name}, ${count} lượt`,
        "aria-pressed": mine === type,
        onClick: () => onReact(type),
      },
      ThumbIcon(type === "dislike"),
      h("span", null, count)
    );

  return h(
    "div",
    { className: "pd-reacts" },
    button("like", likes, "Thích"),
    button("dislike", dislikes, "Không thích"),
    h("button", { className: "pd-react reply", type: "button", onClick: onReply }, "Trả lời")
  );
}

// Ô nhập câu trả lời
function ReplyForm(props: {
  replyingTo: string;
  onSend: (text: string) => Promise<void>;
  onCancel: () => void;
}): React.ReactElement {
  const { replyingTo, onSend, onCancel } = props;
  const [text, setText] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = text.trim();

    if (!value) {
      setError("Vui lòng nhập nội dung trả lời!");
      return;
    }

    setSending(true);
    setError("");

    try {
      await onSend(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
      setSending(false);
    }
  };

  return h(
    "form",
    { className: "pd-reply-form", noValidate: true, onSubmit: handleSubmit },
    h("textarea", {
      ref: inputRef,
      className: "pd-textarea pd-reply-input",
      value: text,
      maxLength: MAX_COMMENT,
      placeholder: `Trả lời ${replyingTo}...`,
      "aria-label": `Trả lời ${replyingTo}`,
      onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setText(e.target.value),
    }),
    error ? h("p", { className: "pd-form-error", role: "alert" }, error) : null,
    h(
      "div",
      { className: "pd-reply-actions" },
      h("button", { className: "pd-react reply", type: "button", onClick: onCancel }, "Hủy"),
      h("button", { className: "pd-post", type: "submit", disabled: sending }, sending ? "Đang gửi..." : "Gửi")
    )
  );
}

// Đánh giá sao + bình luận: form đăng (avatar, tên, chọn sao, ô nhập chữ, nút đăng) và danh sách bình luận
function ReviewsSection(props: {
  product: Product;
  user: StoredUser;
  onSummary: (summary: ReviewSummary) => void;
  onNotice: (text: string) => void;
}): React.ReactElement {
  const { product, user, onSummary, onNotice } = props;

  const [reviews, setReviews] = useState<Review[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [rating, setRating] = useState<number>(0);
  const [comment, setComment] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [posting, setPosting] = useState<boolean>(false);
  const [visible, setVisible] = useState<number>(REVIEWS_PER_VIEW);
  const [photos, setPhotos] = useState<string[]>([]);
  const [processing, setProcessing] = useState<boolean>(false);
  const [viewing, setViewing] = useState<string>("");
  const photoRef = useRef<HTMLInputElement>(null);

  // Đang trả lời ai, ở bình luận nào; các bình luận đã mở hết câu trả lời
  const [replyTarget, setReplyTarget] = useState<{ reviewId: number; userId: number; name: string } | null>(null);
  const [openThreads, setOpenThreads] = useState<number[]>([]);

  const replaceReview = (updated: Review) => {
    setReviews((list) => list.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleReact = async (reviewId: number, type: Reaction, replyId?: number) => {
    try {
      const result = await api<{ review: Review }>(`/api/products/${product.id}/reviews/${reviewId}/reaction`, {
        method: "POST",
        body: { type, replyId },
      });
      replaceReview(result.review);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
    }
  };

  const handleReply = async (text: string) => {
    if (!replyTarget) {
      return;
    }

    const { reviewId, userId } = replyTarget;
    const result = await api<{ review: Review }>(`/api/products/${product.id}/reviews/${reviewId}/replies`, {
      method: "POST",
      body: { text, replyToUserId: userId },
    });

    replaceReview(result.review);
    setOpenThreads((list) => [...list, reviewId]);
    setReplyTarget(null);
  };

  // Chọn ảnh từ máy (tối đa 3 ảnh cho một bình luận)
  const handlePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = Array.from(e.target.files ?? []);
    e.target.value = "";

    if (files.length === 0) {
      return;
    }

    const room = MAX_REVIEW_IMAGES - photos.length;
    setError(files.length > room ? `Mỗi bình luận chỉ đính kèm tối đa ${MAX_REVIEW_IMAGES} ảnh.` : "");
    setProcessing(true);

    try {
      const added: string[] = [];

      for (const file of files.slice(0, room)) {
        added.push(await fileToReviewImage(file));
      }

      setPhotos((current) => [...current, ...added].slice(0, MAX_REVIEW_IMAGES));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đọc được ảnh này!");
    } finally {
      setProcessing(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    api<ReviewsResponse>(`/api/products/${product.id}/reviews`, { signal: controller.signal })
      .then((result) => {
        setReviews(result.reviews);
        setState("ready");
        onSummary({ count: result.count, average: result.average });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setState("error");
      });

    return () => controller.abort();
  }, [product.id, onSummary]);

  const summary = summaryOf(reviews);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const text = comment.trim();

    if (rating === 0) {
      setError("Vui lòng chọn số sao đánh giá!");
      return;
    }

    if (!text) {
      setError("Vui lòng nhập nội dung bình luận!");
      return;
    }

    setPosting(true);

    try {
      const result = await api<{ review: Review }>(`/api/products/${product.id}/reviews`, {
        method: "POST",
        body: { rating, comment: text, images: photos },
      });

      const next = [result.review, ...reviews];
      setReviews(next);
      onSummary(summaryOf(next));
      setRating(0);
      setComment("");
      setPhotos([]);
      onNotice("Đã đăng bình luận của bạn.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối đến máy chủ!");
    } finally {
      setPosting(false);
    }
  };

  return h(
    "section",
    { className: "pd-section", "aria-labelledby": "pd-reviews-title" },
    h("h2", { id: "pd-reviews-title" }, "Đánh giá và bình luận"),

    // Điểm trung bình
    h(
      "div",
      { className: "pd-rv-summary" },
      summary.count > 0
        ? h(
            React.Fragment,
            null,
            h("div", { className: "pd-rv-score" }, summary.average.toFixed(1), h("small", null, " / 5")),
            h("div", null, StarRow({ value: summary.average, size: 22 }), h("p", { className: "pd-rv-count" }, `${summary.count} lượt đánh giá`))
          )
        : h("p", { className: "pd-rv-count" }, state === "loading" ? "Đang tải đánh giá..." : "Chưa có đánh giá nào. Hãy là người đầu tiên!")
    ),

    // Form đăng bình luận
    h(
      "form",
      { className: "pd-form", noValidate: true, onSubmit: handleSubmit },
      h(
        "div",
        { className: "pd-form-user" },
        h("span", { className: "pd-avatar" }, h(Avatar, { key: user.image ?? "none", name: user.name, image: user.image })),
        h("div", null, h("strong", null, user.name), h("small", null, "Chia sẻ cảm nhận của bạn về sản phẩm này"))
      ),
      h(StarPicker, { value: rating, onChange: setRating }),
      h("textarea", {
        className: "pd-textarea",
        value: comment,
        maxLength: MAX_COMMENT,
        placeholder: "Viết bình luận của bạn...",
        "aria-label": "Nội dung bình luận",
        onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => setComment(e.target.value),
      }),
      // Đính kèm ảnh
      h(
        "div",
        { className: "pd-attach" },
        h("input", { ref: photoRef, className: "pd-file-input", type: "file", accept: "image/*", multiple: true, tabIndex: -1, "aria-hidden": true, onChange: handlePhotos }),
        ...photos.map((photo, i) =>
          h(
            "span",
            { key: i, className: "pd-attach-item" },
            h("img", { src: photo, alt: `Ảnh đính kèm ${i + 1}` }),
            h("button", { type: "button", "aria-label": `Xóa ảnh ${i + 1}`, onClick: () => setPhotos((current) => current.filter((_, index) => index !== i)) }, "×")
          )
        ),
        photos.length < MAX_REVIEW_IMAGES
          ? h(
              "button",
              { className: "pd-attach-add", type: "button", disabled: processing, onClick: () => photoRef.current?.click() },
              h("span", { className: "pd-attach-plus", "aria-hidden": true }, "+"),
              processing ? "Đang xử lý..." : "Thêm ảnh"
            )
          : null,
        h("span", { className: "pd-form-hint" }, `${photos.length}/${MAX_REVIEW_IMAGES} ảnh`)
      ),
      error ? h("p", { className: "pd-form-error", role: "alert" }, error) : null,
      h(
        "div",
        { className: "pd-form-foot" },
        h("p", { className: "pd-form-hint" }, `${comment.length}/${MAX_COMMENT} ký tự`),
        h("button", { className: "pd-post", type: "submit", disabled: posting || processing }, posting ? "Đang đăng..." : "Đăng bình luận")
      )
    ),

    // Danh sách bình luận (mới nhất ở trên)
    state === "error"
      ? h("p", { className: "pd-form-error", role: "alert", style: { marginTop: 16 } }, "Không tải được bình luận. Vui lòng thử lại sau.")
      : null,
    reviews.length > 0
      ? h(
          "ul",
          { className: "pd-reviews" },
          ...reviews.slice(0, visible).map((review) =>
            h(
              "li",
              { key: review.id, className: "pd-review" },
              h("span", { className: "pd-avatar" }, h(Avatar, { key: review.image ?? "none", name: review.name, image: review.image })),
              h(
                "div",
                { className: "pd-review-body" },
                h(
                  "div",
                  { className: "pd-review-head" },
                  h("span", { className: "pd-review-name" }, review.name),
                  StarRow({ value: review.rating, size: 15 }),
                  h("span", { className: "pd-review-date" }, formatReviewDate(review.createdAt))
                ),
                h("p", { className: "pd-review-text" }, review.comment),
                review.images && review.images.length > 0
                  ? h(
                      "div",
                      { className: "pd-review-images" },
                      ...review.images.map((photo, i) =>
                        h(
                          "button",
                          { key: i, className: "pd-review-img", type: "button", "aria-label": `Xem ảnh ${i + 1} của ${review.name}`, onClick: () => setViewing(photo) },
                          h("img", { src: photo, alt: "", loading: "lazy" })
                        )
                      )
                    )
                  : null,
                h(ReactionBar, {
                  likes: review.likes,
                  dislikes: review.dislikes,
                  mine: review.myReaction,
                  name: review.name,
                  onReact: (type: Reaction) => handleReact(review.id, type),
                  onReply: () => setReplyTarget({ reviewId: review.id, userId: review.userId, name: review.name }),
                }),

                // Các câu trả lời (hiện 3 câu đầu, bấm để xem hết)
                review.replies.length > 0
                  ? h(
                      "ul",
                      { className: "pd-replies" },
                      ...(openThreads.includes(review.id) ? review.replies : review.replies.slice(0, 3)).map((reply) =>
                        h(
                          "li",
                          { key: reply.id, className: "pd-reply" },
                          h("span", { className: "pd-avatar small" }, h(Avatar, { key: reply.image ?? "none", name: reply.name, image: reply.image })),
                          h(
                            "div",
                            { className: "pd-review-body" },
                            h(
                              "div",
                              { className: "pd-review-head" },
                              h("span", { className: "pd-review-name" }, reply.name),
                              h("span", { className: "pd-review-date" }, formatReviewDate(reply.createdAt))
                            ),
                            h("p", { className: "pd-review-text" }, reply.replyTo ? h("strong", { className: "pd-mention" }, `@${reply.replyTo} `) : null, reply.text),
                            h(ReactionBar, {
                              likes: reply.likes,
                              dislikes: reply.dislikes,
                              mine: reply.myReaction,
                              name: reply.name,
                              onReact: (type: Reaction) => handleReact(review.id, type, reply.id),
                              onReply: () => setReplyTarget({ reviewId: review.id, userId: reply.userId, name: reply.name }),
                            })
                          )
                        )
                      )
                    )
                  : null,
                review.replies.length > 3 && !openThreads.includes(review.id)
                  ? h("button", { className: "pd-react reply", type: "button", onClick: () => setOpenThreads((list) => [...list, review.id]) }, `Xem thêm ${review.replies.length - 3} câu trả lời`)
                  : null,
                replyTarget && replyTarget.reviewId === review.id
                  ? h(ReplyForm, { key: replyTarget.userId, replyingTo: replyTarget.name, onSend: handleReply, onCancel: () => setReplyTarget(null) })
                  : null
              )
            )
          )
        )
      : null,
    reviews.length > visible
      ? h("button", { className: "pd-more", type: "button", onClick: () => setVisible((count) => count + REVIEWS_PER_VIEW) }, `Xem thêm bình luận (${reviews.length - visible})`)
      : null,
    viewing ? h(ImageViewer, { src: viewing, onClose: () => setViewing("") }) : null
  );
}

// Nội dung chi tiết của một sản phẩm (đổi sản phẩm thì tạo lại để các lựa chọn về mặc định)
function DetailBody(props: {
  product: Product;
  products: Product[];
  user: StoredUser;
  favoriteIds: number[];
  onToggleFavorite: (product: Product) => void;
  onCartChange: (count: number) => void;
  onNotice: (text: string) => void;
}): React.ReactElement {
  const { product, products, user, favoriteIds, onToggleFavorite, onCartChange, onNotice } = props;
  const navigate = useNavigate();

  // Để trống, người dùng tự chọn kích cỡ và lượng đá
  const [size, setSize] = useState<string>("");
  const [ice, setIce] = useState<string>("");
  const [optionError, setOptionError] = useState<boolean>(false); // đã bấm mua khi chưa chọn đủ
  // Ô số lượng cho phép gõ trực tiếp nên lưu dạng chữ; rỗng hoặc 0 được tính là 1
  const [quantityText, setQuantityText] = useState<string>("1");
  const quantity = Math.max(1, Number(quantityText) || 1);
  const [summary, setSummary] = useState<ReviewSummary>({ count: 0, average: 0 });

  const soldOut = product.quantity <= 0;
  const isFavorite = favoriteIds.includes(product.id);
  const description = (product.description ?? "").trim();

  const related = products
    .filter((item) => item.id !== product.id && item.category.trim().toLowerCase() === product.category.trim().toLowerCase())
    .slice(0, 5);

  // Những lựa chọn còn thiếu, ví dụ "kích cỡ và lượng đá"
  const missing = [size ? "" : "kích cỡ", ice ? "" : "lượng đá"].filter(Boolean).join(" và ");

  const handleAdd = () => {
    if (missing) {
      setOptionError(true);
      return;
    }

    onCartChange(addToCartWithOptions(product, { size, ice, quantity }));
    onNotice(`Đã thêm ${quantity} × ${product.name} (size ${size}, ${ice}) vào giỏ hàng.`);
  };

  const handleBuy = () => {
    if (missing) {
      setOptionError(true);
      return;
    }

    onCartChange(addToCartWithOptions(product, { size, ice, quantity }));
    navigate("/cart");
  };

  return h(
    React.Fragment,
    null,

    // Đường dẫn trang
    h(
      "nav",
      { className: "pd-crumbs", "aria-label": "Đường dẫn" },
      h("button", { type: "button", onClick: () => navigate("/home") }, "Trang chủ"),
      h("span", { "aria-hidden": true }, "›"),
      h("button", { type: "button", onClick: () => navigate("/product") }, "Sản phẩm"),
      h("span", { "aria-hidden": true }, "›"),
      h("span", null, product.category),
      h("span", { "aria-hidden": true }, "›"),
      h("span", { "aria-current": "page" }, product.name)
    ),

    // Khối chính: ảnh bên trái, thông tin và lựa chọn bên phải
    h(
      "section",
      { className: "pd-main", "aria-labelledby": "pd-name" },
      h(Gallery, { product }),
      h(
        "div",
        { className: "pd-info" },
        h("span", { className: "pd-cat" }, product.category),
        h("h1", { id: "pd-name", className: "pd-name" }, product.name),
        h(
          "div",
          { className: "pd-meta" },
          summary.count > 0
            ? h("span", { className: "pd-meta-item" }, h("strong", null, summary.average.toFixed(1)), StarRow({ value: summary.average }), `${summary.count} đánh giá`)
            : h("span", null, "Chưa có đánh giá"),
          soldOut ? h("span", null, "Hết hàng") : null
        ),
        h("div", { className: "pd-price-box" }, h("p", { className: "pd-price" }, formatVND(product.price))),
        description ? h("p", { className: "pd-short" }, description) : null,

        // Các lựa chọn: size, lượng đá, số lượng
        h(ChoiceGroup, { label: "Kích cỡ", name: "pd-size", options: SIZES, value: size, onChange: setSize, invalid: optionError && !size }),
        h(ChoiceGroup, { label: "Lượng đá", name: "pd-ice", options: ICE_OPTIONS, value: ice, onChange: setIce, invalid: optionError && !ice }),
        h(
          "div",
          { className: "pd-option" },
          h("span", { className: "pd-option-label" }, "Số lượng"),
          h(
            "div",
            { className: "pd-qty-wrap" },
            h(
              "div",
              { className: "pd-qty", role: "group", "aria-label": "Chọn số lượng" },
              h(
                "button",
                { type: "button", "aria-label": "Giảm số lượng", disabled: soldOut || quantity <= 1, onClick: () => setQuantityText(String(Math.max(1, quantity - 1))) },
                MinusIcon()
              ),
              h("input", {
                type: "text",
                inputMode: "numeric",
                autoComplete: "off",
                "aria-label": "Số lượng",
                maxLength: 9,
                disabled: soldOut,
                value: soldOut ? "0" : quantityText,
                onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.target.select(),
                // Chỉ nhận chữ số
                onChange: (e: React.ChangeEvent<HTMLInputElement>) => setQuantityText(e.target.value.replace(/\D/g, "")),
                // Rời ô mà để trống hoặc 0 thì trả về 1
                onBlur: () => setQuantityText(String(quantity)),
                onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                },
              }),
              h(
                "button",
                { type: "button", "aria-label": "Tăng số lượng", disabled: soldOut, onClick: () => setQuantityText(String(Math.min(999999999, quantity + 1))) },
                PlusIcon()
              )
            )
          )
        ),
        soldOut ? null : h("p", { className: "pd-subtotal" }, "Tạm tính: ", h("strong", null, formatVND(product.price * quantity))),

        optionError && missing
          ? h("p", { className: "pd-form-error", role: "alert" }, `Vui lòng chọn ${missing} trước khi đặt món.`)
          : null,

        // Nút Thêm vào giỏ hàng, Mua ngay, Yêu thích
        h(
          "div",
          { className: "pd-actions" },
          h("button", { className: "pd-btn cart", type: "button", disabled: soldOut, onClick: handleAdd }, CartIcon(), "Thêm vào giỏ hàng"),
          h("button", { className: "pd-btn buy", type: "button", disabled: soldOut, onClick: handleBuy }, "Mua ngay"),
          h(
            "button",
            {
              className: isFavorite ? "pd-fav active" : "pd-fav",
              type: "button",
              title: isFavorite ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích",
              "aria-label": isFavorite ? "Bỏ khỏi yêu thích" : "Thêm vào yêu thích",
              "aria-pressed": isFavorite,
              onClick: () => onToggleFavorite(product),
            },
            HeartIcon()
          )
        )
      )
    ),

    // Mô tả sản phẩm
    h(
      "section",
      { className: "pd-section", "aria-labelledby": "pd-desc-title" },
      h("h2", { id: "pd-desc-title" }, "Mô tả sản phẩm"),
      h(
        "dl",
        { className: "pd-spec" },
        h("dt", null, "Danh mục"),
        h("dd", null, product.category),
        h("dt", null, "Kích cỡ"),
        h("dd", null, SIZES.join(" · "))
      ),
      h("p", { className: "pd-desc" }, description || "Sản phẩm chưa có mô tả.")
    ),

    // Đánh giá và bình luận
    h(ReviewsSection, { product, user, onSummary: setSummary, onNotice }),

    // Sản phẩm cùng danh mục
    related.length > 0
      ? h(
          "section",
          { className: "pd-section", "aria-labelledby": "pd-related-title" },
          h("h2", { id: "pd-related-title" }, "Có thể bạn cũng thích"),
          h(
            "div",
            { className: "pd-related-grid" },
            ...related.map((item, index) =>
              h(ProductCard, {
                key: item.id,
                index,
                product: item,
                isFavorite: favoriteIds.includes(item.id),
                onProtectedClick: () => undefined,
                onAddToCart: (p: Product) => onCartChange(addToCartStorage(p)),
                onBuy: (p: Product) => {
                  onCartChange(addToCartStorage(p));
                  navigate("/cart");
                },
                onToggleFavorite,
              })
            )
          )
        )
      : null
  );
}

export default function ProductDetailsPage(): React.ReactElement | null {
  const navigate = useNavigate();
  const { id } = useParams();
  const productId = Number(id);

  const user = useMemo(getStoredUser, []);
  const [keyword, setKeyword] = useState<string>("");
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [cartCount, setCartCount] = useState<number>(getCartCount);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => readList<number>("wishlist"));
  const [notice, setNotice] = useState<string>("");
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);

  // Chưa đăng nhập thì về trang login
  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    }
  }, [user, navigate]);

  // Mở sản phẩm khác thì cuộn lên đầu trang
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [productId]);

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

  // Thông báo nhỏ tự tắt sau 3,5 giây
  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Lấy danh sách sản phẩm (để tìm sản phẩm đang xem, gợi ý tìm kiếm và sản phẩm liên quan)
  useEffect(() => {
    const controller = new AbortController();

    const loadProducts = async () => {
      try {
        const response = await fetch(`${API_URL}/api/products`, { signal: controller.signal });

        if (!response.ok) {
          throw new Error("Không thể tải thông tin sản phẩm!");
        }

        setProducts(await response.json());
        setIsLoading(false);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!");
        setIsLoading(false);
      }
    };

    loadProducts();
    return () => controller.abort();
  }, []);

  const product = products.find((item) => item.id === productId);

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = keyword.trim();
    navigate(q ? `/product?search=${encodeURIComponent(q)}` : "/product");
  };

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  const handleToggleFavorite = (target: Product) => {
    const next = favoriteIds.includes(target.id) ? favoriteIds.filter((favId) => favId !== target.id) : [...favoriteIds, target.id];

    setFavoriteIds(next);
    writeList("wishlist", next);
  };

  if (!user) {
    return null;
  }

  let content: React.ReactNode;

  if (isLoading) {
    content = h("p", { className: "pd-status" }, "Đang tải sản phẩm...");
  } else if (errorMessage) {
    content = h("p", { className: "pd-status", role: "alert", style: { color: "#b3261e" } }, errorMessage);
  } else if (!product) {
    content = h(
      "div",
      { className: "pd-empty" },
      h("strong", null, "Không tìm thấy sản phẩm"),
      h("p", { style: { margin: 0 } }, "Sản phẩm này không tồn tại hoặc đã bị xóa."),
      h("button", { className: "pd-chip-btn", type: "button", onClick: () => navigate("/product") }, "Xem tất cả sản phẩm")
    );
  } else {
    content = h(DetailBody, {
      key: product.id,
      product,
      products,
      user,
      favoriteIds,
      onToggleFavorite: handleToggleFavorite,
      onCartChange: setCartCount,
      onNotice: setNotice,
    });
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
        productsReady: !isLoading,
        onKeywordChange: setKeyword,
        onSearch: handleSearch,
        onPickProduct: (picked: Product) => navigate(`/product/${picked.id}`),
        onProtectedClick: () => undefined,
        onGoHome: () => navigate("/home"),
        onGoCart: () => navigate("/cart"),
        onUserClick: () => navigate("/profile"),
        onLogout: () => setShowLogoutConfirm(true),
      }),

      h("main", { className: "home-main" }, h("div", { className: "wrap" }, content, h("div", { className: "pd-bottom-space" }))),

      h(Footer, { onGoHome: () => navigate("/home") }),

      // Thông báo nhỏ (đã thêm vào giỏ hàng, đã đăng bình luận)
      notice ? h("div", { className: "pd-toast", role: "status" }, notice) : null,

      // Thông báo xác nhận đăng xuất
      showLogoutConfirm ? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) }) : null
    )
  );
}