import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const h = React.createElement;


/**
 * Khung giao diện dùng chung cho trang Login và Register:
 * bên trái là tấm hình minh họa (nền nâu cho cà phê, nền xanh cho trà), bên phải là form.
 */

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

const EyeIcon = () =>
  icon(
    h("path", { key: 1, d: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" }),
    h("circle", { key: 2, cx: 12, cy: 12, r: 3 })
  );

const EyeOffIcon = () =>
  icon(
    h("path", {
      key: 1,
      d: "M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24",
    }),
    h("line", { key: 2, x1: 1, y1: 1, x2: 23, y2: 23 })
  );

const ArrowIcon = () =>
  icon(h("line", { key: 1, x1: 5, y1: 12, x2: 19, y2: 12 }), h("polyline", { key: 2, points: "12 5 19 12 12 19" }));

// Nhân vật ly trà sữa (cùng nhân vật với trang Home), nắp ly màu caramel để nổi trên nền tối
const AuthMascot = () =>
  h(
    "svg",
    { width: 38, height: 38, viewBox: "0 0 64 64", "aria-hidden": true },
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

// Hình minh họa: ly cà phê có mặt cười, ly trà đá, hơi nóng bay lên, hạt cà phê và lá trà lơ lửng
const ART_SVG = `<svg viewBox="0 0 520 460" aria-hidden="true" focusable="false">
  <defs>
    <g id="au-bean"><ellipse rx="13" ry="19" fill="#c9814a"/><path d="M-6 -9q10 9 0 18" stroke="#2b1a12" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
    <g id="au-leaf"><path d="M0 0C10-22 36-26 52-8C42 14 16 20 0 0Z" fill="#7cc18f"/><path d="M4-2Q26-8 46-8" stroke="#1f4d37" stroke-width="2" fill="none" stroke-linecap="round"/></g>
  </defs>
  <circle cx="260" cy="240" r="196" fill="#fffaf2" fill-opacity=".07"/>
  <circle cx="260" cy="240" r="142" fill="#fffaf2" fill-opacity=".08"/>
  <g transform="translate(70 130) rotate(25)"><g class="au-float" style="--s:0;--r:20deg"><use href="#au-bean"/></g></g>
  <g transform="translate(470 90) rotate(-30)"><g class="au-float" style="--s:1;--r:-16deg"><use href="#au-bean"/></g></g>
  <g transform="translate(50 340) rotate(60)"><g class="au-float" style="--s:2;--r:24deg"><use href="#au-bean"/></g></g>
  <g transform="translate(110 52) rotate(-25)"><g class="au-float" style="--s:3;--r:-10deg"><use href="#au-leaf"/></g></g>
  <g transform="translate(436 392) rotate(20)"><g class="au-float" style="--s:4;--r:14deg"><use href="#au-leaf"/></g></g>
  <g class="au-cup">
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
    <path class="au-steam" style="--s:0" d="M168 230c-14-18 14-32 0-52"/>
    <path class="au-steam" style="--s:1" d="M206 224c-14-18 14-32 0-52"/>
    <path class="au-steam" style="--s:2" d="M244 230c-14-18 14-32 0-52"/>
  </g>
</svg>`;

const AUTH_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700&family=Playfair+Display:wght@600;700;900&display=swap');

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: #fbf5ec;
}

.au-page {
  --cream: #fbf5ec;
  --cream-2: #f3e8d8;
  --milk: #fffaf2;
  --espresso: #2b1a12;
  --caramel: #c9814a;
  --caramel-dark: #a8642f;
  --muted: #7a6a5e;
  --serif: 'Playfair Display', Georgia, 'Times New Roman', serif;
  --sans: 'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 32px 20px;
  background:
    radial-gradient(900px 520px at 88% 8%, rgba(201, 129, 74, 0.24), transparent 62%),
    radial-gradient(700px 420px at 4% 96%, rgba(76, 175, 125, 0.2), transparent 62%),
    var(--cream);
  color: var(--espresso);
  font-family: var(--sans);
}

.au-page a:focus-visible,
.au-page button:focus-visible {
  outline: 2px solid var(--caramel-dark);
  outline-offset: 2px;
}

.au-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
  width: min(1000px, 100%);
  min-height: 620px;
  overflow: hidden;
  border-radius: 28px;
  background: var(--milk);
  box-shadow: 0 30px 80px -30px rgba(43, 26, 18, 0.45);
  animation: au-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) both;
}

