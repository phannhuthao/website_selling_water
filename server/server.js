import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

const dataPath = path.join(__dirname, "data.json");

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Đọc dữ liệu JSON
function readData() {
  return JSON.parse(fs.readFileSync(dataPath, "utf8"));
}

// Ghi dữ liệu JSON
function writeData(data) {
  fs.writeFileSync(
    dataPath,
    JSON.stringify(data, null, 2),
    "utf8"
  );
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_BLOCK_DAYS = 3650;

// Bỏ mật khẩu trước khi trả thông tin người dùng về cho client
function publicUser(user) {
  const { password, ...rest } = user;
  return rest;
}

// Tài khoản có đang trong thời gian bị chặn không
function isBlocked(user) {
  return typeof user.blockedUntil === "number" && user.blockedUntil > Date.now();
}

// Xóa thông tin chặn đã hết hạn, trả về true nếu có thay đổi
function clearExpiredBlocks(data) {
  let changed = false;

  data.user.forEach(user => {
    if (user.blockedUntil !== undefined && !isBlocked(user)) {
      delete user.blockedUntil;
      delete user.blockedDays;
      changed = true;
    }
  });

  return changed;
}

// Chỉ tài khoản admin mới được dùng các API quản lý người dùng.
// Lưu ý: đây mới là kiểm tra tạm (dựa trên header x-admin-id), chưa phải xác thực thật như JWT
function requireAdmin(req, res, next) {
  try {
    const adminId = Number(req.header("x-admin-id"));
    const data = readData();
    const admin = data.user.find(
      user => user.id === adminId && user.role === "admin"
    );

    if (!admin) {
      return res.status(403).json({
        message: "Bạn không có quyền thực hiện thao tác này!"
      });
    }

    req.adminId = admin.id;
    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ!"
    });
  }
}

// Lấy toàn bộ dữ liệu
app.get("/api/data", (req, res) => {
  try {
    const data = readData();

    const safeData = {
      products: data.products,
      user: data.user.map(({ password, ...user }) => user)
    };

    res.json(safeData);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể đọc dữ liệu!"
    });
  }
});

// Lấy danh sách users (không trả mật khẩu)
app.get("/api/users", requireAdmin, (req, res) => {
  try {
    const data = readData();

    // Dọn các lệnh chặn đã hết hạn
    if (clearExpiredBlocks(data)) {
      writeData(data);
    }

    const users = data.user.map(
      ({ password, ...user }) => user
    );

    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể lấy danh sách người dùng!"
    });
  }
});

// Đăng ký tài khoản
app.post("/api/register", (req, res) => {
  try {
    const data = readData();

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ thông tin!"
      });
    }

    const exists = data.user.some(
      user =>
        user.email.toLowerCase() === email.trim().toLowerCase()
    );

    if (exists) {
      return res.status(400).json({
        message: "Email đã tồn tại!"
      });
    }

    const newUser = {
      id: Date.now(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: "user"
    };

    data.user.push(newUser);
    writeData(data);

    res.status(201).json({
      message: "Đăng ký thành công!",
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi đăng ký!"
    });
  }
});

// Đăng nhập
app.post("/api/login", (req, res) => {
  try {
    const data = readData();

    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Vui lòng nhập email và mật khẩu!"
      });
    }

    const user = data.user.find(
      user =>
        user.email.toLowerCase() === email.trim().toLowerCase() &&
        user.password === password
    );

    if (!user) {
      return res.status(401).json({
        message: "Email hoặc mật khẩu không chính xác!"
      });
    }

    // Tài khoản đang bị admin chặn thì không cho đăng nhập
    if (isBlocked(user)) {
      return res.status(403).json({
        message: "Tài khoản của bạn đang bị chặn!",
        blocked: true,
        blockedDays: user.blockedDays,
        blockedUntil: user.blockedUntil
      });
    }

    // Hết hạn chặn thì xóa thông tin chặn cũ
    if (user.blockedUntil !== undefined) {
      delete user.blockedUntil;
      delete user.blockedDays;
      writeData(data);
    }

    res.json({
      message: "Đăng nhập thành công!",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi đăng nhập!"
    });
  }
});

// Lấy danh sách sản phẩm
app.get("/api/products", (req, res) => {
  try {
    const data = readData();
    res.json(data.products);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể lấy danh sách sản phẩm!"
    });
  }
});

