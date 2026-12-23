import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { NotificationBell } from "./notificationBell";

const h = React.createElement;

const API_URL = "http://localhost:3000";
const PAGE_SIZE = 20; // mỗi trang hiển thị 20 sản phẩm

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
/* ===== Trang Sản phẩm ===== */
.pg-banner {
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
  animation: pg-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.pg-banner-ghost {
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

.pg-banner-copy {
  position: relative;
  z-index: 1;
}

.pg-eyebrow {
  color: #e0b98f;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.pg-title {
  margin: 10px 0 10px;
  color: #fff;
  font-family: var(--serif);
  font-size: clamp(34px, 5.4vw, 60px);
  font-weight: 900;
  line-height: 1.05;
}

.pg-sub {
  max-width: 460px;
  margin: 0;
  color: rgba(251, 245, 236, 0.82);
  font-size: 15px;
  line-height: 1.6;
}

.pg-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 32px;
  margin-top: 20px;
  padding: 18px 24px;
  border: 1px solid rgba(43, 26, 18, 0.07);
  border-radius: 22px;
  background: var(--milk);
  box-shadow: 0 10px 30px -20px rgba(43, 26, 18, 0.4);
  animation: pg-rise 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.15s backwards;
}

.pg-count {
  margin: 0;
  font-size: 15px;
  color: var(--muted);
}

.pg-count strong {
  color: var(--espresso);
  font-family: var(--serif);
  font-size: 22px;
}

.pg-sorts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 28px;
}

.pg-sort-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.pg-sort-label {
  margin-right: 2px;
  color: var(--muted);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.pg-chip {
  padding: 8px 16px;
  border: 1.5px solid rgba(43, 26, 18, 0.2);
  border-radius: 999px;
  background: #fff;
  color: var(--espresso);
  font: inherit;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}

.pg-chip:hover:not([aria-pressed='true']) {
  border-color: var(--caramel-dark);
  color: var(--caramel-dark);
}

.pg-chip[aria-pressed='true'] {
  border-color: var(--espresso);
  background: var(--espresso);
  color: var(--cream);
}

.pg-chip.reset {
  border-style: dashed;
  background: transparent;
}

.pg-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 20px;
  margin-top: 24px;
  scroll-margin-top: 110px;
}

.pg-grid .product-card {
  animation: pg-card-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) backwards;
  animation-delay: calc(var(--i, 0) * 0.04s);
}

.pg-pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 20px;
  margin-top: 36px;
}

.pg-range {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
}

.pg-pages {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.pg-page-btn {
  min-width: 42px;
  height: 42px;
  padding: 0 14px;
  border: 1.5px solid rgba(43, 26, 18, 0.2);
  border-radius: 12px;
  background: #fff;
  color: var(--espresso);
  font: inherit;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
}

.pg-page-btn:hover:not(:disabled):not([aria-current]) {
  border-color: var(--caramel-dark);
  color: var(--caramel-dark);
}

.pg-page-btn[aria-current='page'] {
  border-color: var(--espresso);
  background: var(--espresso);
  color: var(--cream);
  cursor: default;
}

.pg-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.pg-dots {
  padding: 0 4px;
  color: var(--muted);
}

.pg-status {
  margin: 0;
  padding: 72px 0;
  color: var(--muted);
  font-size: 15px;
  text-align: center;
}

.pg-error {
  color: #b3261e;
}

.pg-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 72px 16px;
  color: var(--muted);
  text-align: center;
}

.pg-empty strong {
  color: var(--espresso);
  font-family: var(--serif);
  font-size: 24px;
}

.pg-empty p {
  margin: 0;
}

.pg-bottom-space {
  height: 72px;
}