@keyframes au-in {
  from {
    opacity: 0;
    transform: translateY(28px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* ----- Bên trái: hình minh họa ----- */
.au-art {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 20px;
  padding: 36px 36px 28px;
  overflow: hidden;
  color: var(--cream);
}

.au-art.coffee {
  background:
    radial-gradient(420px 300px at 82% 12%, rgba(201, 129, 74, 0.38), transparent 62%),
    linear-gradient(150deg, #2b1a12, #5a3825);
}

.au-art.tea {
  background:
    radial-gradient(420px 300px at 82% 12%, rgba(124, 193, 143, 0.34), transparent 62%),
    linear-gradient(150deg, #143527, #2f6f4f);
}

.au-brand {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--serif);
  font-size: 24px;
  font-weight: 900;
}

.au-brand svg {
  display: block;
  width: 38px;
  height: 38px;
}

.au-brand-light {
  color: var(--caramel);
}

.au-art-copy {
  position: relative;
  z-index: 1;
}

.au-art-title {
  margin: 0 0 10px;
  max-width: 340px;
  font-family: var(--serif);
  font-size: clamp(26px, 3vw, 34px);
  font-weight: 900;
  line-height: 1.18;
}

.au-art-sub {
  margin: 0;
  max-width: 320px;
  color: rgba(251, 245, 236, 0.8);
  font-size: 14.5px;
  line-height: 1.6;
}

.au-illustration {
  width: 100%;
  max-width: 400px;
  margin: 0 auto;
  aspect-ratio: 520 / 460;
}

.au-illustration svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.au-steam {
  fill: none;
  stroke: #e8d8c6;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 60 200;
  opacity: 0;
  animation: au-steam 3.2s ease-in-out infinite;
  animation-delay: calc(var(--s, 0) * 0.7s);
}

@keyframes au-steam {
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

.au-float {
  transform-box: fill-box;
  transform-origin: center;
  animation: au-floaty 6s ease-in-out infinite;
  animation-delay: calc(var(--s, 0) * -1.3s);
}

@keyframes au-floaty {
  0%,
  100% {
    transform: translateY(0) rotate(0deg);
  }
  50% {
    transform: translateY(-14px) rotate(var(--r, 12deg));
  }
}

.au-cup {
  animation: au-bob 5s ease-in-out infinite;
}

@keyframes au-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-9px);
  }
}

/* ----- Bên phải: form ----- */
.au-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 48px 52px;
}

.au-panel > *:not(.au-form),
.au-form > * {
  opacity: 0;
  transform: translateY(14px);
  animation: au-rise 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  animation-delay: calc(0.2s + var(--i, 0) * 0.07s);
}

@keyframes au-rise {
  to {
    opacity: 1;
    transform: none;
  }
}

.au-panel > :nth-child(1) { --i: 0; }
.au-panel > :nth-child(2) { --i: 1; }
.au-panel > :nth-child(3) { --i: 2; }
.au-panel > :nth-child(5) { --i: 9; }
.au-form > :nth-child(1) { --i: 3; }
.au-form > :nth-child(2) { --i: 4; }
.au-form > :nth-child(3) { --i: 5; }
.au-form > :nth-child(4) { --i: 6; }
.au-form > :nth-child(5) { --i: 7; }
.au-form > :nth-child(6) { --i: 8; }

.au-eyebrow {
  color: var(--caramel-dark);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.au-title {
  margin: 6px 0 8px;
  font-family: var(--serif);
  font-size: 40px;
  font-weight: 900;
  line-height: 1.05;
  letter-spacing: -0.01em;
}

.au-lead {
  margin: 0 0 26px;
  color: var(--muted);
  font-size: 15px;
  line-height: 1.6;
}

.au-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.au-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.au-field label {
  font-size: 13px;
  font-weight: 600;
}

.au-input-wrap {
  position: relative;
}

.au-input {
  width: 100%;
  padding: 13px 16px;
  border: 1.5px solid rgba(43, 26, 18, 0.18);
  border-radius: 14px;
  outline: none;
  background: #fff;
  color: var(--espresso);
  font: inherit;
  font-size: 15px;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.au-input::placeholder {
  color: #a39588;
}

.au-input:focus {
  border-color: var(--caramel);
  box-shadow: 0 0 0 4px rgba(201, 129, 74, 0.18);
}

.au-input.has-toggle {
  padding-right: 48px;
}

.au-toggle {
  position: absolute;
  top: 50%;
  right: 8px;
  display: flex;
  padding: 8px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transform: translateY(-50%);
  transition: background 0.2s, color 0.2s;
}

.au-toggle:hover {
  background: var(--cream-2);
  color: var(--espresso);
}

.au-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  margin-top: 6px;
  padding: 15px 20px;
  border: none;
  border-radius: 999px;
  background: var(--espresso);
  color: var(--cream);
  font: inherit;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background 0.2s;
}

.au-submit svg {
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}

.au-submit:hover:not(:disabled) {
  background: var(--caramel-dark);
}

.au-submit:hover:not(:disabled) svg {
  transform: translateX(4px);
}

.au-submit:disabled {
  background: #8d8177;
  cursor: not-allowed;
}

.au-error,
.au-success {
  margin: 0;
  padding: 11px 14px;
  border-radius: 12px;
  font-size: 14px;
  line-height: 1.5;
}

.au-error {
  background: #fbe3df;
  color: #8f2418;
}

.au-success {
  background: #e4efe0;
  color: #1f4d37;
}

.au-switch {
  margin: 22px 0 0;
  color: var(--muted);
  font-size: 14.5px;
  text-align: center;
}

.au-switch a {
  border-bottom: 2px solid var(--caramel);
  color: var(--espresso);
  font-weight: 700;
  text-decoration: none;
  transition: color 0.2s;
}

.au-switch a:hover {
  color: var(--caramel-dark);
}

@media (max-width: 860px) {
  .au-card {
    grid-template-columns: minmax(0, 1fr);
    min-height: 0;
  }

  .au-art {
    gap: 12px;
    padding: 24px 24px 22px;
  }

  .au-illustration,
  .au-art-sub {
    display: none;
  }

  .au-art-title {
    font-size: 24px;
  }

  .au-panel {
    padding: 32px 24px 36px;
  }

  .au-title {
    font-size: 34px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .au-card,
  .au-steam,
  .au-float,
  .au-cup {
    animation: none;
  }

  .au-steam {
    opacity: 0.6;
  }

  .au-panel > *:not(.au-form),
  .au-form > * {
    animation: none;
    opacity: 1;
    transform: none;
  }

  .au-submit svg {
    transition: none;
  }
}
`;

// Một ô nhập có nhãn; ô mật khẩu có nút hiện / ẩn mật khẩu
function AuthField(props: {
  id: string;
  label: string;
  type: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete: string;
}): React.ReactElement {
  const { id, label, type, value, onChange, placeholder, autoComplete } = props;
  const [visible, setVisible] = useState<boolean>(false);
  const isPassword = type === "password";

  return h(
    "div",
    { className: "au-field" },
    h("label", { htmlFor: id }, label),
    h(
      "div",
      { className: "au-input-wrap" },
      h("input", {
        id,
        className: isPassword ? "au-input has-toggle" : "au-input",
        type: isPassword && visible ? "text" : type,
        placeholder,
        autoComplete,
        value,
        required: true,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
      }),
      isPassword
        ? h(
            "button",
            {
              className: "au-toggle",
              type: "button",
              "aria-label": visible ? "Ẩn mật khẩu" : "Hiện mật khẩu",
              "aria-pressed": visible,
              onClick: () => setVisible((current) => !current),
            },
            visible ? h(EyeOffIcon) : h(EyeIcon)
          )
        : null
    )
  );
}

// Nút gửi form, có mũi tên trượt khi rê chuột
function AuthSubmit(props: { label: string; isLoading: boolean }): React.ReactElement {
  return h(
    "button",
    { className: "au-submit", type: "submit", disabled: props.isLoading },
    props.isLoading ? "Đang xử lý..." : props.label,
    props.isLoading ? null : h(ArrowIcon)
  );
}

// Khung chung: hình minh họa bên trái, phần tiêu đề + nội dung (form) bên phải
function AuthLayout(props: {
  tone: "coffee" | "tea";
  artTitle: string;
  artSub: string;
  eyebrow: string;
  title: string;
  lead: string;
  children?: React.ReactNode;
}): React.ReactElement {
  const { tone, artTitle, artSub, eyebrow, title, lead, children } = props;

  return h(
    React.Fragment,
    null,
    h("style", null, AUTH_CSS),
    h(
      "main",
      { className: "au-page" },
      h(
        "div",
        { className: "au-card" },
        h(
          "aside",
          { className: `au-art ${tone}` },
          h("div", { className: "au-brand" }, h(AuthMascot), h("span", null, "Eyyo ", h("span", { className: "au-brand-light" }, "Shop"))),
          h("div", { className: "au-illustration", "aria-hidden": true, dangerouslySetInnerHTML: { __html: ART_SVG } }),
          h("div", { className: "au-art-copy" }, h("p", { className: "au-art-title" }, artTitle), h("p", { className: "au-art-sub" }, artSub))
        ),
        h(
          "section",
          { className: "au-panel" },
          h("span", { className: "au-eyebrow" }, eyebrow),
          h("h1", { className: "au-title" }, title),
          h("p", { className: "au-lead" }, lead),
          children
        )
      )
    )
  );
}


function Register(): React.ReactElement {
  const navigate = useNavigate();
  const [name, setName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");

  // Giữ bộ hẹn giờ chuyển trang để hủy nếu người dùng rời trang trước đó
  const redirectTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        window.clearTimeout(redirectTimer.current);
      }
    };
  }, []);

  const formRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setErrorMessage("Vui lòng nhập tên!");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("Mật khẩu phải có ít nhất 6 ký tự!");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Mật khẩu xác nhận không khớp!");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch("http://localhost:3000/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Đăng ký thất bại!");
      }

      setSuccessMessage("Đăng ký thành công! Đang chuyển đến trang đăng nhập...");

      // Xóa form rồi chuyển sang trang đăng nhập sau 1.5 giây
      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");

      redirectTimer.current = window.setTimeout(() => {
        navigate("/login");
      }, 1500);
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Không thể kết nối đến máy chủ!");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return h(
    AuthLayout,
    {
      tone: "tea",
      artTitle: "Một ly trà cho khoảnh khắc thêm dịu nhẹ.",
      artSub: "Tạo tài khoản chỉ mất một phút, rồi chọn ngay thức uống hợp gu của bạn.",
      eyebrow: "Thành viên mới",
      title: "Tạo tài khoản",
      lead: "Điền thông tin bên dưới để bắt đầu.",
    },
    h(
      "form",
      { className: "au-form", onSubmit: formRegister },
      h(AuthField, {
        id: "register-name",
        label: "Họ và tên",
        type: "text",
        value: name,
        onChange: setName,
        placeholder: "Nguyễn Văn A",
        autoComplete: "name",
      }),
      h(AuthField, {
        id: "register-email",
        label: "Email",
        type: "email",
        value: email,
        onChange: setEmail,
        placeholder: "ban@example.com",
        autoComplete: "email",
      }),
      h(AuthField, {
        id: "register-password",
        label: "Mật khẩu",
        type: "password",
        value: password,
        onChange: setPassword,
        placeholder: "Ít nhất 6 ký tự",
        autoComplete: "new-password",
      }),
      h(AuthField, {
        id: "register-confirm",
        label: "Xác nhận mật khẩu",
        type: "password",
        value: confirmPassword,
        onChange: setConfirmPassword,
        placeholder: "Nhập lại mật khẩu",
        autoComplete: "new-password",
      }),
      h(AuthSubmit, { label: "Đăng ký", isLoading }),
      errorMessage ? h("p", { className: "au-error", role: "alert" }, errorMessage) : null,
      successMessage ? h("p", { className: "au-success", role: "status" }, successMessage) : null
    ),
    h("p", { className: "au-switch" }, "Bạn đã có tài khoản? ", h(Link, { to: "/login" }, "Đăng nhập"))
  );
}

export default Register;