import React, { useEffect, useMemo, useRef, useState } from "react";
import { Chart, registerables } from "chart.js";
import type { ChartConfiguration } from "chart.js";

// Đăng ký các loại biểu đồ của Chart.js (pie, bar, line...) và đặt font, màu chữ mặc định
Chart.register(...registerables);
Chart.defaults.font.family = "'Be Vietnam Pro', Arial, sans-serif";
Chart.defaults.color = "#7a6a5e";

const h = React.createElement;

const API_URL = "http://localhost:3000";

interface Product {
  id: number;
  name: string;
  image: string;
  price: number;
  category: string;
  quantity: number;
  description: string;
}

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

// Dữ liệu trả về từ /api/data (đọc trực tiếp từ data.json, đã bỏ mật khẩu)
interface DashboardData {
  products: Product[];
  user: User[];
}

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  user: "Người dùng",
};

const PIE_COLORS = ["#2b1a12", "#c9814a", "#2f6f4f", "#e5563d"];

// Hai nhóm sản phẩm hiển thị ở biểu đồ cột
const CATEGORY_STYLES = [
  { key: "coffee", label: "Coffee", color: "#c68b59" },
  { key: "tea", label: "Tea", color: "#3fae7a" },
];

const vndFormatter = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });

function toPercent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

function isCategory(product: Product, key: string): boolean {
  return product.category.trim().toLowerCase() === key;
}

// Người dùng bật "giảm chuyển động" thì tắt hiệu ứng của biểu đồ
function getAnimation() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return reduce ? (false as const) : { duration: 700 };
}

/* ========== Cấu hình 3 biểu đồ ========== */

// 1. Biểu đồ tròn: tỷ lệ người dùng theo vai trò
function buildUserPie(users: User[]): ChartConfiguration | null {
  if (users.length === 0) {
    return null;
  }

  const counts = new Map<string, number>();
  users.forEach((user) => counts.set(user.role, (counts.get(user.role) ?? 0) + 1));

  const roles = Array.from(counts.keys());
  const total = users.length;

  return {
    type: "pie",
    data: {
      labels: roles.map((role) => {
        const count = counts.get(role) ?? 0;
        return `${ROLE_LABELS[role] ?? role}: ${count} (${toPercent(count, total)}%)`;
      }),
      datasets: [
        {
          data: roles.map((role) => counts.get(role) ?? 0),
          backgroundColor: roles.map((_, i) => PIE_COLORS[i % PIE_COLORS.length]),
          borderColor: "#fff",
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getAnimation(),
      plugins: {
        legend: { position: "bottom" },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const value = Number(ctx.raw);
              return ` ${value} người (${toPercent(value, total)}%)`;
            },
          },
        },
      },
    },
  };
}

