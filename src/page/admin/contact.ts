import React from "react";

const h = React.createElement;

// Biểu tượng phong thư trong khung trang trống
const MailIcon = () =>
  h(
    "svg",
    { width: 56, height: 56, viewBox: "0 0 64 64", fill: "none", "aria-hidden": true },
    h("circle", { key: 1, cx: 32, cy: 32, r: 30, fill: "#f1dfcb" }),
    h("rect", { key: 2, x: 15, y: 20, width: 34, height: 24, rx: 4, fill: "#fffaf2", stroke: "#6b4a3a", strokeWidth: 2.5 }),
    h("path", { key: 3, d: "M16 23L32 35L48 23", stroke: "#c9814a", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" })
  );

export default function Contact(): React.ReactElement {
  return h(
    "section",
    null,
    h(
      "div",
      { className: "admin-page-head" },
      h("span", { className: "admin-eyebrow" }, "Quản lý"),
      h("h1", { className: "admin-page-title" }, "Contact"),
      h("p", { className: "admin-page-sub" }, "Liên hệ từ khách hàng")
    ),
    h(
      "div",
      { className: "admin-card admin-empty" },
      h(MailIcon),
      h("strong", null, "Đang xây dựng"),
      h("p", null, "Trang quản lý liên hệ sẽ có ở đây. Bạn quay lại sau nhé!")
    )
  );
}