import React from "react";

const h = React.createElement;

// Biểu tượng giỏ hàng trong khung trang trống
const CartIllustration = () =>
  h(
    "svg",
    { width: 56, height: 56, viewBox: "0 0 64 64", fill: "none", "aria-hidden": true },
    h("circle", { key: 1, cx: 32, cy: 32, r: 30, fill: "#e4efe0" }),
    h("path", {
      key: 2,
      d: "M16 20h6l4 17a3 3 0 0 0 3 2.3h13a3 3 0 0 0 3-2.3L47 26H24",
      stroke: "#1f4d37",
      strokeWidth: 2.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
    }),
    h("circle", { key: 3, cx: 30, cy: 46, r: 2.6, fill: "#4caf7d" }),
    h("circle", { key: 4, cx: 42, cy: 46, r: 2.6, fill: "#4caf7d" })
  );

export default function BuyCart(): React.ReactElement {
  return h(
    "section",
    null,
    h(
      "div",
      { className: "admin-page-head" },
      h("span", { className: "admin-eyebrow" }, "Quản lý"),
      h("h1", { className: "admin-page-title" }, "Buy Cart"),
      h("p", { className: "admin-page-sub" }, "Giỏ hàng và đơn mua của khách")
    ),
    h(
      "div",
      { className: "admin-card admin-empty" },
      h(CartIllustration),
      h("strong", null, "Đang xây dựng"),
      h("p", null, "Trang quản lý giỏ hàng và đơn mua sẽ có ở đây. Bạn quay lại sau nhé!")
    )
  );
}