// 2. Biểu đồ cột: số lượng (quantity) của từng sản phẩm Coffee và Tea
function buildProductBar(products: Product[]): ChartConfiguration | null {
  const items = CATEGORY_STYLES.flatMap((c) => products.filter((p) => isCategory(p, c.key)));

  if (items.length === 0) {
    return null;
  }

  return {
    type: "bar",
    data: {
      labels: items.map((p) => p.name),
      // Mỗi nhóm là một dataset riêng để có chú giải màu Coffee / Tea
      datasets: CATEGORY_STYLES.map((c) => ({
        label: c.label,
        data: items.map((p) => (isCategory(p, c.key) ? p.quantity : null)),
        backgroundColor: c.color,
        borderRadius: 6,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getAnimation(),
      scales: {
        x: { stacked: true, grid: { display: false }, ticks: { autoSkip: false, maxRotation: 60 } },
        y: { stacked: true, beginAtZero: true, title: { display: true, text: "Số lượng" }, ticks: { precision: 0 } },
      },
      plugins: {
        legend: { position: "top" },
        tooltip: {
          filter: (item) => item.raw !== null,
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw} sản phẩm`,
          },
        },
      },
    },
  };
}

// 3. Biểu đồ trực quan (to nhất): cột + đường
//    Cột = giá trị tồn kho (giá x số lượng) của từng sản phẩm, xếp từ cao đến thấp
//    Đường = tỷ trọng cộng dồn (%) so với tổng giá trị
function buildOverview(products: Product[]): ChartConfiguration | null {
  if (products.length === 0) {
    return null;
  }

  const rows = products
    .map((p) => ({ name: p.name, value: p.price * p.quantity }))
    .sort((a, b) => b.value - a.value);

  const total = rows.reduce((sum, row) => sum + row.value, 0);
  let running = 0;
  const cumulative = rows.map((row) => {
    running += row.value;
    return toPercent(running, total);
  });

  return {
    type: "bar",
    data: {
      labels: rows.map((row) => row.name),
      datasets: [
        {
          type: "bar",
          label: "Giá trị tồn kho (₫)",
          data: rows.map((row) => row.value),
          backgroundColor: "#a8642f",
          borderRadius: 6,
          yAxisID: "y",
          order: 2,
        },
        {
          type: "line",
          label: "Tỷ trọng cộng dồn (%)",
          data: cumulative,
          borderColor: "#2f6f4f",
          backgroundColor: "#2f6f4f",
          tension: 0.3,
          pointRadius: 4,
          yAxisID: "y1",
          order: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: getAnimation(),
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 60 } },
        y: {
          beginAtZero: true,
          title: { display: true, text: "Giá trị tồn kho (nghìn ₫)" },
          ticks: { callback: (value) => `${Number(value) / 1000}` },
        },
        y1: {
          position: "right",
          min: 0,
          max: 100,
          title: { display: true, text: "Tỷ trọng cộng dồn" },
          grid: { drawOnChartArea: false },
          ticks: { callback: (value) => `${value}%` },
        },
      },
      plugins: {
        legend: { position: "top" },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const isLine = (ctx.dataset as { yAxisID?: string }).yAxisID === "y1";
              return isLine
                ? ` ${ctx.dataset.label}: ${ctx.raw}%`
                : ` ${ctx.dataset.label}: ${vndFormatter.format(Number(ctx.raw))}`;
            },
          },
        },
      },
    },
  };
}

/* ========== Component ========== */

// Vẽ một biểu đồ Chart.js lên thẻ canvas
function ChartCanvas(props: { config: ChartConfiguration; label: string }): React.ReactElement {
  const { config, label } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const chart = new Chart(canvas, config);

    // Dọn dẹp: hủy biểu đồ cũ khi dữ liệu đổi hoặc rời trang
    return () => chart.destroy();
  }, [config]);

  return h("canvas", { ref: canvasRef, role: "img", "aria-label": label });
}

// Khung thẻ chứa một biểu đồ
function ChartCard(props: {
  title: string;
  subtitle: string;
  config: ChartConfiguration | null;
  className?: string;
}): React.ReactElement {
  const { title, subtitle, config, className } = props;

  return h(
    "article",
    { className: className ? `admin-card dash-card ${className}` : "admin-card dash-card" },
    h("h2", { className: "dash-card-title" }, title),
    h("p", { className: "dash-card-sub" }, subtitle),
    h(
      "div",
      { className: "dash-chart" },
      config ? h(ChartCanvas, { config, label: `${title}. ${subtitle}` }) : h("p", { className: "dash-empty" }, "Chưa có dữ liệu.")
    )
  );
}

const styles = `
  .dash-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    gap: 20px;
  }

  .dash-wide {
    grid-column: 1 / -1;
  }

  .dash-card-title {
    margin: 0 0 4px;
    font-family: 'Playfair Display', Georgia, 'Times New Roman', serif;
    font-size: 20px;
    color: #2b1a12;
  }

  .dash-card-sub {
    margin: 0 0 16px;
    font-size: 13px;
    line-height: 1.5;
  }

  .dash-chart {
    position: relative;
    height: 320px;
  }

  .dash-wide .dash-chart {
    height: 420px;
  }

  .dash-empty,
  .dash-status {
    margin: 0;
    font-size: 15px;
  }

  .dash-error {
    color: #b3261e;
  }

  @media (max-width: 1000px) {
    .dash-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 600px) {
    .dash-chart {
      height: 280px;
    }

    .dash-wide .dash-chart {
      height: 340px;
    }
  }
`;

export default function Dashboard(): React.ReactElement {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Lấy dữ liệu từ server (data.json)
  useEffect(() => {
    const controller = new AbortController();

    const loadData = async () => {
      try {
        const response = await fetch(`${API_URL}/api/data`, { signal: controller.signal });

        if (!response.ok) {
          throw new Error("Không thể tải dữ liệu thống kê!");
        }

        setData(await response.json());
        setIsLoading(false);
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        setErrorMessage(error instanceof Error ? error.message : "Không thể kết nối đến máy chủ!");
        setIsLoading(false);
      }
    };

    loadData();
    return () => controller.abort();
  }, []);

  // useMemo giữ nguyên cấu hình, để biểu đồ không bị vẽ lại mỗi lần render
  const userPie = useMemo(() => (data ? buildUserPie(data.user) : null), [data]);
  const productBar = useMemo(() => (data ? buildProductBar(data.products) : null), [data]);
  const overview = useMemo(() => (data ? buildOverview(data.products) : null), [data]);

  let content: React.ReactNode;

  if (isLoading) {
    content = h("div", { className: "admin-card" }, h("p", { className: "dash-status" }, "Đang tải dữ liệu..."));
  } else if (errorMessage || !data) {
    content = h(
      "div",
      { className: "admin-card" },
      h("p", { className: "dash-status dash-error" }, errorMessage || "Không có dữ liệu!")
    );
  } else {
    content = h(
      "div",
      { className: "dash-grid" },

      // Hàng 1: biểu đồ tròn + biểu đồ cột
      h(ChartCard, {
        title: "Tỷ lệ người dùng",
        subtitle: `Tổng cộng ${data.user.length} tài khoản, chia theo vai trò`,
        config: userPie,
      }),
      h(ChartCard, {
        title: "Số lượng sản phẩm Coffee và Tea",
        subtitle: "Số lượng (quantity) còn lại của từng sản phẩm",
        config: productBar,
      }),

      // Hàng 2: biểu đồ trực quan (to nhất)
      h(ChartCard, {
        className: "dash-wide",
        title: "Biểu đồ trực quan",
        subtitle:
          "Cột: giá trị tồn kho (giá x số lượng) của từng sản phẩm, xếp từ cao đến thấp. Đường: tỷ trọng cộng dồn so với tổng giá trị.",
        config: overview,
      })
    );
  }

  return h(
    React.Fragment,
    null,
    h("style", null, styles),
    h(
      "section",
      null,
      h(
        "div",
        { className: "admin-page-head" },
        h("span", { className: "admin-eyebrow" }, "Tổng quan"),
        h("h1", { className: "admin-page-title" }, "Dashboard"),
        h("p", { className: "admin-page-sub" }, "Số liệu tài khoản và sản phẩm của cửa hàng")
      ),
      content
    )
  );
}