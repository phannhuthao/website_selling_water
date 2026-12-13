import React, { useEffect, useState } from "react";

const h = React.createElement;

const API_URL = "http://localhost:3000";
const PAGE_SIZE = 7; // mỗi trang hiển thị 7 sản phẩm

interface Product {
  id: number;
  name: string;
  image: string;
  price: number;
  category: string;
  quantity: number;
  description: string;
}

const vndFormatter = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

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

const PlusIcon = () =>
  h(
    "svg",
    {
      width: 18,
      height: 18,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2.5,
      strokeLinecap: "round",
      "aria-hidden": true,
    },
    h("line", { key: 1, x1: 12, y1: 5, x2: 12, y2: 19 }),
    h("line", { key: 2, x1: 5, y1: 12, x2: 19, y2: 12 })
  );

const styles = `
  .pr-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 16px;
    margin-bottom: 22px;
  }

  .pr-head .admin-page-head {
    margin-bottom: 0;
  }

  .pr-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 22px;
    border: none;
    border-radius: 999px;
    background: #2b1a12;
    color: #fbf5ec;
    font: inherit;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s, transform 0.2s;
  }

  .pr-add-btn:hover {
    background: #a8642f;
    transform: translateY(-1px);
  }

  .pr-card {
    overflow: hidden;
    border: 1px solid rgba(43, 26, 18, 0.06);
    border-radius: 20px;
    background: #fffaf2;
    box-shadow: 0 10px 30px -16px rgba(43, 26, 18, 0.35);
  }

  .pr-table-wrap {
    overflow-x: auto;
  }

  .pr-table {
    width: 100%;
    min-width: 820px;
    border-collapse: collapse;
    font-size: 14.5px;
  }

  .pr-table th {
    padding: 14px 16px;
    background: #f3e8d8;
    color: #2b1a12;
    font-size: 12px;
    letter-spacing: 0.08em;
    text-align: left;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .pr-table td {
    padding: 12px 16px;
    border-bottom: 1px solid rgba(43, 26, 18, 0.08);
    color: #2b1a12;
    vertical-align: middle;
  }

  .pr-table tbody tr:last-child td {
    border-bottom: none;
  }

  .pr-table tbody tr:hover {
    background: #fbf3e6;
  }

  .pr-thumb {
    display: block;
    width: 56px;
    height: 56px;
    border-radius: 12px;
    background: #f3e8d8;
    object-fit: cover;
  }

  .pr-name {
    max-width: 280px;
    font-weight: 600;
  }

  .pr-price {
    color: #a8642f;
    font-weight: 700;
    white-space: nowrap;
  }

  .pr-cat {
    display: inline-block;
    padding: 3px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .pr-cat.coffee {
    background: #f1dfcb;
    color: #6b3f1d;
  }

  .pr-cat.tea {
    background: #e4efe0;
    color: #1f4d37;
  }

  .pr-cat.other {
    background: #ece8e3;
    color: #5b5148;
  }

  .pr-qty {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
  }

  .pr-soldout {
    display: inline-block;
    margin-left: 8px;
    padding: 2px 10px;
    border-radius: 999px;
    background: #fbe3df;
    color: #8f2418;
    font-size: 12px;
    font-weight: 700;
  }

  .pr-col-actions {
    width: 1%;
    white-space: nowrap;
  }

  .pr-actions {
    display: flex;
    gap: 8px;
  }

  .pr-btn {
    padding: 7px 14px;
    border: none;
    border-radius: 8px;
    font: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.2s;
  }

  .pr-btn.edit {
    background: #1f8a4c;
    color: #fff;
  }

  .pr-btn.edit:hover {
    background: #17703c;
  }

  .pr-btn.delete {
    background: #d32f2f;
    color: #fff;
  }

  .pr-btn.delete:hover {
    background: #b71c1c;
  }

  .pr-status {
    padding: 28px 16px;
    color: #7a6a5e;
    text-align: center;
  }

  .pr-error {
    color: #b3261e;
  }

  /* ----- Phân trang ----- */
  .pr-pagination {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 20px;
    padding: 16px 20px;
    border-top: 1px solid rgba(43, 26, 18, 0.08);
    background: #fffaf2;
  }

  .pr-range {
    margin: 0;
    color: #7a6a5e;
    font-size: 13.5px;
  }

  .pr-pages {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .pr-page-btn {
    min-width: 38px;
    height: 38px;
    padding: 0 12px;
    border: 1.5px solid rgba(43, 26, 18, 0.18);
    border-radius: 10px;
    background: #fff;
    color: #2b1a12;
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.2s, color 0.2s, border-color 0.2s;
  }

  .pr-page-btn:hover:not(:disabled):not([aria-current]) {
    border-color: #a8642f;
    color: #a8642f;
  }

  .pr-page-btn[aria-current='page'] {
    border-color: #2b1a12;
    background: #2b1a12;
    color: #fbf5ec;
    cursor: default;
  }

  .pr-page-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .pr-dots {
    padding: 0 4px;
    color: #7a6a5e;
  }

  .pr-add-btn:focus-visible,
  .pr-btn:focus-visible,
  .pr-page-btn:focus-visible {
    outline: 2px solid #a8642f;
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .pr-add-btn {
      transition: none;
    }
  }
`;