// Thêm tài khoản (admin)
app.post("/api/users", requireAdmin, (req, res) => {
  try {
    const data = readData();
    const { name, email, password, role } = req.body ?? {};

    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.trim() ||
      typeof password !== "string" || !password
    ) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ họ tên, email và mật khẩu!"
      });
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        message: "Email không hợp lệ!"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Mật khẩu phải có ít nhất 6 ký tự!"
      });
    }

    const exists = data.user.some(
      user => user.email.toLowerCase() === email.trim().toLowerCase()
    );

    if (exists) {
      return res.status(400).json({
        message: "Email đã tồn tại!"
      });
    }

    const newUser = {
      id: Date.now(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: role === "admin" ? "admin" : "user"
    };

    data.user.push(newUser);
    writeData(data);

    res.status(201).json({
      message: "Thêm tài khoản thành công!",
      user: publicUser(newUser)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi thêm tài khoản!"
    });
  }
});

// Chỉnh sửa tài khoản (admin). Không gửi password thì giữ nguyên mật khẩu cũ
app.put("/api/users/:id", requireAdmin, (req, res) => {
  try {
    const data = readData();
    const id = Number(req.params.id);
    const { name, email, password, role } = req.body ?? {};

    const user = data.user.find(item => item.id === id);

    if (!user) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!"
      });
    }

    if (
      typeof name !== "string" || !name.trim() ||
      typeof email !== "string" || !email.trim()
    ) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ họ tên và email!"
      });
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        message: "Email không hợp lệ!"
      });
    }

    if (password !== undefined && password !== "" && (typeof password !== "string" || password.length < 6)) {
      return res.status(400).json({
        message: "Mật khẩu phải có ít nhất 6 ký tự!"
      });
    }

    const emailTaken = data.user.some(
      item =>
        item.id !== id &&
        item.email.toLowerCase() === email.trim().toLowerCase()
    );

    if (emailTaken) {
      return res.status(400).json({
        message: "Email đã tồn tại!"
      });
    }

    const newRole = role === "admin" ? "admin" : "user";

    if (id === req.adminId && newRole !== "admin") {
      return res.status(400).json({
        message: "Bạn không thể tự hạ quyền của chính mình!"
      });
    }

    user.name = name.trim();
    user.email = email.trim().toLowerCase();
    user.role = newRole;

    if (password) {
      user.password = password;
    }

    writeData(data);

    res.json({
      message: "Cập nhật tài khoản thành công!",
      user: publicUser(user)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi cập nhật tài khoản!"
    });
  }
});

// Xóa tài khoản (admin)
app.delete("/api/users/:id", requireAdmin, (req, res) => {
  try {
    const data = readData();
    const id = Number(req.params.id);

    if (id === req.adminId) {
      return res.status(400).json({
        message: "Bạn không thể xóa chính tài khoản của mình!"
      });
    }

    const index = data.user.findIndex(item => item.id === id);

    if (index === -1) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!"
      });
    }

    data.user.splice(index, 1);
    writeData(data);

    res.json({
      message: "Xóa tài khoản thành công!"
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi xóa tài khoản!"
    });
  }
});

// Chặn tài khoản trong số ngày cho trước (admin)
app.post("/api/users/:id/block", requireAdmin, (req, res) => {
  try {
    const data = readData();
    const id = Number(req.params.id);
    const days = Number(req.body?.days);

    if (!Number.isInteger(days) || days < 1 || days > MAX_BLOCK_DAYS) {
      return res.status(400).json({
        message: `Số ngày chặn phải từ 1 đến ${MAX_BLOCK_DAYS}!`
      });
    }

    if (id === req.adminId) {
      return res.status(400).json({
        message: "Bạn không thể tự chặn tài khoản của mình!"
      });
    }

    const user = data.user.find(item => item.id === id);

    if (!user) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!"
      });
    }

    user.blockedDays = days;
    user.blockedUntil = Date.now() + days * DAY_MS;
    writeData(data);

    res.json({
      message: "Đã chặn tài khoản!",
      user: publicUser(user)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi chặn tài khoản!"
    });
  }
});

// Bỏ chặn tài khoản (admin)
app.post("/api/users/:id/unblock", requireAdmin, (req, res) => {
  try {
    const data = readData();
    const id = Number(req.params.id);

    const user = data.user.find(item => item.id === id);

    if (!user) {
      return res.status(404).json({
        message: "Không tìm thấy tài khoản!"
      });
    }

    delete user.blockedUntil;
    delete user.blockedDays;
    writeData(data);

    res.json({
      message: "Đã bỏ chặn tài khoản!",
      user: publicUser(user)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi bỏ chặn tài khoản!"
    });
  }
});

