
import React from "react";
import { createBrowserRouter } from "react-router-dom";
import type { RouteObject } from "react-router-dom";

import Login from "../page/login";
import Register from "../page/register";

const routes: RouteObject[] = [
  {
    path: "/login",
    element: React.createElement(Login),
  },
  {
    path: "/register",
    element: React.createElement(Register),
  },
  {
    path: "/home",
    element: React.createElement(React.lazy(() => import("../page/user/home")))
  },
  {
    path: "/profile",
    lazy: () => import("../page/user/profile").then((m) => ({ Component: m.default })),
  },
  {
    path: "/product",
    lazy: () => import("../page/user/product").then((m) => ({ Component: m.default })),
  },
  {
  path: "/product/:id",
  lazy: () => import("../page/user/productDetail").then((m) => ({ Component: m.default })),
  },
  {
  path: "/contact",
  lazy: () => import("../page/user/contact").then((m) => ({ Component: m.default })),
  },
  {
  path: "/cart",
  lazy: () => import("../page/user/cart").then((m) => ({ Component: m.default })),
  },
  {
  path: "/admin",
  lazy: () => import("../page/admin/admin").then((m) => ({ Component: m.default })),
  children: [
    {
      index: true,
      lazy: () => import("../page/admin/dashboard").then((m) => ({ Component: m.default })),
    },
    {
      path: "product",
      lazy: () => import("../page/admin/product").then((m) => ({ Component: m.default })),
    },
    {
      path: "user-account",
      lazy: () => import("../page/admin/userAccount").then((m) => ({ Component: m.default })),
    },
    {
      path: "category",
      lazy: () => import("../page/admin/category").then((m) => ({ Component: m.default })),
    },
    {
      path: "contact",
      lazy: () => import("../page/admin/contact").then((m) => ({ Component: m.default })),
    },
    {
     path: "buy-cart",
     lazy: () => import("../page/admin/buyCart").then((m) => ({ Component: m.default })),
    },
  ],
},
];

const router = createBrowserRouter(routes);

export default router;