export default function Product(): React.ReactElement {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [page, setPage] = useState<number>(1);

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

  // Phân trang: mỗi trang 7 sản phẩm
  const total = products.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = products.slice(start, start + PAGE_SIZE);

  // Dòng hiển thị trạng thái (đang tải, lỗi, chưa có sản phẩm)
  const statusRow = (text: string, isError = false) =>
    h("tr", null, h("td", { colSpan: 6, className: isError ? "pr-status pr-error" : "pr-status" }, text));

  let rows: React.ReactNode;

  if (isLoading) {
    rows = statusRow("Đang tải danh sách sản phẩm...");
  } else if (errorMessage) {
    rows = statusRow(errorMessage, true);
  } else if (total === 0) {
    rows = statusRow("Chưa có sản phẩm nào.");
  } else {
    rows = pageItems.map((product) => {
      const category = product.category.trim().toLowerCase();
      const theme = category === "coffee" || category === "tea" ? category : "other";

      return h(
        "tr",
        { key: product.id },
        h("td", null, h("img", { className: "pr-thumb", src: product.image, alt: "", loading: "lazy" })),
        h("td", { className: "pr-name" }, product.name),
        h("td", { className: "pr-price" }, vndFormatter.format(product.price)),
        h("td", null, h("span", { className: `pr-cat ${theme}` }, product.category)),
        h(
          "td",
          null,
          h("span", { className: "pr-qty" }, product.quantity),
          product.quantity <= 0 ? h("span", { className: "pr-soldout" }, "Hết hàng") : null
        ),

        // Cột chức năng: mới là giao diện, chưa gắn logic
        h(
          "td",
          { className: "pr-col-actions" },
          h(
            "div",
            { className: "pr-actions" },
            h("button", { className: "pr-btn edit", type: "button", "aria-label": `Chỉnh sửa sản phẩm ${product.name}` }, "Chỉnh sửa"),
            h("button", { className: "pr-btn delete", type: "button", "aria-label": `Xóa sản phẩm ${product.name}` }, "Xóa")
          )
        )
      );
    });
  }

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "section",
      null,

      // Tiêu đề + nút Thêm
      h(
        "div",
        { className: "pr-head" },
        h(
          "div",
          { className: "admin-page-head" },
          h("span", { className: "admin-eyebrow" }, "Quản lý"),
          h("h1", { className: "admin-page-title" }, "Product"),
          h("p", { className: "admin-page-sub" }, isLoading || errorMessage ? "Danh sách sản phẩm" : `${total} sản phẩm`)
        ),
        h("button", { className: "pr-add-btn", type: "button" }, h(PlusIcon), "Thêm")
      ),

      h(
        "div",
        { className: "pr-card" },

        // Bảng sản phẩm
        h(
          "div",
          { className: "pr-table-wrap" },
          h(
            "table",
            { className: "pr-table", "aria-label": "Danh sách sản phẩm" },
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col" }, "Hình ảnh"),
                h("th", { scope: "col" }, "Tên"),
                h("th", { scope: "col" }, "Giá"),
                h("th", { scope: "col" }, "Danh mục"),
                h("th", { scope: "col" }, "Số lượng"),
                h("th", { scope: "col", className: "pr-col-actions" }, "Chức năng")
              )
            ),
            h("tbody", null, rows)
          )
        ),

        // Phân trang
        !isLoading && !errorMessage && total > 0
          ? h(
              "nav",
              { className: "pr-pagination", "aria-label": "Phân trang sản phẩm" },
              h("p", { className: "pr-range" }, `Hiển thị ${start + 1}–${Math.min(start + PAGE_SIZE, total)} trên ${total} sản phẩm`),
              totalPages > 1
                ? h(
                    "div",
                    { className: "pr-pages" },
                    h(
                      "button",
                      { className: "pr-page-btn", type: "button", disabled: currentPage === 1, onClick: () => setPage(currentPage - 1) },
                      "Trước"
                    ),
                    ...getPageList(currentPage, totalPages).map((item, index) =>
                      item === "…"
                        ? h("span", { key: `dots-${index}`, className: "pr-dots", "aria-hidden": true }, "…")
                        : h(
                            "button",
                            {
                              key: item,
                              className: "pr-page-btn",
                              type: "button",
                              "aria-label": `Trang ${item}`,
                              "aria-current": item === currentPage ? "page" : undefined,
                              onClick: () => setPage(item),
                            },
                            item
                          )
                    ),
                    h(
                      "button",
                      { className: "pr-page-btn", type: "button", disabled: currentPage === totalPages, onClick: () => setPage(currentPage + 1) },
                      "Sau"
                    )
                  )
                : null
            )
          : null
      )
    )
  );
}