@keyframes pg-in {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes pg-rise {
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes pg-card-in {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.home-page .pg-chip:focus-visible,
.home-page .pg-page-btn:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

/* ===== Màn hình hẹp ===== */
@media (max-width: 1100px) {
  .pg-grid {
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

  .pg-banner {
    padding: 32px 24px;
  }
}

@media (max-width: 700px) {
  .wrap {
    padding-inline: 16px;
  }

  .pg-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .product-name {
    font-size: 16px;
  }

  .pg-toolbar {
    padding: 16px;
  }

  .pg-pagination {
    justify-content: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pg-banner,
  .pg-toolbar,
  .pg-grid .product-card {
    animation: none;
  }

  .product-card,
  .product-image,
  .product-peek,
  .shop-mark svg {
    transition: none;
  }
}

.pg-sort-note {
  margin: 14px 0 0;
  color: var(--muted);
  font-size: 13.5px;
  text-align: right;
}
`;

/* ========== Trang Sản phẩm ========== */

type SortField = "price" | "name";
type SortDirection = "asc" | "desc";
type SortState = Record<SortField, SortDirection | "">;

const NO_SORT: SortState = { price: "", name: "" };

// Hai nhóm lọc dùng được cùng lúc: mỗi nhóm chọn tối đa một chiều
const SORT_GROUPS: { field: SortField; label: string; options: { direction: SortDirection; label: string }[] }[] = [
  {
    field: "price",
    label: "Giá",
    options: [
      { direction: "asc", label: "Thấp → cao" },
      { direction: "desc", label: "Cao → thấp" },
    ],
  },
  {
    field: "name",
    label: "Tên",
    options: [
      { direction: "asc", label: "A → Z" },
      { direction: "desc", label: "Z → A" },
    ],
  },
];

// Danh sách số trang cần hiện: luôn có trang đầu, trang cuối và các trang kề trang hiện tại, "…" cho đoạn bị ẩn
function getPageList(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const wanted = [1, total, current - 1, current, current + 1].filter((page) => page >= 1 && page <= total);
  const sorted = Array.from(new Set(wanted)).sort((a, b) => a - b);
  const result: (number | "…")[] = [];

  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) {
      result.push("…");
    }
    result.push(page);
  });

  return result;
}

export default function ProductPage(): React.ReactElement | null {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get("search")?.trim() ?? "";

  const user = useMemo(getStoredUser, []);
  const [keyword, setKeyword] = useState<string>(searchQuery);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [cartCount, setCartCount] = useState<number>(getCartCount);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(() => readList<number>("wishlist"));
  const [sort, setSort] = useState<SortState>(NO_SORT);
  const [page, setPage] = useState<number>(1);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
  const gridRef = useRef<HTMLDivElement>(null);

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

  // Lấy toàn bộ sản phẩm từ server (data.json)
  useEffect(() => {
    const controller = new AbortController();

    const loadProducts = async () => {
      try {
        const response = await fetch(`${API_URL}/api/products`, { signal: controller.signal });

        if (!response.ok) {
          throw new Error("Không thể tải danh sách sản phẩm!");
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

  // Từ khóa tìm kiếm đổi thì về trang 1
  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  // Lọc theo từ khóa (nếu có) rồi sắp xếp theo giá hoặc theo tên (A–Z có dấu tiếng Việt)
  const sorted = useMemo(() => {
    const query = normalizeText(searchQuery);
    const list = query ? products.filter((p) => normalizeText(p.name).includes(query)) : [...products];

    // Xếp theo giá trước; các món cùng giá xếp tiếp theo tên. Chỉ chọn một nhóm thì chỉ xếp theo nhóm đó
    return list.sort((a, b) => {
      if (sort.price) {
        const byPrice = a.price - b.price;

        if (byPrice !== 0) {
          return sort.price === "asc" ? byPrice : -byPrice;
        }
      }

      if (sort.name) {
        const byName = a.name.localeCompare(b.name, "vi");
        return sort.name === "asc" ? byName : -byName;
      }

      return 0;
    });
  }, [products, searchQuery, sort]);

  // Phân trang: mỗi trang 20 sản phẩm
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = sorted.slice(start, start + PAGE_SIZE);

  const goToPage = (next: number) => {
    setPage(next);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    gridRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  // Bấm lại kiểu đang chọn thì bỏ lọc; đổi kiểu lọc thì về trang 1
  // Chọn / bỏ chọn một chiều trong nhóm Giá hoặc Tên, nhóm còn lại giữ nguyên
  const handleSort = (field: SortField, direction: SortDirection) => {
    setSort((current) => ({ ...current, [field]: current[field] === direction ? "" : direction }));
    setPage(1);
  };

  const clearSort = () => {
    setSort(NO_SORT);
    setPage(1);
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

  const handleAddToCart = (product: Product) => {
    setCartCount(addToCartStorage(product));
  };

  const handleBuy = (product: Product) => {
    setCartCount(addToCartStorage(product));
    navigate("/cart");
  };

  const handleToggleFavorite = (product: Product) => {
    const next = favoriteIds.includes(product.id)
      ? favoriteIds.filter((id) => id !== product.id)
      : [...favoriteIds, product.id];

    setFavoriteIds(next);
    writeList("wishlist", next);
  };

  if (!user) {
    return null;
  }

  let content: React.ReactNode;

  if (isLoading) {
    content = h("p", { className: "pg-status" }, "Đang tải sản phẩm...");
  } else if (errorMessage) {
    content = h("p", { className: "pg-status pg-error", role: "alert" }, errorMessage);
  } else if (total === 0) {
    content = h(
      "div",
      { className: "pg-empty" },
      h("strong", null, "Không tìm thấy sản phẩm"),
      h("p", null, searchQuery ? `Không có sản phẩm nào khớp với “${searchQuery}”.` : "Hiện chưa có sản phẩm nào."),
      searchQuery ? h("button", { className: "pg-chip", type: "button", onClick: () => navigate("/product") }, "Xem tất cả sản phẩm") : null
    );
  } else {
    content = h(
      React.Fragment,
      null,

      // Lưới sản phẩm của trang hiện tại (đổi key để các thẻ chạy lại hiệu ứng khi chuyển trang hoặc đổi cách sắp xếp)
      h(
        "div",
        { ref: gridRef, key: `${currentPage}-${sort.price}-${sort.name}-${searchQuery}`, className: "pg-grid" },
        ...pageItems.map((product, index) =>
          h(ProductCard, {
            key: product.id,
            index,
            product,
            isFavorite: favoriteIds.includes(product.id),
            onProtectedClick: () => undefined,
            onAddToCart: handleAddToCart,
            onBuy: handleBuy,
            onToggleFavorite: handleToggleFavorite,
          })
        )
      ),

      // Phân trang
      h(
        "nav",
        { className: "pg-pagination", "aria-label": "Phân trang sản phẩm" },
        h("p", { className: "pg-range" }, `Hiển thị ${start + 1}–${Math.min(start + PAGE_SIZE, total)} trên ${total} sản phẩm`),
        totalPages > 1
          ? h(
              "div",
              { className: "pg-pages" },
              h("button", { className: "pg-page-btn", type: "button", disabled: currentPage === 1, onClick: () => goToPage(currentPage - 1) }, "Trước"),
              ...getPageList(currentPage, totalPages).map((item, index) =>
                item === "…"
                  ? h("span", { key: `dots-${index}`, className: "pg-dots", "aria-hidden": true }, "…")
                  : h(
                      "button",
                      {
                        key: item,
                        className: "pg-page-btn",
                        type: "button",
                        "aria-label": `Trang ${item}`,
                        "aria-current": item === currentPage ? "page" : undefined,
                        onClick: () => goToPage(item),
                      },
                      item
                    )
              ),
              h("button", { className: "pg-page-btn", type: "button", disabled: currentPage === totalPages, onClick: () => goToPage(currentPage + 1) }, "Sau")
            )
          : null
      )
    );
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
        onPickProduct: (product: Product) => navigate(`/product/${product.id}`),
        onProtectedClick: () => undefined,
        onGoHome: () => navigate("/home"),
        onGoCart: () => navigate("/cart"),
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
            { className: "pg-banner", "aria-labelledby": "pg-title" },
            h("span", { className: "pg-banner-ghost", "aria-hidden": true }, "Menu"),
            h(
              "div",
              { className: "pg-banner-copy" },
              h("span", { className: "pg-eyebrow" }, "Thực đơn Eyyo"),
              h("h1", { id: "pg-title", className: "pg-title" }, "Tất cả sản phẩm"),
              h("p", { className: "pg-sub" }, "Chọn thức uống bạn thích, sắp xếp theo giá hoặc theo tên để tìm cho nhanh.")
            )
          ),

          // Thanh lọc: theo giá và theo bảng chữ cái
          h(
            "section",
            { className: "pg-toolbar", "aria-label": "Lọc sản phẩm" },
            h(
              "p",
              { className: "pg-count" },
              isLoading || errorMessage ? "Sản phẩm" : h(React.Fragment, null, h("strong", null, total), ` sản phẩm${searchQuery ? ` cho “${searchQuery}”` : ""}`)
            ),
            h(
              "div",
              { className: "pg-sorts" },
              ...SORT_GROUPS.map((group) =>
                h(
                  "div",
                  { key: group.field, className: "pg-sort-group", role: "group", "aria-label": `Sắp xếp theo ${group.label.toLowerCase()}` },
                  h("span", { className: "pg-sort-label" }, group.label),
                  ...group.options.map((option) =>
                    h(
                      "button",
                      {
                        key: option.direction,
                        className: "pg-chip",
                        type: "button",
                        "aria-pressed": sort[group.field] === option.direction,
                        onClick: () => handleSort(group.field, option.direction),
                      },
                      option.label
                    )
                  )
                )
              ),
              sort.price || sort.name ? h("button", { className: "pg-chip reset", type: "button", onClick: clearSort }, "Bỏ lọc") : null
            )
          ),

          // Giải thích thứ tự khi chọn cả hai kiểu lọc
          sort.price && sort.name
            ? h("p", { className: "pg-sort-note", role: "status" }, "Đang xếp theo giá trước, các món cùng giá được xếp tiếp theo tên.")
            : null,

          content,
          h("div", { className: "pg-bottom-space" })
        )
      ),

      h(Footer, { onGoHome: () => navigate("/home") }),

      // Thông báo xác nhận đăng xuất (Có: về /login, Không: ở lại trang)
      showLogoutConfirm ? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) }) : null
    )
  );
}