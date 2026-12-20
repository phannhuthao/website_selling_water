import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { NotificationBell } from "../user/notificationBell";

const h = React.createElement;

// Các mục điều hướng nằm bên trái thanh tìm kiếm
const NAV_ITEMS = [
	{ to: "/product", label: "Sản Phẩm" },
	{ to: "/contact", label: "Liên Hệ" },
	{ to: "/menu", label: "Thực Đơn" },
];

interface ChatMessage {
	id: number;
	sender: "bot" | "user";
	text: string;
}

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

const API_URL = "http://localhost:3000";
const MAX_SLIDES = 5; // số slide tối đa của banner
 // mỗi hàng tối đa 5 sản phẩm
const MAX_PER_CATEGORY = 5;

// Các hàng sản phẩm hiển thị trên trang Home (key so khớp với trường category trong data.json)
const CATEGORIES = [
	{ key: "coffee", title: "Coffee", eyebrow: "Danh mục 01", blurb: "Đậm đà, thơm nồng, tỉnh táo cho cả ngày dài." },
	{ key: "tea", title: "Tea", eyebrow: "Danh mục 02", blurb: "Thanh mát, dịu nhẹ, thư giãn giữa những giờ bận rộn." },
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

const CloseIcon = () =>
	icon(
		h("line", { key: 1, x1: 18, y1: 6, x2: 6, y2: 18 }),
		h("line", { key: 2, x1: 6, y1: 6, x2: 18, y2: 18 })
	);

const SendIcon = () =>
	icon(
		h("line", { key: 1, x1: 22, y1: 2, x2: 11, y2: 13 }),
		h("polygon", { key: 2, points: "22 2 15 22 11 13 2 9 22 2" })
	);

const ArrowRightIcon = () =>
	icon(
		h("line", { key: 1, x1: 5, y1: 12, x2: 19, y2: 12 }),
		h("polyline", { key: 2, points: "12 5 19 12 12 19" })
	);

const ChevronLeftIcon = () => icon(h("polyline", { key: 1, points: "15 18 9 12 15 6" }));

const ChevronRightIcon = () => icon(h("polyline", { key: 1, points: "9 18 15 12 9 6" }));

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

.login-notice {
  position: fixed;
  top: 16px;
  left: 50%;
  z-index: 90;
  display: grid;
  gap: 2px;
  max-width: calc(100vw - 32px);
  padding: 14px 22px;
  border-left: 5px solid var(--caramel);
  border-radius: 12px;
  background: var(--espresso);
  color: var(--cream);
  box-shadow: 0 10px 30px rgba(43, 26, 18, 0.4);
  transform: translateX(-50%);
  animation: confirm-drop 0.25s ease-out;
}

.login-notice strong {
  font-size: 15px;
}

.login-notice span {
  color: rgba(251, 245, 236, 0.75);
  font-size: 13px;
}

@media (prefers-reduced-motion: reduce) {
  .search-panel,
  .login-notice {
	animation: none;
  }
}

/* ===== Hero ===== */
.rise {
  opacity: 0;
  transform: translateY(18px);
  animation: rise 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  animation-delay: calc(var(--base, 0s) + var(--d, 0s));
}

@keyframes rise {
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hero {
  position: relative;
  overflow: hidden;
  padding: 36px 0 64px;
  background:
    radial-gradient(900px 520px at 88% 18%, rgba(201, 129, 74, 0.24), transparent 62%),
    radial-gradient(700px 420px at 4% 92%, rgba(76, 175, 125, 0.18), transparent 62%),
    var(--cream);
}

.hero-inner {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  align-items: center;
  max-width: 1240px;
  min-height: 600px;
  margin: 0 auto;
  padding: 0 24px;
}

.hero-copy {
  position: relative;
  z-index: 1;
}

.hero-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border: 1px solid rgba(43, 26, 18, 0.12);
  border-radius: 999px;
  background: var(--milk);
  font-size: 13px;
  font-weight: 600;
}

.hero-chip::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--caramel);
}

.hero-title {
  margin: 18px 0 0;
  font-family: var(--serif);
  font-size: clamp(60px, 11.4vw, 170px);
  font-weight: 900;
  line-height: 0.88;
  letter-spacing: -0.03em;
  text-transform: uppercase;
}

.hero-line {
  display: block;
  white-space: nowrap;
}

.hero-line.solid {
  color: var(--espresso);
}

.hero-line.outline {
  color: transparent;
  -webkit-text-stroke: 2.5px var(--matcha);
}

.hero-word {
  display: inline-block;
  white-space: nowrap;
}

.letter-mask {
  display: inline-block;
  margin: -0.06em -0.03em -0.1em;
  padding: 0.06em 0.03em 0.1em;
  overflow: hidden;
  vertical-align: top;
}

.letter {
  display: inline-block;
  transform: translateY(105%);
  animation: letter-rise 1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  animation-delay: calc(var(--base, 0s) + var(--d, 0s) + var(--i, 0) * 0.06s);
}

@keyframes letter-rise {
  to {
    transform: translateY(0);
  }
}

