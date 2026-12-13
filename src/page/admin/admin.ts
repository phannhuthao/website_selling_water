import React, { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

const h = React.createElement;

interface StoredUser {
  id: number;
  name: string;
  email: string;
  role: string;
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

// Tạo icon SVG đơn giản (stroke theo màu chữ)
function icon(...children: React.ReactNode[]): React.ReactElement {
  return h(
    "svg",
    {
      width: 20,
      height: 20,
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

const DashboardIcon = () =>
  icon(
    h("rect", { key: 1, x: 3, y: 3, width: 7, height: 7 }),
    h("rect", { key: 2, x: 14, y: 3, width: 7, height: 7 }),
    h("rect", { key: 3, x: 14, y: 14, width: 7, height: 7 }),
    h("rect", { key: 4, x: 3, y: 14, width: 7, height: 7 })
  );

const ProductIcon = () =>
  icon(
    h("path", {
      key: 1,
      d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z",
    }),
    h("polyline", { key: 2, points: "3.27 6.96 12 12.01 20.73 6.96" }),
    h("line", { key: 3, x1: 12, y1: 22.08, x2: 12, y2: 12 })
  );

const UserAccountIcon = () =>
  icon(
    h("path", { key: 1, d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" }),
    h("circle", { key: 2, cx: 12, cy: 7, r: 4 })
  );

const CategoryIcon = () =>
  icon(
    h("path", { key: 1, d: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" }),
    h("line", { key: 2, x1: 7, y1: 7, x2: 7.01, y2: 7 })
  );

const LogoutIcon = () =>
  icon(
    h("path", { key: 1, d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" }),
    h("polyline", { key: 2, points: "16 17 21 12 16 7" }),
    h("line", { key: 3, x1: 21, y1: 12, x2: 9, y2: 12 })
  );

// Nhân vật ly trà sữa (cùng nhân vật với trang Home), nắp ly màu caramel để nổi trên nền nâu
const AdminMascot = () =>
  h(
    "svg",
    { width: 40, height: 40, viewBox: "0 0 64 64", "aria-hidden": true },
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

const LayersIcon = () =>
  icon(
    h("polygon", { key: 1, points: "12 2 2 7 12 12 22 7 12 2" }),
    h("polyline", { key: 2, points: "2 17 12 22 22 17" }),
    h("polyline", { key: 3, points: "2 12 12 17 22 12" })
  );

const ContactIcon = () =>
  icon(
    h("path", { key: 1, d: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" }),
    h("polyline", { key: 2, points: "22 6 12 13 2 6" })
  );

const BuyCartIcon = () =>
  icon(
    h("circle", { key: 1, cx: 9, cy: 21, r: 1 }),
    h("circle", { key: 2, cx: 20, cy: 21, r: 1 }),
    h("path", { key: 3, d: "M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" })
  );

const ChevronDownIcon = () => icon(h("polyline", { key: 1, points: "6 9 12 15 18 9" }));

// Một liên kết trong sidebar (sub = mục con nằm trong nhóm Sản phẩm)
function sidebarLink(
  to: string,
  label: string,
  Icon: () => React.ReactElement,
  options: { end?: boolean; sub?: boolean } = {}
): React.ReactElement {
  return h(
    NavLink,
    {
      key: to,
      to,
      end: options.end,
      title: label,
      "aria-label": label,
      className: ({ isActive }: { isActive: boolean }) =>
        `admin-link${options.sub ? " admin-sublink" : ""}${isActive ? " active" : ""}`,
    },
    h(Icon),
    h("span", { className: "admin-link-label" }, label)
  );
}

// Màn hình hẹp (sidebar thu gọn chỉ còn icon) thì nhóm Sản phẩm luôn mở sẵn
function useCompact(): boolean {
  const query = "(max-width: 800px)";
  const [compact, setCompact] = useState<boolean>(() => window.matchMedia(query).matches);

  useEffect(() => {
    const list = window.matchMedia(query);
    const onChange = () => setCompact(list.matches);

    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, []);

  return compact;
}

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Playfair+Display:wght@700;900&display=swap');

  * {
    box-sizing: border-box;
  }

  body {
    margin: 0;
    background: #fbf5ec;
  }

  .admin-layout {
    display: flex;
    min-height: 100vh;
    background:
      radial-gradient(800px 480px at 96% 0%, rgba(201, 129, 74, 0.14), transparent 60%),
      radial-gradient(600px 400px at 0% 100%, rgba(76, 175, 125, 0.1), transparent 60%),
      #fbf5ec;
    color: #2b1a12;
    font-family: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  }

  /* ===== Sidebar ===== */
  .admin-sidebar {
    position: sticky;
    top: 0;
    align-self: flex-start;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    width: 260px;
    height: 100vh;
    padding: 22px 16px;
    border-right: 1px solid rgba(255, 255, 255, 0.06);
    background:
      radial-gradient(280px 220px at 0% 0%, rgba(201, 129, 74, 0.3), transparent 70%),
      linear-gradient(180deg, #2b1a12, #1f120c);
    color: #d9cbbd;
  }

  .admin-brand {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0 6px 28px;
    color: #fff;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 22px;
    font-weight: 900;
    white-space: nowrap;
  }

  .admin-mascot svg {
    display: block;
    width: 40px;
    height: 40px;
    transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .admin-brand:hover .admin-mascot svg {
    transform: rotate(-12deg) scale(1.08);
  }

  .admin-brand-accent {
    color: #c9814a;
  }

  .admin-nav-label {
    margin: 0 14px 10px;
    color: rgba(217, 203, 189, 0.55);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }

  .admin-nav {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
  }

  .admin-link {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 14px;
    color: #d9cbbd;
    font-size: 14.5px;
    font-weight: 500;
    text-decoration: none;
    transition: background 0.2s, color 0.2s, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .admin-link svg {
    flex-shrink: 0;
  }

  .admin-link:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
    transform: translateX(3px);
  }

  .admin-link.active {
    background: #c9814a;
    color: #2b1a12;
    font-weight: 700;
    transform: none;
  }

  .admin-link:focus-visible,
  .admin-logout:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
  }

  .admin-footer {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 6px 0;
    border-top: 1px solid rgba(255, 255, 255, 0.1);
  }

  .admin-avatar {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: #c9814a;
    color: #2b1a12;
    font-weight: 700;
  }

  .admin-user {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: #fff;
    font-size: 14px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .admin-logout {
    display: flex;
    padding: 8px;
    border: none;
    border-radius: 10px;
    background: transparent;
    color: #d9cbbd;
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }

  .admin-logout:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #ff9a8f;
  }

  /* ----- Nhóm Sản phẩm (Product + Category) ----- */
  .admin-group-toggle {
    width: 100%;
    border: none;
    background: transparent;
    font: inherit;
    font-size: 14.5px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
  }

  .admin-group-toggle.in-group {
    color: #fff;
  }

  .admin-chevron {
    display: flex;
    margin-left: auto;
    transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .admin-group-toggle[aria-expanded='true'] .admin-chevron {
    transform: rotate(180deg);
  }

  .admin-sub {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .admin-sub.open {
    grid-template-rows: 1fr;
  }

  .admin-sub-inner {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-height: 0;
    overflow: hidden;
  }

  .admin-sub.open .admin-sub-inner {
    padding-top: 4px;
  }

  .admin-sublink {
    margin-left: 16px;
    padding: 10px 14px;
    font-size: 14px;
  }

  .admin-group-toggle:focus-visible {
    outline: 2px solid #fff;
    outline-offset: 2px;
  }

  /* ===== Nội dung bên phải (dùng chung cho các trang admin) ===== */
  .admin-content {
    flex: 1;
    min-width: 0;
    padding: 36px 40px;
  }

  .admin-page-head {
    margin-bottom: 22px;
  }

  .admin-eyebrow {
    display: block;
    color: #a8642f;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.22em;
    text-transform: uppercase;
  }

  .admin-page-title {
    margin: 4px 0 6px;
    color: #2b1a12;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 36px;
    font-weight: 900;
    line-height: 1.05;
  }

  .admin-page-sub {
    margin: 0;
    color: #7a6a5e;
    font-size: 14px;
  }

  .admin-card {
    padding: 24px;
    border: 1px solid rgba(43, 26, 18, 0.06);
    border-radius: 20px;
    background: #fffaf2;
    color: #7a6a5e;
    box-shadow: 0 10px 30px -16px rgba(43, 26, 18, 0.35);
  }

  .admin-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 56px 24px;
    text-align: center;
  }

  .admin-empty strong {
    color: #2b1a12;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 22px;
  }

  .admin-empty p {
    max-width: 380px;
    margin: 0;
    font-size: 14.5px;
    line-height: 1.6;
  }

  /* ===== Thông báo xác nhận thoát ===== */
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
    .logout-confirm {
      animation: none;
    }
  }

  /* ===== Responsive: sidebar thu gọn chỉ còn icon ===== */
  @media (max-width: 800px) {
    .admin-sidebar {
      width: 76px;
      padding: 18px 10px;
    }

    .admin-brand {
      justify-content: center;
      margin: 0 0 22px;
    }

    .admin-brand-text,
    .admin-nav-label,
    .admin-link-label,
    .admin-user {
      display: none;
    }

    .admin-link {
      justify-content: center;
      padding: 12px 0;
    }

    .admin-group-toggle {
      display: none;
    }

    .admin-sub {
      transition: none;
    }

    .admin-sub-inner {
      gap: 4px;
    }

    .admin-sublink {
      margin-left: 0;
      padding: 12px 0;
    }

    .admin-footer {
      flex-direction: column;
      padding: 14px 0 0;
    }

    .admin-content {
      padding: 24px 16px;
    }

    .admin-page-title {
      font-size: 30px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .admin-link,
    .admin-mascot svg,
    .admin-chevron,
    .admin-sub {
      transition: none;
    }

    .admin-link:hover {
      transform: none;
    }
  }
`;

// Thông báo nhỏ ở trên cùng màn hình hỏi xác nhận thoát khỏi trang quản lí
function LogoutConfirm(props: { onConfirm: () => void; onCancel: () => void }): React.ReactElement {
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Mặc định focus vào "Không" để tránh lỡ tay bấm Enter là thoát
  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return h(
    "div",
    { className: "logout-confirm", role: "alertdialog", "aria-labelledby": "logout-confirm-text" },
    h("p", { id: "logout-confirm-text", className: "logout-confirm-text" }, "Bạn có muốn thoát khỏi trang quản lí không?"),
    h(
      "div",
      { className: "logout-confirm-actions" },
      h("button", { className: "confirm-yes", type: "button", onClick: props.onConfirm }, "Có"),
      h("button", { className: "confirm-no", type: "button", ref: cancelRef, onClick: props.onCancel }, "Không")
    )
  );
}

export default function Admin(): React.ReactElement | null {
  const navigate = useNavigate();
  const user = useMemo(getStoredUser, []);
  const isAdmin = user?.role === "admin";

  // Nhóm "Sản phẩm" (Product + Category): tự mở khi đang ở một trong hai trang đó
  const location = useLocation();
  const compact = useCompact();
  const inProducts = location.pathname.startsWith("/admin/product") || location.pathname.startsWith("/admin/category");
  const [productsOpen, setProductsOpen] = useState<boolean>(inProducts);

  useEffect(() => {
    if (inProducts) {
      setProductsOpen(true);
    }
  }, [inProducts]);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState<boolean>(false);

  // Nhấn Esc để đóng thông báo (tương đương chọn "Không")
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

  // Chỉ tài khoản admin mới vào được trang này
  useEffect(() => {
    if (!user) {
      navigate("/login", { replace: true });
    } else if (!isAdmin) {
      navigate("/home", { replace: true });
    }
  }, [user, isAdmin, navigate]);

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  if (!isAdmin) {
    return null;
  }

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "div",
      { className: "admin-layout" },

      // Sidebar dọc bên trái
      h(
        "aside",
        { className: "admin-sidebar" },
        h(
          "div",
          { className: "admin-brand" },
          h("span", { className: "admin-mascot" }, h(AdminMascot)),
          h("span", { className: "admin-brand-text" }, "Eyyo ", h("span", { className: "admin-brand-accent" }, "Admin"))
        ),

        h("p", { className: "admin-nav-label" }, "Quản lý"),

        h(
          "nav",
          { className: "admin-nav", "aria-label": "Menu quản trị" },
          sidebarLink("/admin", "Bảng điều khiển", DashboardIcon, { end: true }),

          // Nhóm Sản phẩm gộp Product và Category
          h(
            "div",
            { className: "admin-group" },
            h(
              "button",
              {
                className: inProducts ? "admin-link admin-group-toggle in-group" : "admin-link admin-group-toggle",
                type: "button",
                title: "Sản phẩm",
                "aria-expanded": productsOpen,
                "aria-controls": "admin-sub-products",
                onClick: () => setProductsOpen((open) => !open),
              },
              h(LayersIcon),
              h("span", { className: "admin-link-label" }, "Phân Loại"),
              h("span", { className: "admin-chevron", "aria-hidden": true }, h(ChevronDownIcon))
            ),
            h(
              "div",
              { id: "admin-sub-products", className: productsOpen || compact ? "admin-sub open" : "admin-sub" },
              h(
                "div",
                { className: "admin-sub-inner", inert: !productsOpen && !compact },
                sidebarLink("/admin/product", "Sản phẩm", ProductIcon, { sub: true }),
                sidebarLink("/admin/category", "Danh mục", CategoryIcon, { sub: true })
              )
            )
          ),

          sidebarLink("/admin/user-account", "Quản lí Người Dùng", UserAccountIcon),
          sidebarLink("/admin/contact", "Thông tin liên hệ", ContactIcon),
          sidebarLink("/admin/buy-cart", "Đơn hàng", BuyCartIcon)
        ),

        h(
          "div",
          { className: "admin-footer" },
          h("span", { className: "admin-avatar", "aria-hidden": true }, (user?.name ?? "A").charAt(0).toUpperCase()),
          h("span", { className: "admin-user" }, user?.name ?? "Admin"),
          h(
            "button",
            { className: "admin-logout", type: "button", title: "Đăng xuất", "aria-label": "Đăng xuất", onClick: () => setShowLogoutConfirm(true) },
            h(LogoutIcon)
          )
        )
      ),

      // Nội dung của trang con (Dashboard, Product, User Account, Category)
      h("main", { className: "admin-content" }, h(Outlet))
    ),

    // Thông báo xác nhận thoát (Có: về /login, Không: ở lại trang admin)
    showLogoutConfirm
      ? h(LogoutConfirm, { onConfirm: handleLogout, onCancel: () => setShowLogoutConfirm(false) })
      : null
  );
}