// ===== Danh mục sản phẩm =====
// Lưu trong data.json (mục "categories"). Lần đầu chưa có thì tự tạo từ các category đang dùng trong sản phẩm
function ensureCategories(data) {
  if (Array.isArray(data.categories)) {
    return false;
  }

  const names = [];

  data.products.forEach(product => {
    const name = typeof product.category === "string" ? product.category.trim() : "";

    if (name && !names.some(item => item.toLowerCase() === name.toLowerCase())) {
      names.push(name);
    }
  });

  data.categories = names.map((name, index) => ({
    id: index + 1,
    name,
    description: ""
  }));

  return true;
}

// Đếm số sản phẩm đang thuộc danh mục (không phân biệt hoa thường)
function countProducts(data, name) {
  return data.products.filter(
    product =>
      String(product.category ?? "").trim().toLowerCase() === name.toLowerCase()
  ).length;
}

function withProductCount(data, category) {
  return { ...category, productCount: countProducts(data, category.name) };
}

function validateCategory(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";

  if (!name) {
    return { error: "Vui lòng nhập tên danh mục!" };
  }

  if (name.length > 40) {
    return { error: "Tên danh mục tối đa 40 ký tự!" };
  }

  if (description.length > 200) {
    return { error: "Mô tả tối đa 200 ký tự!" };
  }

  return { name, description };
}

// Lấy danh sách danh mục kèm số sản phẩm
app.get("/api/categories", (req, res) => {
  try {
    const data = readData();

    if (ensureCategories(data)) {
      writeData(data);
    }

    res.json(data.categories.map(category => withProductCount(data, category)));
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể lấy danh sách danh mục!"
    });
  }
});

// Thêm danh mục (admin)
app.post("/api/categories", requireAdmin, (req, res) => {
  try {
    const data = readData();
    ensureCategories(data);

    const input = validateCategory(req.body);

    if (input.error) {
      return res.status(400).json({ message: input.error });
    }

    const exists = data.categories.some(
      category => category.name.toLowerCase() === input.name.toLowerCase()
    );

    if (exists) {
      return res.status(400).json({
        message: "Tên danh mục đã tồn tại!"
      });
    }

    const newCategory = {
      id: data.categories.reduce((max, category) => Math.max(max, category.id), 0) + 1,
      name: input.name,
      description: input.description
    };

    data.categories.push(newCategory);
    writeData(data);

    res.status(201).json({
      message: "Thêm danh mục thành công!",
      category: withProductCount(data, newCategory)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi thêm danh mục!"
    });
  }
});

// Sửa danh mục (admin). Đổi tên thì các sản phẩm thuộc danh mục đó được đổi theo
app.put("/api/categories/:id", requireAdmin, (req, res) => {
  try {
    const data = readData();
    ensureCategories(data);

    const id = Number(req.params.id);
    const category = data.categories.find(item => item.id === id);

    if (!category) {
      return res.status(404).json({
        message: "Không tìm thấy danh mục!"
      });
    }

    const input = validateCategory(req.body);

    if (input.error) {
      return res.status(400).json({ message: input.error });
    }

    const taken = data.categories.some(
      item => item.id !== id && item.name.toLowerCase() === input.name.toLowerCase()
    );

    if (taken) {
      return res.status(400).json({
        message: "Tên danh mục đã tồn tại!"
      });
    }

    const oldName = category.name;

    if (oldName !== input.name) {
      data.products.forEach(product => {
        if (String(product.category ?? "").trim().toLowerCase() === oldName.toLowerCase()) {
          product.category = input.name;
        }
      });
    }

    category.name = input.name;
    category.description = input.description;
    writeData(data);

    res.json({
      message: "Cập nhật danh mục thành công!",
      category: withProductCount(data, category)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi cập nhật danh mục!"
    });
  }
});

// Xóa danh mục (admin). Danh mục còn sản phẩm thì không cho xóa
app.delete("/api/categories/:id", requireAdmin, (req, res) => {
  try {
    const data = readData();
    ensureCategories(data);

    const id = Number(req.params.id);
    const index = data.categories.findIndex(item => item.id === id);

    if (index === -1) {
      return res.status(404).json({
        message: "Không tìm thấy danh mục!"
      });
    }

    const count = countProducts(data, data.categories[index].name);

    if (count > 0) {
      return res.status(400).json({
        message: `Không thể xóa danh mục đang có ${count} sản phẩm!`
      });
    }

    data.categories.splice(index, 1);
    writeData(data);

    res.json({
      message: "Xóa danh mục thành công!"
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi xóa danh mục!"
    });
  }
});