.hero-sub {
  max-width: 460px;
  margin: 26px 0 28px;
  color: var(--muted);
  font-size: 17px;
  line-height: 1.65;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.ink-btn {
  --mark: 36px;
  position: relative;
  isolation: isolate;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  height: 48px;
  padding: 0 6px 0 22px;
  overflow: hidden;
  border: 1.5px solid rgba(43, 26, 18, 0.45);
  border-radius: 999px;
  background: transparent;
  color: var(--espresso);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  transition: color 0.4s, border-color 0.4s;
}

.ink-btn::before {
  content: '';
  position: absolute;
  z-index: -1;
  top: 50%;
  right: calc(6px + var(--mark) / 2);
  width: var(--mark);
  height: var(--mark);
  margin: calc(var(--mark) / -2) calc(var(--mark) / -2) 0 0;
  border-radius: 50%;
  background: var(--espresso);
  transform: scale(0);
  transition: transform 0.65s cubic-bezier(0.16, 1, 0.3, 1);
}

.ink-btn.solid {
  border-color: var(--espresso);
  background: var(--espresso);
  color: var(--cream);
}

.ink-btn.solid::before {
  background: var(--caramel);
}

.ink-mark {
  display: grid;
  place-items: center;
  width: var(--mark);
  height: var(--mark);
  border-radius: 50%;
  background: var(--caramel);
  color: var(--espresso);
}

.ink-mark svg {
  width: 18px;
  height: 18px;
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

@media (hover: hover) {
  .ink-btn:hover {
    border-color: var(--espresso);
    color: var(--cream);
  }

  .ink-btn.solid:hover {
    color: var(--espresso);
    border-color: var(--caramel);
  }

  .ink-btn:hover::before {
    transform: scale(14);
  }

  .ink-btn:hover .ink-mark svg {
    transform: translateX(3px);
  }
}

.hero-stats {
  display: flex;
  gap: 32px;
  margin: 38px 0 0;
  padding: 0;
  list-style: none;
}

.hero-stats strong {
  display: block;
  font-family: var(--serif);
  font-size: 34px;
  line-height: 1.1;
}

.hero-stats span {
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.hero-art {
  position: relative;
  width: 100%;
  max-width: 600px;
  margin-left: auto;
  aspect-ratio: 520 / 460;
}

.art-layer {
  position: absolute;
  inset: 0;
  transition: transform 0.5s ease-out;
}

.art-back {
  z-index: 0;
  transform: translate(calc(var(--mx, 0) * -12px), calc(var(--my, 0) * -8px));
}

.art-front {
  z-index: 2;
  transform: translate(calc(var(--mx, 0) * 16px), calc(var(--my, 0) * 10px));
}

.art-inner {
  width: 100%;
  height: 100%;
  opacity: 0;
  transform: translateY(40px) scale(0.95);
  animation: art-in 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  animation-delay: calc(var(--base, 0s) + 0.3s);
}

.art-front .art-inner {
  animation-delay: calc(var(--base, 0s) + 0.55s);
}

@keyframes art-in {
  to {
    opacity: 1;
    transform: none;
  }
}

.art-inner svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.steam {
  fill: none;
  stroke: #b49a84;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 60 200;
  opacity: 0;
  animation: steam-rise 3.2s ease-in-out infinite;
  animation-delay: calc(var(--s, 0) * 0.7s);
}

@keyframes steam-rise {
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

.float {
  transform-box: fill-box;
  transform-origin: center;
  animation: floaty 6s ease-in-out infinite;
  animation-delay: calc(var(--s, 0) * -1.3s);
}

@keyframes floaty {
  0%,
  100% {
    transform: translateY(0) rotate(0deg);
  }
  50% {
    transform: translateY(-14px) rotate(var(--r, 12deg));
  }
}

.cup-group {
  animation: bob 5s ease-in-out infinite;
}

@keyframes bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-9px);
  }
}

/* ===== Dải chữ chạy ===== */
.marquee {
  overflow: hidden;
  padding: 16px 0;
  background: var(--espresso);
  color: var(--cream);
}

.marquee-track {
  display: flex;
  width: max-content;
  animation: marquee 30s linear infinite;
}

.marquee:hover .marquee-track {
  animation-play-state: paused;
}

.marquee-group {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 28px;
  padding-right: 28px;
}

.marquee-item {
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 700;
  text-transform: uppercase;
  white-space: nowrap;
}

.marquee-item.outline {
  color: transparent;
  -webkit-text-stroke: 1px var(--cream);
}

.marquee-star {
  color: var(--caramel);
  font-size: 20px;
}

@keyframes marquee {
  to {
    transform: translateX(-50%);
  }
}

/* ===== Tiêu đề từng khu vực ===== */
.search-head {
  max-width: 1240px;
  margin: 0 auto;
  padding: 56px 24px 0;
}

.status-wrap {
  padding-block: 64px;
}

.status-text {
  margin: 0;
  font-size: 15px;
  color: var(--muted);
}

.status-error {
  color: #b3291b;
}

.section-head {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 24px;
  margin-bottom: 36px;
}

.section-head > div,
.section-head > p {
  position: relative;
  z-index: 1;
}

.eyebrow {
  display: block;
  margin-bottom: 8px;
  color: var(--caramel-dark);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.section-title {
  margin: 0;
  font-family: var(--serif);
  font-size: clamp(40px, 6vw, 72px);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.02em;
}

.section-blurb {
  max-width: 340px;
  margin: 0;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.6;
}

.section-ghost {
  position: absolute;
  left: -6px;
  top: -34%;
  z-index: 0;
  color: transparent;
  font-family: var(--serif);
  font-size: clamp(90px, 16vw, 220px);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.03em;
  text-transform: uppercase;
  white-space: nowrap;
  opacity: 0.14;
  pointer-events: none;
  -webkit-text-stroke: 1.5px currentColor;
}

.feature {
  padding: 80px 0 24px;
  background: var(--cream);
}

/* ===== Hai hàng sản phẩm ===== */
.menu-band {
  position: relative;
  overflow: hidden;
  padding: 88px 0;
}

.menu-band.coffee {
  background: var(--espresso);
  color: var(--cream);
}

.menu-band.coffee .eyebrow {
  color: var(--caramel);
}

.menu-band.coffee .section-blurb,
.menu-band.coffee .status-text {
  color: rgba(251, 245, 236, 0.72);
}

.menu-band.tea {
  background: var(--matcha-light);
  color: var(--matcha-dark);
}

.menu-band.tea .eyebrow {
  color: var(--matcha);
}

.menu-band.tea .section-blurb,
.menu-band.tea .status-text {
  color: #4b6b58;
}

.product-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 20px;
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

.menu-band.tea .product-price {
  color: var(--matcha);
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

.menu-band.tea .buy-btn {
  background: var(--matcha);
}

.menu-band.tea .buy-btn:hover {
  background: var(--matcha-dark);
}

.product-card button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Hiện dần khi cuộn tới: tiêu đề trước, rồi từng thẻ sản phẩm lần lượt */
.reveal:not(.is-visible) .product-card,
.reveal:not(.is-visible) .section-head {
  opacity: 0;
  transform: translateY(36px);
}

.reveal.is-visible .product-card {
  animation: card-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) backwards;
  animation-delay: calc(var(--i, 0) * 0.09s + 0.15s);
}

.reveal.is-visible .section-head {
  animation: card-in 0.8s cubic-bezier(0.16, 1, 0.3, 1) backwards;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(36px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ===== Banner cuộn (carousel) ===== */
.carousel {
  position: relative;
  overflow: hidden;
  border-radius: 32px;
  box-shadow: 0 24px 60px -24px rgba(43, 26, 18, 0.5);
}

.carousel-track {
  display: flex;
  transition: transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
}

.carousel-slide {
  flex: 0 0 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  min-height: 380px;
  padding: 48px 96px;
  color: #fff;
}

.carousel-slide.coffee {
  background:
    radial-gradient(520px 320px at 85% 15%, rgba(201, 129, 74, 0.38), transparent 62%),
    linear-gradient(135deg, #2b1a12, #5a3825);
}

.carousel-slide.tea {
  background:
    radial-gradient(520px 320px at 85% 15%, rgba(124, 193, 143, 0.32), transparent 62%),
    linear-gradient(135deg, #143527, #2f6f4f);
}

.carousel-slide.other {
  background: linear-gradient(135deg, #4a2c1d, #2b1a12);
}

.slide-text {
  flex: 1;
  min-width: 0;
}

.slide-badge {
  display: inline-block;
  padding: 5px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.slide-title {
  margin: 14px 0 10px;
  font-family: var(--serif);
  font-size: clamp(30px, 4vw, 46px);
  font-weight: 900;
  line-height: 1.1;
  color: #fff;
}

.slide-desc {
  display: -webkit-box;
  margin: 0 0 14px;
  overflow: hidden;
  font-size: 15px;
  line-height: 1.6;
  opacity: 0.92;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
}

.slide-price {
  margin: 0 0 22px;
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 700;
}

.slide-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.slide-btn {
  display: inline-flex;
  align-items: center;
  padding: 11px 24px;
  border: 2px solid var(--cream);
  border-radius: 999px;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.slide-btn.primary {
  background: var(--cream);
  color: var(--espresso);
}

.slide-btn.primary:hover {
  background: var(--caramel);
  border-color: var(--caramel);
}

.slide-btn.ghost {
  background: transparent;
  color: var(--cream);
}

.slide-btn.ghost:hover {
  background: rgba(255, 255, 255, 0.16);
}

.home-page .slide-btn:focus-visible,
.home-page .carousel-arrow:focus-visible,
.home-page .carousel-dot:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 3px;
}

.slide-image {
  flex: 0 0 300px;
  width: 300px;
  height: 300px;
  border: 6px solid rgba(255, 250, 242, 0.92);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.15);
  box-shadow: 0 24px 50px rgba(0, 0, 0, 0.4);
  object-fit: cover;
  animation: bob 5s ease-in-out infinite;
}

.carousel-arrow {
  position: absolute;
  top: 50%;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 250, 242, 0.94);
  color: var(--espresso);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  transform: translateY(-50%);
  transition: background 0.2s, transform 0.2s;
}

.carousel-arrow:hover {
  background: var(--caramel);
  transform: translateY(-50%) scale(1.08);
}

.carousel-arrow.prev {
  left: 20px;
}

.carousel-arrow.next {
  right: 20px;
}

.carousel-dots {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 14px;
  display: flex;
  justify-content: center;
}

.carousel-dot {
  position: relative;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
}

.carousel-dot::before {
  content: '';
  position: absolute;
  inset: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  transition: background 0.2s, transform 0.2s;
}

.carousel-dot.active::before {
  background: #fff;
  transform: scale(1.3);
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

	/* ===== Khung chat ===== */
	.chat-toggle {
		position: fixed;
		right: 24px;
		bottom: 24px;
		z-index: 20;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 64px;
		height: 64px;
		padding: 0;
		border: none;
		border-radius: 50%;
		background: linear-gradient(135deg, #4a2c1d, #2b1a12);
		box-shadow: 0 8px 24px rgba(43, 26, 18, 0.4);
		cursor: pointer;
		transition: transform 0.2s;
	}

	.chat-toggle:hover {
		transform: scale(1.08);
	}

	.chat-toggle:focus-visible {
		outline: 3px solid #2b1a12;
		outline-offset: 3px;
	}

	.chat-panel {
		position: fixed;
		right: 24px;
		bottom: 100px;
		z-index: 20;
		display: flex;
		flex-direction: column;
		width: 340px;
		height: 460px;
		max-height: calc(100vh - 124px);
		border-radius: 16px;
		background: #fff;
		overflow: hidden;
		box-shadow: 0 16px 48px rgba(43, 26, 18, 0.3);
		transform-origin: bottom right;
		animation: chat-pop 0.2s ease-out;
	}

	@keyframes chat-pop {
		from {
			opacity: 0;
			transform: translateY(12px) scale(0.96);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	.chat-header {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		background: linear-gradient(135deg, #4a2c1d, #2b1a12);
		color: #fff;
	}

	.chat-avatar {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: #fff;
	}

	.chat-avatar svg {
		width: 30px;
		height: 30px;
	}

	.chat-title {
		flex: 1;
		min-width: 0;
	}

	.chat-title-name {
		display: block;
		font-size: 15px;
		font-weight: bold;
	}

	.chat-title-sub {
		font-size: 12px;
		opacity: 0.9;
	}

	.chat-close {
		display: flex;
		padding: 6px;
		border: none;
		border-radius: 8px;
		background: transparent;
		color: #fff;
		cursor: pointer;
	}

	.chat-close:hover {
		background: rgba(255, 255, 255, 0.18);
	}

	.chat-messages {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 14px;
		overflow-y: auto;
		background: #fbf5ec;
	}

	.chat-bubble {
		max-width: 80%;
		padding: 9px 13px;
		border-radius: 14px;
		font-size: 14px;
		line-height: 1.45;
		overflow-wrap: anywhere;
	}

	.chat-bubble.bot {
		align-self: flex-start;
		border-bottom-left-radius: 4px;
		background: #fff;
		color: #2b1a12;
		box-shadow: 0 1px 4px rgba(23, 32, 51, 0.08);
	}

	.chat-bubble.user {
		align-self: flex-end;
		border-bottom-right-radius: 4px;
		background: #2b1a12;
		color: #fff;
	}

	.chat-form {
		display: flex;
		gap: 8px;
		padding: 10px;
		border-top: 1px solid #eadfce;
		background: #fff;
	}

	.chat-form input {
		flex: 1;
		min-width: 0;
		padding: 10px 14px;
		border: 1px solid #ddd;
		border-radius: 999px;
		font-size: 14px;
		outline: none;
	}

	.chat-form input:focus {
		border-color: #c9814a;
	}

	.chat-form button {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		width: 40px;
		height: 40px;
		padding: 0;
		border: none;
		border-radius: 50%;
		background: #2b1a12;
		color: #fff;
		cursor: pointer;
		transition: background 0.2s;
	}

	.chat-form button svg {
		width: 18px;
		height: 18px;
	}

	.chat-form button:hover {
		background: #a8642f;
	}

	.chat-form button:disabled {
		background: #b5b8c4;
		cursor: not-allowed;
	}

	.chat-close:focus-visible,
	.chat-form button:focus-visible {
		outline: 2px solid #c9814a;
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

	@media (max-width: 480px) {
		.chat-toggle {
			right: 16px;
			bottom: 16px;
		}

		.chat-panel {
			right: 16px;
			left: 16px;
			bottom: 92px;
			width: auto;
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

/* ===== Màn hình mở đầu ===== */
.splash {
  --base: 0s;
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  background: var(--espresso);
  color: var(--cream);
  cursor: pointer;
  animation: splash-close 0.9s cubic-bezier(0.76, 0, 0.24, 1) 2s forwards;
}

@keyframes splash-close {
  from {
    clip-path: circle(150% at 50% 50%);
  }
  to {
    clip-path: circle(0% at 50% 50%);
    visibility: hidden;
  }
}

.splash-inner {
  display: grid;
  justify-items: center;
  gap: 14px;
}

.splash-mascot svg {
  display: block;
  width: 96px;
  height: 96px;
  animation:
    splash-pop 0.8s cubic-bezier(0.16, 1, 0.3, 1) both,
    bob 2s ease-in-out 0.8s infinite;
}

@keyframes splash-pop {
  from {
    transform: scale(0) rotate(-20deg);
  }
  to {
    transform: scale(1) rotate(0deg);
  }
}

.splash-word {
  font-family: var(--serif);
  font-size: clamp(56px, 14vw, 130px);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.splash-sub {
  color: var(--caramel);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.32em;
  text-transform: uppercase;
  opacity: 0;
  animation: rise 0.8s ease 1s forwards;
}

/* ===== Responsive ===== */
@media (max-width: 1100px) {
  .product-grid {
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

  .hero {
    padding-bottom: 40px;
  }

  .hero-inner {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .hero-title {
    font-size: clamp(52px, 16vw, 130px);
  }

  .hero-art {
    max-width: 460px;
    margin: 28px auto 0;
  }

  .footer-inner {
    grid-template-columns: minmax(0, 1fr);
    padding: 56px 20px 24px;
  }
}

@media (max-width: 700px) {
  .wrap,
  .hero-inner,
  .search-head {
    padding-inline: 16px;
  }

  .menu-band {
    padding: 64px 0;
  }

  .feature {
    padding-top: 56px;
  }

  .product-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .product-name {
    font-size: 16px;
  }

  .hero-stats {
    gap: 24px;
  }

  .carousel {
    border-radius: 24px;
  }

  .carousel-slide {
    flex-direction: column-reverse;
    align-items: stretch;
    gap: 16px;
    min-height: 0;
    padding: 28px 18px 48px;
  }

  .slide-image {
    flex: none;
    align-self: center;
    width: 200px;
    height: 200px;
  }

  .carousel-arrow {
    top: 128px;
    width: 38px;
    height: 38px;
  }

  .carousel-arrow.prev {
    left: 8px;
  }

  .carousel-arrow.next {
    right: 8px;
  }

  .marquee-item {
    font-size: 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .letter,
  .rise,
  .art-inner {
    animation: none;
    opacity: 1;
    transform: none;
  }

  .steam,
  .float,
  .cup-group,
  .marquee-track,
  .slide-image,
  .splash-mascot svg {
    animation: none;
  }

  .steam {
    opacity: 0.6;
  }

  .art-layer {
    transform: none;
    transition: none;
  }

  .splash {
    display: none;
  }

  .reveal:not(.is-visible) .product-card,
  .reveal:not(.is-visible) .section-head {
    opacity: 1;
    transform: none;
  }

  .reveal.is-visible .product-card,
  .reveal.is-visible .section-head {
    animation: none;
  }

  .carousel-track,
  .product-card,
  .product-image,
  .product-peek,
  .shop-mark svg {
    transition: none;
  }
}
`;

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


// Chọn màu nền slide theo danh mục
function getSlideTheme(product: Product): string {
	const category = normalizeText(product.category);
	return category === "coffee" || category === "tea" ? category : "other";
}

// Banner cuộn (carousel): mỗi slide giới thiệu một sản phẩm, có 2 nút mũi tên trái / phải
function Carousel(props: {
	slides: Product[];
	onAddToCart: (product: Product) => void;
	onProtectedClick: (e: React.MouseEvent<HTMLElement>) => void;
}): React.ReactElement {
	const { slides, onAddToCart, onProtectedClick } = props;
	const [index, setIndex] = useState<number>(0);
	const touchStartX = useRef<number | null>(null);

	const total = slides.length;
	const current = Math.min(index, total - 1);

	// Đi tới slide i, hết slide cuối thì quay lại slide đầu (và ngược lại)
	const goTo = (i: number) => setIndex((i + total) % total);
	const goPrev = () => goTo(current - 1);
	const goNext = () => goTo(current + 1);

	// Vuốt ngang trên điện thoại để chuyển slide
	const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
		touchStartX.current = e.touches[0].clientX;
	};

	const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
		const start = touchStartX.current;
		touchStartX.current = null;

		if (start === null) {
			return;
		}

		const diff = e.changedTouches[0].clientX - start;
		if (Math.abs(diff) > 50) {
			if (diff < 0) {
				goNext();
			} else {
				goPrev();
			}
		}
	};

	return h(
		"section",
		{
			className: "carousel",
			"aria-roledescription": "carousel",
			"aria-label": "Sản phẩm nổi bật",
			onTouchStart: handleTouchStart,
			onTouchEnd: handleTouchEnd,
		},

		// Dải slide: dịch sang trái theo vị trí slide hiện tại
		h(
			"div",
			{ className: "carousel-track", style: { transform: `translateX(-${current * 100}%)` } },
			...slides.map((product, i) =>
				h(
					"div",
					{
						key: product.id,
						className: `carousel-slide ${getSlideTheme(product)}`,
						role: "group",
						"aria-roledescription": "slide",
						"aria-label": `${i + 1} / ${total}`,
						"aria-hidden": i !== current,
						inert: i !== current, // slide đang ẩn thì không cho focus bằng phím Tab
					},
					h(
						"div",
						{ className: "slide-text" },
						h("span", { className: "slide-badge" }, product.category),
						h("h2", { className: "slide-title" }, product.name),
						h("p", { className: "slide-desc" }, (product.description ?? "").trim()),
						h("p", { className: "slide-price" }, formatVND(product.price)),
						h(
							"div",
							{ className: "slide-actions" },
							h(Link, { to: `/product/${product.id}`, className: "slide-btn primary", onClick: onProtectedClick }, "Xem chi tiết"),
							h("button", { className: "slide-btn ghost", type: "button", onClick: () => onAddToCart(product) }, "Thêm vào giỏ")
						)
					),
					h("img", { className: "slide-image", src: product.image, alt: "" })
				)
			)
		),

		// Nút mũi tên + chấm chỉ vị trí (chỉ hiện khi có từ 2 slide trở lên)
		total > 1
			? h(
				  React.Fragment,
				  null,
				  h(
					  "button",
					  { className: "carousel-arrow prev", type: "button", "aria-label": "Slide trước", onClick: goPrev },
					  h(ChevronLeftIcon)
				  ),
				  h(
					  "button",
					  { className: "carousel-arrow next", type: "button", "aria-label": "Slide sau", onClick: goNext },
					  h(ChevronRightIcon)
				  ),
				  h(
					  "div",
					  { className: "carousel-dots" },
					  ...slides.map((product, i) =>
						  h("button", {
							  key: product.id,
							  className: i === current ? "carousel-dot active" : "carousel-dot",
							  type: "button",
							  "aria-label": `Đến slide ${i + 1}`,
							  "aria-current": i === current,
							  onClick: () => goTo(i),
						  })
					  )
				  )
			  )
			: null
	);
}

// Một hàng sản phẩm theo danh mục (Coffee hoặc Tea), tối đa 5 sản phẩm do Home lọc sẵn
function ProductSection(props: {
	theme: string;
	eyebrow: string;
	title: string;
	blurb: string;
	products: Product[];
	favoriteIds: number[];
	onProtectedClick: (e: React.MouseEvent<HTMLElement>) => void;
	onAddToCart: (product: Product) => void;
	onBuy: (product: Product) => void;
	onToggleFavorite: (product: Product) => void;
}): React.ReactElement {
	const { theme, eyebrow, title, blurb, products, favoriteIds, onProtectedClick, onAddToCart, onBuy, onToggleFavorite } = props;
	const sectionRef = useRef<HTMLElement>(null);
	const [visible, setVisible] = useState<boolean>(false);

	// Cuộn tới hàng này thì mới chạy hiệu ứng hiện ra
	useEffect(() => {
		const section = sectionRef.current;

		if (!section) {
			return;
		}

		if (!("IntersectionObserver" in window)) {
			setVisible(true);
			return;
		}

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					setVisible(true);
					observer.disconnect();
				}
			},
			{ threshold: 0.12 }
		);

		observer.observe(section);
		return () => observer.disconnect();
	}, []);

	return h(
		"section",
		{
			ref: sectionRef,
			className: visible ? `menu-band ${theme} reveal is-visible` : `menu-band ${theme} reveal`,
			"aria-labelledby": `${theme}-title`,
		},
		h(
			"div",
			{ className: "wrap" },
			h(
				"div",
				{ className: "section-head" },
				h("span", { className: "section-ghost", "aria-hidden": true }, title),
				h("div", null, h("span", { className: "eyebrow" }, eyebrow), h("h2", { className: "section-title", id: `${theme}-title` }, title)),
				h("p", { className: "section-blurb" }, blurb)
			),
			products.length === 0
				? h("p", { className: "status-text" }, "Chưa có sản phẩm trong danh mục này.")
				: h(
					  "div",
					  { className: "product-grid" },
					  ...products.map((product, index) =>
						  h(ProductCard, {
							  key: product.id,
							  index,
							  product,
							  isFavorite: favoriteIds.includes(product.id),
							  onProtectedClick,
							  onAddToCart,
							  onBuy,
							  onToggleFavorite,
						  })
					  )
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

// Hình minh họa phía sau (nền tròn, hạt cà phê, lá trà bay lơ lửng)
const HERO_BACK_SVG = `<svg viewBox="0 0 520 460" aria-hidden="true" focusable="false">
  <defs>
	<g id="hp-bean"><ellipse rx="13" ry="19" fill="#4a2c1d"/><path d="M-6 -9q10 9 0 18" stroke="#fbf5ec" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
	<g id="hp-leaf"><path d="M0 0C10-22 36-26 52-8C42 14 16 20 0 0Z" fill="#4caf7d"/><path d="M4-2Q26-8 46-8" stroke="#2f6f4f" stroke-width="2" fill="none" stroke-linecap="round"/></g>
  </defs>
  <circle cx="270" cy="236" r="196" fill="#f0d9bd"/>
  <circle cx="270" cy="236" r="150" fill="#f6e6cf"/>
  <g transform="translate(78 142) rotate(25)"><g class="float" style="--s:0;--r:20deg"><use href="#hp-bean"/></g></g>
  <g transform="translate(468 96) rotate(-30)"><g class="float" style="--s:1;--r:-16deg"><use href="#hp-bean"/></g></g>
  <g transform="translate(58 330) rotate(60)"><g class="float" style="--s:2;--r:24deg"><use href="#hp-bean"/></g></g>
  <g transform="translate(262 62) rotate(-10)"><g class="float" style="--s:3;--r:12deg"><use href="#hp-bean"/></g></g>
  <g transform="translate(118 62) rotate(-25)"><g class="float" style="--s:4;--r:-10deg"><use href="#hp-leaf"/></g></g>
  <g transform="translate(430 392) rotate(20)"><g class="float" style="--s:5;--r:14deg"><use href="#hp-leaf"/></g></g>
  <g transform="translate(26 236) rotate(-60)"><g class="float" style="--s:6;--r:-14deg"><use href="#hp-leaf"/></g></g>
  <circle cx="500" cy="210" r="7" fill="#c9814a"/>
  <circle cx="96" cy="430" r="9" fill="#c9814a" opacity=".6"/>
</svg>`;

// Hình minh họa phía trước: ly cà phê có mặt cười, ly trà đá, hơi nóng bay lên
const HERO_FRONT_SVG = `<svg viewBox="0 0 520 460" aria-hidden="true" focusable="false">
  <g class="cup-group">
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
	<path class="steam" style="--s:0" d="M168 230c-14-18 14-32 0-52"/>
	<path class="steam" style="--s:1" d="M206 224c-14-18 14-32 0-52"/>
	<path class="steam" style="--s:2" d="M244 230c-14-18 14-32 0-52"/>
  </g>
</svg>`;

const MARQUEE_WORDS = ["Cà phê", "Trà", "Đậm đà", "Thanh mát", "Mỗi ngày"];

// Chữ hiện từng chữ cái một, trồi lên từ dưới (mỗi chữ nằm trong một khung che)
function HeroWord(props: { text: string; delay: number }): React.ReactElement {
	return h(
		"span",
		{ className: "hero-word", "aria-hidden": true },
		...[...props.text].map((letter, i) =>
			h(
				"span",
				{ key: `${letter}-${i}`, className: "letter-mask" },
				h(
					"span",
					{ className: "letter", style: { "--i": i, "--d": `${props.delay}s` } as React.CSSProperties },
					letter === " " ? "\u00A0" : letter
				)
			)
		)
	);
}

// Nút viền có đĩa mũi tên, rê chuột thì mực loang ra từ đĩa (lấy ý tưởng từ mẫu 21st.dev)
function InkButton(props: { label: string; variant: "solid" | "ghost"; onClick: () => void }): React.ReactElement {
	return h(
		"button",
		{ type: "button", className: `ink-btn ${props.variant}`, onClick: props.onClick },
		h("span", null, props.label),
		h("span", { className: "ink-mark", "aria-hidden": true }, h(ArrowRightIcon))
	);
}

// Phần đầu trang: chữ khổng lồ COFFEE & TEA, hình minh họa có hiệu ứng chiều sâu theo chuột
function Hero(props: {
	greeting: string;
	stats: { label: string; value: number }[];
	onExplore: () => void;
	onChat: () => void;
}): React.ReactElement {
	const { greeting, stats, onExplore, onChat } = props;
	const heroRef = useRef<HTMLElement>(null);

	// Hình nền và hình phía trước trượt ngược chiều nhau theo con trỏ chuột
	const handleMove = (e: React.PointerEvent<HTMLElement>) => {
		const hero = heroRef.current;

		if (!hero || e.pointerType !== "mouse") {
			return;
		}

		const rect = hero.getBoundingClientRect();
		hero.style.setProperty("--mx", (((e.clientX - rect.left) / rect.width) * 2 - 1).toFixed(3));
		hero.style.setProperty("--my", (((e.clientY - rect.top) / rect.height) * 2 - 1).toFixed(3));
	};

	const handleLeave = () => {
		heroRef.current?.style.setProperty("--mx", "0");
		heroRef.current?.style.setProperty("--my", "0");
	};

	const delay = (seconds: number) => ({ "--d": `${seconds}s` }) as React.CSSProperties;

	return h(
		"section",
		{ ref: heroRef, className: "hero", "aria-label": "Giới thiệu", onPointerMove: handleMove, onPointerLeave: handleLeave },
		h(
			"div",
			{ className: "hero-inner" },

			h(
				"div",
				{ className: "hero-copy" },
				h("span", { className: "hero-chip rise", style: delay(0.1) }, greeting),
				h(
					"h1",
					{ className: "hero-title" },
					h("span", { className: "sr-only" }, "Coffee và Tea"),
					h("span", { className: "hero-line solid" }, h(HeroWord, { text: "COFFEE", delay: 0.15 })),
					h("span", { className: "hero-line outline" }, h(HeroWord, { text: "& TEA", delay: 0.45 }))
				),
				h(
					"p",
					{ className: "hero-sub rise", style: delay(0.9) },
					"Từng hạt cà phê rang đậm đà, từng lá trà thanh mát. Chọn thức uống yêu thích của bạn ngay hôm nay."
				),
				h(
					"div",
					{ className: "hero-actions rise", style: delay(1.05) },
					h(InkButton, { label: "Khám phá thực đơn", variant: "solid", onClick: onExplore }),
					h(InkButton, { label: "Hỏi trợ lý Eyyo", variant: "ghost", onClick: onChat })
				),
				stats.length > 0
					? h(
						  "ul",
						  { className: "hero-stats rise", style: delay(1.2), "aria-label": "Số lượng sản phẩm" },
						  ...stats.map((stat) => h("li", { key: stat.label }, h("strong", null, stat.value), h("span", null, stat.label)))
					  )
					: null
			),

			// Hình minh họa: lớp nền nằm sau chữ, lớp ly nằm trước chữ
			h(
				"div",
				{ className: "hero-art", "aria-hidden": true },
				h("div", { className: "art-layer art-back" }, h("div", { className: "art-inner", dangerouslySetInnerHTML: { __html: HERO_BACK_SVG } })),
				h("div", { className: "art-layer art-front" }, h("div", { className: "art-inner", dangerouslySetInnerHTML: { __html: HERO_FRONT_SVG } }))
			)
		)
	);
}

// Dải chữ chạy ngang giữa phần đầu trang và các sản phẩm
function Marquee(): React.ReactElement {
	const group = () =>
		h(
			"div",
			{ className: "marquee-group" },
			...MARQUEE_WORDS.flatMap((word, i) => [
				h("span", { key: `w${i}`, className: i % 2 ? "marquee-item outline" : "marquee-item" }, word),
				h("span", { key: `s${i}`, className: "marquee-star" }, "✦"),
			])
		);

	// Hai nhóm giống hệt nhau để vòng chạy nối liền không bị giật
	return h("div", { className: "marquee", "aria-hidden": true }, h("div", { className: "marquee-track" }, group(), group()));
}

// Màn hình mở đầu: ly trà sữa nảy lên, chữ EYYO hiện ra, rồi thu lại như nắp ly (chỉ chạy một lần mỗi phiên)
function Splash(props: { onDone: () => void }): React.ReactElement {
	const { onDone } = props;

	// Bấm chuột, nhấn phím bất kỳ hoặc quá thời gian thì bỏ qua
	useEffect(() => {
		const timer = window.setTimeout(onDone, 3400);
		window.addEventListener("keydown", onDone);

		return () => {
			window.clearTimeout(timer);
			window.removeEventListener("keydown", onDone);
		};
	}, [onDone]);

	return h(
		"div",
		{
			className: "splash",
			role: "presentation",
			onClick: onDone,
			onAnimationEnd: (e: React.AnimationEvent<HTMLDivElement>) => {
				if (e.target === e.currentTarget) {
					onDone();
				}
			},
		},
		h(
			"div",
			{ className: "splash-inner" },
			h("span", { className: "splash-mascot" }, h(DrinkMascot)),
			h("span", { className: "splash-word", "aria-hidden": true }, h(HeroWord, { text: "EYYO", delay: 0.35 })),
			h("span", { className: "splash-sub" }, "Coffee & Tea")
		)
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

// Nút nhân vật ở góc dưới bên phải + khung chat (hiện mới chỉ có form, chưa tích hợp AI)
function ChatWidget(props: {
	userName: string;
	isOpen: boolean;
	onToggle: () => void;
	onClose: () => void;
}): React.ReactElement {
	const { userName, isOpen, onToggle, onClose } = props;

	const [messages, setMessages] = useState<ChatMessage[]>([
		{
			id: 1,
			sender: "bot",
			text: `Xin chào ${userName}! Mình là trợ lý của Eyyo Shop. Hôm nay bạn muốn uống gì nào?`,
		},
	]);
	const [draft, setDraft] = useState<string>("");
	const nextId = useRef<number>(2);
	const messagesRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	// Mở khung chat thì focus vào ô nhập
	useEffect(() => {
		if (isOpen) {
			inputRef.current?.focus();
		}
	}, [isOpen]);

	// Có tin nhắn mới thì cuộn xuống cuối
	useEffect(() => {
		const box = messagesRef.current;
		if (box) {
			box.scrollTop = box.scrollHeight;
		}
	}, [messages, isOpen]);

	const handleSend = (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();

		const text = draft.trim();
		if (!text) {
			return;
		}

		const userMessage: ChatMessage = { id: nextId.current++, sender: "user", text };

		// TODO: gọi API AI tại đây, rồi thay câu trả lời mẫu bên dưới bằng câu trả lời thật
		const botMessage: ChatMessage = {
			id: nextId.current++,
			sender: "bot",
			text: "Cảm ơn bạn! Tính năng trả lời tự động đang được phát triển, bạn quay lại sau nhé.",
		};

		setMessages((prev) => [...prev, userMessage, botMessage]);
		setDraft("");
	};

	return h(
		React.Fragment,
		null,
		isOpen
			? h(
				  "section",
				  { className: "chat-panel", role: "dialog", "aria-label": "Khung chat hỗ trợ" },

				  // Đầu khung chat
				  h(
					  "div",
					  { className: "chat-header" },
					  h("div", { className: "chat-avatar" }, h(DrinkMascot)),
					  h(
						  "div",
						  { className: "chat-title" },
						  h("span", { className: "chat-title-name" }, "Trợ lý Eyyo"),
						  h("span", { className: "chat-title-sub" }, "Hỏi mình về đồ uống nhé!")
					  ),
					  h("button", { className: "chat-close", type: "button", "aria-label": "Đóng khung chat", onClick: onClose }, h(CloseIcon))
				  ),

				  // Danh sách tin nhắn
				  h(
					  "div",
					  { className: "chat-messages", ref: messagesRef, role: "log", "aria-live": "polite" },
					  ...messages.map((message) =>
						  h("div", { key: message.id, className: `chat-bubble ${message.sender}` }, message.text)
					  )
				  ),

				  // Form nhập tin nhắn
				  h(
					  "form",
					  { className: "chat-form", onSubmit: handleSend },
					  h("input", {
						  type: "text",
						  placeholder: "Nhập tin nhắn...",
						  "aria-label": "Nhập tin nhắn",
						  ref: inputRef,
						  value: draft,
						  onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value),
					  }),
					  h("button", { type: "submit", "aria-label": "Gửi tin nhắn", disabled: !draft.trim() }, h(SendIcon))
				  )
			  )
			: null,

		// Nút nhân vật ở góc dưới bên phải
		h(
			"button",
			{
				className: "chat-toggle",
				type: "button",
				title: "Chat với trợ lý",
				"aria-label": isOpen ? "Đóng khung chat" : "Mở khung chat",
				"aria-expanded": isOpen,
				onClick: onToggle,
			},
			h(DrinkMascot)
		)
	);
}

// Chỉ chạy màn hình mở đầu một lần mỗi phiên, và không chạy khi người dùng bật giảm chuyển động
function shouldShowSplash(): boolean {
	try {
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			return false;
		}
		return !sessionStorage.getItem("eyyoSplashSeen");
	} catch {
		return false;
	}
}

export default function Home(): React.ReactElement {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const searchQuery = searchParams.get("search")?.trim() ?? "";

	const [keyword, setKeyword] = useState<string>(searchQuery);
	const [products, setProducts] = useState<Product[]>([]);
	const [isLoading, setIsLoading] = useState<boolean>(true);
	const [errorMessage, setErrorMessage] = useState<string>("");
	const [cartCount, setCartCount] = useState<number>(getCartCount);
	const [favoriteIds, setFavoriteIds] = useState<number[]>(() => readList<number>("wishlist"));
	const user = useMemo(getStoredUser, []);
	const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);
	const [isChatOpen, setIsChatOpen] = useState<boolean>(false);

	// Có màn hình mở đầu thì các hiệu ứng của trang chờ 2.1 giây rồi mới chạy (chốt một lần, không đổi về sau)
	const [introDelay] = useState<string>(() => (shouldShowSplash() ? "2.1s" : "0s"));
	const [showSplash, setShowSplash] = useState<boolean>(introDelay !== "0s");

	const handleSplashDone = useCallback(() => setShowSplash(false), []);

	useEffect(() => {
		if (showSplash) {
			try {
				sessionStorage.setItem("eyyoSplashSeen", "1");
			} catch {
				// sessionStorage bị chặn: bỏ qua
			}
		}
	}, [showSplash]);

	// Nhấn Esc để đóng thông báo đăng xuất (ưu tiên) hoặc khung chat
	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key !== "Escape") {
				return;
			}
			if (showLogoutConfirm) {
				setShowLogoutConfirm(false);
			} else if (isChatOpen) {
				setIsChatOpen(false);
			}
		};

		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [showLogoutConfirm, isChatOpen]);

	// Khách (chưa đăng nhập) vẫn xem được trang chủ. Bấm vào chức năng cần tài khoản thì báo, rồi chuyển sang trang login
	const [loginNotice, setLoginNotice] = useState<boolean>(false);
	const redirectTimer = useRef<number | null>(null);

	const requireLogin = useCallback(() => {
		if (redirectTimer.current !== null) {
			return;
		}

		setLoginNotice(true);
		redirectTimer.current = window.setTimeout(() => navigate("/login"), 1600);
	}, [navigate]);

	useEffect(() => {
		return () => {
			if (redirectTimer.current !== null) {
				window.clearTimeout(redirectTimer.current);
			}
		};
	}, []);

	// Dùng cho các liên kết cần đăng nhập (menu, chi tiết sản phẩm): khách bấm thì chặn lại và báo đăng nhập
	const handleProtectedClick = (e: React.MouseEvent<HTMLElement>) => {
		if (!user) {
			e.preventDefault();
			requireLogin();
		}
	};

	// Lấy danh sách sản phẩm từ server (data.json)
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

	// Lọc theo từ khóa tìm kiếm, rồi chia theo category, mỗi hàng tối đa 5 sản phẩm
	const rows = useMemo(() => {
		const query = normalizeText(searchQuery);
		const matched = query ? products.filter((p) => normalizeText(p.name).includes(query)) : products;

		return CATEGORIES.map((category) => ({
			...category,
			items: matched.filter((p) => normalizeText(p.category) === category.key).slice(0, MAX_PER_CATEGORY),
		}));
	}, [products, searchQuery]);

	const hasResults = rows.some((row) => row.items.length > 0);

	// Số món theo từng danh mục, hiện ở phần đầu trang
	const stats = useMemo(
		() =>
			CATEGORIES.map((category) => ({
				label: category.title,
				value: products.filter((p) => normalizeText(p.category) === category.key).length,
			})).filter((stat) => stat.value > 0),
		[products]
	);

	// Slide lấy từ sản phẩm còn hàng, xen kẽ Coffee và Tea, tối đa MAX_SLIDES
	const slides = useMemo(() => {
		const lists = CATEGORIES.map((category) =>
			products.filter((p) => normalizeText(p.category) === category.key && p.quantity > 0)
		);
		const result: Product[] = [];

		for (let i = 0; result.length < MAX_SLIDES && lists.some((list) => i < list.length); i++) {
			for (const list of lists) {
				if (i < list.length && result.length < MAX_SLIDES) {
					result.push(list[i]);
				}
			}
		}

		return result;
	}, [products]);

	// Banner chỉ hiện khi không đang tìm kiếm
	const showCarousel = !isLoading && !errorMessage && !searchQuery && slides.length > 0;

	const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const q = keyword.trim();
		navigate(q ? `/home?search=${encodeURIComponent(q)}` : "/home");
	};

	const handleLogout = () => {
		sessionStorage.removeItem("user");
		navigate("/login", { replace: true });
	};

	const handleAddToCart = (product: Product) => {
		if (!user) {
			requireLogin();
			return;
		}

		setCartCount(addToCartStorage(product));
	};

	const handleBuy = (product: Product) => {
		if (!user) {
			requireLogin();
			return;
		}

		setCartCount(addToCartStorage(product));
		navigate("/cart");
	};

	const handleToggleFavorite = (product: Product) => {
		if (!user) {
			requireLogin();
			return;
		}

		const next = favoriteIds.includes(product.id)
			? favoriteIds.filter((id) => id !== product.id)
			: [...favoriteIds, product.id];

		setFavoriteIds(next);
		writeList("wishlist", next);
	};

	const handleGoCart = () => {
		if (!user) {
			requireLogin();
			return;
		}

		navigate("/cart");
	};

	// Bấm vào biểu tượng người dùng: đã đăng nhập thì vào trang cá nhân, khách thì báo cần đăng nhập
	const handleUserClick = () => {
		if (!user) {
			requireLogin();
			return;
		}

		navigate("/profile");
	};

	// Chọn một gợi ý trong bảng tìm kiếm: mở trang chi tiết sản phẩm (cần đăng nhập)
	const handlePickProduct = (product: Product) => {
		if (!user) {
			requireLogin();
			return;
		}

		navigate(`/product/${product.id}`);
	};

	// Nút "Khám phá thực đơn": cuộn xuống hai hàng sản phẩm
	const handleExplore = () => {
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		document.getElementById("products")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
	};

	let content: React.ReactNode;

	if (isLoading) {
		content = h("div", { className: "wrap status-wrap" }, h("p", { className: "status-text" }, "Đang tải sản phẩm..."));
	} else if (errorMessage) {
		content = h("div", { className: "wrap status-wrap" }, h("p", { className: "status-text status-error" }, errorMessage));
	} else if (!hasResults) {
		content = h(
			"div",
			{ className: "wrap status-wrap" },
			h("p", { className: "status-text" }, searchQuery ? `Không tìm thấy sản phẩm nào cho “${searchQuery}”.` : "Chưa có sản phẩm nào.")
		);
	} else {
		content = h(
			"div",
			{ id: "products" },
			...rows.map((row) =>
				h(ProductSection, {
					key: row.key,
					theme: row.key,
					eyebrow: row.eyebrow,
					title: row.title,
					blurb: row.blurb,
					products: row.items,
					favoriteIds,
					onAddToCart: handleAddToCart,
					onBuy: handleBuy,
					onToggleFavorite: handleToggleFavorite,
					onProtectedClick: handleProtectedClick,
				})
			)
		);
	}

	return h(
		React.Fragment,
		null,
		h("style", null, styles),
		h(
			"div",
			{ className: "home-page", style: { "--base": introDelay } as React.CSSProperties },
			h(Header, {
				user,
				cartCount: user ? cartCount : 0,
				keyword,
				products,
				productsReady: !isLoading,
				onKeywordChange: setKeyword,
				onSearch: handleSearch,
				onPickProduct: handlePickProduct,
				onProtectedClick: handleProtectedClick,
				onGoHome: () => navigate("/home"),
				onGoCart: handleGoCart,
				onUserClick: handleUserClick,
				onLogout: () => setShowLogoutConfirm(true),
			}),

			h(
				"main",
				{ className: "home-main" },

				// Phần đầu trang và dải chữ chạy (ẩn khi đang tìm kiếm để kết quả lên đầu)
				!searchQuery
					? h(Hero, {
						  greeting: user ? `Xin chào, ${user.name}` : "Chào mừng bạn đến Eyyo Shop",
						  stats,
						  onExplore: handleExplore,
						  onChat: () => setIsChatOpen(true),
					  })
					: null,
				!searchQuery ? h(Marquee) : null,

				// Banner cuộn giới thiệu sản phẩm, nằm trên hàng Coffee và Tea
				showCarousel
					? h(
						  "section",
						  { className: "feature", id: "featured", "aria-labelledby": "featured-title" },
						  h(
							  "div",
							  { className: "wrap" },
							  h(
								  "div",
								  { className: "section-head" },
								  h(
									  "div",
									  null,
									  h("span", { className: "eyebrow" }, "Nổi bật hôm nay"),
									  h("h2", { className: "section-title", id: "featured-title" }, "Gợi ý cho bạn")
								  ),
								  h("p", { className: "section-blurb" }, "Những thức uống được chọn lọc cho bạn, bấm mũi tên để xem thêm.")
							  ),
							  h(Carousel, { slides, onAddToCart: handleAddToCart, onProtectedClick: handleProtectedClick })
						  )
					  )
					: null,

				searchQuery
					? h(
						  "div",
						  { className: "search-head" },
						  h("span", { className: "eyebrow" }, "Tìm kiếm"),
						  h("h1", { className: "section-title" }, `Kết quả cho “${searchQuery}”`)
					  )
					: null,

				// Hai hàng Coffee và Tea
				content
			),

			h(Footer, { onGoHome: () => navigate("/home") }),

			// Màn hình mở đầu
			showSplash ? h(Splash, { onDone: handleSplashDone }) : null,

			// Thông báo xác nhận đăng xuất (Có: về /login, Không: ở lại trang Home)
			showLogoutConfirm && user
				? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) })
				: null,

			// Thông báo khi khách bấm vào chức năng cần đăng nhập
			loginNotice
				? h(
					  "div",
					  { className: "login-notice", role: "alert" },
					  h("strong", null, "Bạn cần đăng nhập trang web"),
					  h("span", null, "Đang chuyển đến trang đăng nhập...")
				  )
				: null,

			// Khung chat
			h(ChatWidget, {
				userName: user?.name ?? "bạn",
				isOpen: isChatOpen,
				onToggle: () => setIsChatOpen((open) => !open),
				onClose: () => setIsChatOpen(false),
			})
		)
	);
}