// ===== Hồ sơ cá nhân (người dùng tự xem và chỉnh sửa) =====
// Lưu ý: nhận biết người dùng bằng header x-user-id mới là cách tạm, chưa phải xác thực thật như JWT
function requireUser(req, res, next) {
  try {
    const userId = Number(req.header("x-user-id"));
    const data = readData();
    const user = data.user.find(item => item.id === userId);

    if (!user) {
      return res.status(401).json({
        message: "Vui lòng đăng nhập lại!"
      });
    }

    req.userId = user.id;
    next();
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ!"
    });
  }
}

// Thông tin người dùng gửi về trình duyệt (không có mật khẩu)
function sessionUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    image: user.image
  };
}

const IMAGE_URL_REGEX = /^https?:\/\/\S+$/i;
const IMAGE_DATA_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

// Ảnh hợp lệ: chuỗi rỗng (xóa ảnh), đường dẫn http(s), hoặc ảnh nhỏ dạng data URL
function isValidImage(image) {
  if (typeof image !== "string") {
    return false;
  }

  if (image === "") {
    return true;
  }

  if (image.startsWith("data:")) {
    return image.length <= 300000 && IMAGE_DATA_REGEX.test(image);
  }

  return image.length <= 500 && IMAGE_URL_REGEX.test(image);
}

// Xem hồ sơ của chính mình
app.get("/api/profile", requireUser, (req, res) => {
  try {
    const data = readData();
    const user = data.user.find(item => item.id === req.userId);

    res.json(sessionUser(user));
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể lấy thông tin hồ sơ!"
    });
  }
});

// Chỉnh sửa hồ sơ của chính mình. Gửi trường nào thì sửa trường đó.
// Đổi email hoặc mật khẩu thì phải gửi đúng mật khẩu hiện tại (currentPassword)
app.put("/api/profile", requireUser, (req, res) => {
  try {
    const data = readData();
    const user = data.user.find(item => item.id === req.userId);
    const { name, email, image, newPassword, currentPassword } = req.body ?? {};

    const changingEmail =
      email !== undefined &&
      String(email).trim().toLowerCase() !== user.email.toLowerCase();
    const changingPassword = newPassword !== undefined && newPassword !== "";

    if (changingEmail || changingPassword) {
      if (typeof currentPassword !== "string" || currentPassword === "") {
        return res.status(400).json({
          message: "Vui lòng nhập mật khẩu hiện tại để xác nhận!"
        });
      }

      if (currentPassword !== user.password) {
        return res.status(403).json({
          message: "Mật khẩu hiện tại không chính xác!"
        });
      }
    }

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          message: "Vui lòng nhập họ tên!"
        });
      }

      if (name.trim().length > 60) {
        return res.status(400).json({
          message: "Họ tên tối đa 60 ký tự!"
        });
      }
    }

    if (email !== undefined) {
      if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({
          message: "Email không hợp lệ!"
        });
      }

      const taken = data.user.some(
        item =>
          item.id !== user.id &&
          item.email.toLowerCase() === email.trim().toLowerCase()
      );

      if (taken) {
        return res.status(400).json({
          message: "Email đã tồn tại!"
        });
      }
    }

    if (image !== undefined && !isValidImage(image)) {
      return res.status(400).json({
        message: "Ảnh không hợp lệ hoặc quá lớn!"
      });
    }

    if (changingPassword && (typeof newPassword !== "string" || newPassword.length < 6)) {
      return res.status(400).json({
        message: "Mật khẩu mới phải có ít nhất 6 ký tự!"
      });
    }

    if (name !== undefined) {
      user.name = name.trim();
    }

    if (email !== undefined) {
      user.email = email.trim().toLowerCase();
    }

    if (image !== undefined) {
      if (image === "") {
        delete user.image;
      } else {
        user.image = image;
      }
    }

    if (changingPassword) {
      user.password = newPassword;
    }

    writeData(data);

    res.json({
      message: "Cập nhật hồ sơ thành công!",
      user: sessionUser(user)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi cập nhật hồ sơ!"
    });
  }
});

// Khởi chạy server
app.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});