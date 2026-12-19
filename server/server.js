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

// Thông tin đầy đủ trả về cho trang Profile
function profileUser(user) {
  return {
    ...sessionUser(user),
    phone: user.phone ?? "",
    gender: user.gender ?? "",
    addresses: Array.isArray(user.addresses) ? user.addresses : []
  };
}

const PHONE_REGEX = /^\+?[0-9][0-9\s.-]{7,14}$/;
const GENDERS = ["male", "female", "other"];
const MAX_ADDRESSES = 10;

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

    res.json(profileUser(user));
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
    const { name, email, image, phone, gender, newPassword, currentPassword } = req.body ?? {};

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

    if (
      phone !== undefined &&
      (typeof phone !== "string" || (phone.trim() !== "" && !PHONE_REGEX.test(phone.trim())))
    ) {
      return res.status(400).json({
        message: "Số điện thoại không hợp lệ!"
      });
    }

    if (gender !== undefined && gender !== "" && !GENDERS.includes(gender)) {
      return res.status(400).json({
        message: "Giới tính không hợp lệ!"
      });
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

    if (phone !== undefined) {
      if (phone.trim() === "") {
        delete user.phone;
      } else {
        user.phone = phone.trim();
      }
    }

    if (gender !== undefined) {
      if (gender === "") {
        delete user.gender;
      } else {
        user.gender = gender;
      }
    }

    if (changingPassword) {
      user.password = newPassword;
    }

    writeData(data);

    res.json({
      message: "Cập nhật hồ sơ thành công!",
      user: profileUser(user)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi cập nhật hồ sơ!"
    });
  }
});

// ===== Địa chỉ nhận hàng của người dùng =====
// Kiểm tra dữ liệu địa chỉ gửi lên
function validateAddress(body) {
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const address = typeof body?.address === "string" ? body.address.trim() : "";

  if (!fullName) {
    return { error: "Vui lòng nhập họ tên người nhận!" };
  }

  if (fullName.length > 60) {
    return { error: "Họ tên người nhận tối đa 60 ký tự!" };
  }

  if (!PHONE_REGEX.test(phone)) {
    return { error: "Số điện thoại không hợp lệ!" };
  }

  if (!address) {
    return { error: "Vui lòng nhập địa chỉ nhận hàng!" };
  }

  if (address.length > 200) {
    return { error: "Địa chỉ tối đa 200 ký tự!" };
  }

  return { fullName, phone, address, isDefault: body?.isDefault === true };
}

// Lấy danh sách địa chỉ của người dùng (tạo mảng rỗng nếu chưa có)
function getAddresses(user) {
  if (!Array.isArray(user.addresses)) {
    user.addresses = [];
  }

  return user.addresses;
}

// Đặt một địa chỉ làm mặc định, các địa chỉ còn lại thành không mặc định
function setDefaultAddress(addresses, id) {
  addresses.forEach(item => {
    item.isDefault = item.id === id;
  });
}

// Thêm địa chỉ
app.post("/api/profile/addresses", requireUser, (req, res) => {
  try {
    const data = readData();
    const user = data.user.find(item => item.id === req.userId);
    const addresses = getAddresses(user);
    const input = validateAddress(req.body);

    if (input.error) {
      return res.status(400).json({ message: input.error });
    }

    if (addresses.length >= MAX_ADDRESSES) {
      return res.status(400).json({
        message: `Bạn chỉ có thể lưu tối đa ${MAX_ADDRESSES} địa chỉ!`
      });
    }

    const newAddress = {
      id: addresses.reduce((max, item) => Math.max(max, item.id), 0) + 1,
      fullName: input.fullName,
      phone: input.phone,
      address: input.address,
      isDefault: false
    };

    addresses.push(newAddress);

    // Địa chỉ đầu tiên luôn là mặc định
    if (input.isDefault || addresses.length === 1) {
      setDefaultAddress(addresses, newAddress.id);
    }

    writeData(data);

    res.status(201).json({
      message: "Đã thêm địa chỉ!",
      addresses
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi thêm địa chỉ!"
    });
  }
});

// Sửa địa chỉ
app.put("/api/profile/addresses/:id", requireUser, (req, res) => {
  try {
    const data = readData();
    const user = data.user.find(item => item.id === req.userId);
    const addresses = getAddresses(user);
    const id = Number(req.params.id);
    const address = addresses.find(item => item.id === id);

    if (!address) {
      return res.status(404).json({
        message: "Không tìm thấy địa chỉ!"
      });
    }

    const input = validateAddress(req.body);

    if (input.error) {
      return res.status(400).json({ message: input.error });
    }

    address.fullName = input.fullName;
    address.phone = input.phone;
    address.address = input.address;

    if (input.isDefault) {
      setDefaultAddress(addresses, id);
    }

    writeData(data);

    res.json({
      message: "Đã cập nhật địa chỉ!",
      addresses
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi cập nhật địa chỉ!"
    });
  }
});

// Đặt địa chỉ làm mặc định
app.post("/api/profile/addresses/:id/default", requireUser, (req, res) => {
  try {
    const data = readData();
    const user = data.user.find(item => item.id === req.userId);
    const addresses = getAddresses(user);
    const id = Number(req.params.id);

    if (!addresses.some(item => item.id === id)) {
      return res.status(404).json({
        message: "Không tìm thấy địa chỉ!"
      });
    }

    setDefaultAddress(addresses, id);
    writeData(data);

    res.json({
      message: "Đã đặt làm địa chỉ mặc định!",
      addresses
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi đặt địa chỉ mặc định!"
    });
  }
});

// Xóa địa chỉ. Xóa địa chỉ mặc định thì địa chỉ đầu tiên còn lại thành mặc định
app.delete("/api/profile/addresses/:id", requireUser, (req, res) => {
  try {
    const data = readData();
    const user = data.user.find(item => item.id === req.userId);
    const addresses = getAddresses(user);
    const id = Number(req.params.id);
    const index = addresses.findIndex(item => item.id === id);

    if (index === -1) {
      return res.status(404).json({
        message: "Không tìm thấy địa chỉ!"
      });
    }

    const [removed] = addresses.splice(index, 1);

    if (removed.isDefault && addresses.length > 0) {
      addresses[0].isDefault = true;
    }

    writeData(data);

    res.json({
      message: "Đã xóa địa chỉ!",
      addresses
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi xóa địa chỉ!"
    });
  }
});

// ===== Đơn hàng của người dùng =====
// Đơn hàng nằm trong data.json (mục "orders"), mỗi đơn có userId của người đặt
app.get("/api/orders", requireUser, (req, res) => {
  try {
    const data = readData();
    const orders = (Array.isArray(data.orders) ? data.orders : [])
      .filter(order => order.userId === req.userId)
      .sort((a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0));

    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể lấy danh sách đơn hàng!"
    });
  }
});

// ===== Đánh giá và bình luận sản phẩm =====
// Lưu trong data.json (mục "reviews"). Tên và ảnh người bình luận được lấy từ tài khoản tại thời điểm xem
function publicReview(data, review) {
  const author = data.user.find(user => user.id === review.userId);

  return {
    id: review.id,
    userId: review.userId,
    name: author ? author.name : "Người dùng đã xóa",
    image: author ? author.image : undefined,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt
  };
}

// Số lượt đánh giá và điểm trung bình (làm tròn 1 chữ số thập phân)
function reviewSummary(reviews) {
  const count = reviews.length;
  const average = count
    ? Math.round((reviews.reduce((sum, item) => sum + item.rating, 0) / count) * 10) / 10
    : 0;

  return { count, average };
}

// Xem các đánh giá của một sản phẩm
app.get("/api/products/:id/reviews", (req, res) => {
  try {
    const data = readData();
    const productId = Number(req.params.id);

    if (!data.products.some(product => product.id === productId)) {
      return res.status(404).json({
        message: "Không tìm thấy sản phẩm!"
      });
    }

    const reviews = (Array.isArray(data.reviews) ? data.reviews : [])
      .filter(review => review.productId === productId)
      .sort((a, b) => b.createdAt - a.createdAt);

    res.json({
      ...reviewSummary(reviews),
      reviews: reviews.map(review => publicReview(data, review))
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Không thể lấy đánh giá sản phẩm!"
    });
  }
});

// Đăng đánh giá (số sao) kèm bình luận
app.post("/api/products/:id/reviews", requireUser, (req, res) => {
  try {
    const data = readData();
    const productId = Number(req.params.id);

    if (!data.products.some(product => product.id === productId)) {
      return res.status(404).json({
        message: "Không tìm thấy sản phẩm!"
      });
    }

    const rating = Number(req.body?.rating);
    const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        message: "Vui lòng chọn số sao đánh giá (từ 1 đến 5)!"
      });
    }

    if (!comment) {
      return res.status(400).json({
        message: "Vui lòng nhập nội dung bình luận!"
      });
    }

    if (comment.length > 500) {
      return res.status(400).json({
        message: "Bình luận tối đa 500 ký tự!"
      });
    }

    if (!Array.isArray(data.reviews)) {
      data.reviews = [];
    }

    const newReview = {
      id: data.reviews.reduce((max, item) => Math.max(max, item.id), 0) + 1,
      productId,
      userId: req.userId,
      rating,
      comment,
      createdAt: Date.now()
    };

    data.reviews.push(newReview);
    writeData(data);

    res.status(201).json({
      message: "Đã đăng bình luận!",
      review: publicReview(data, newReview)
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Lỗi máy chủ khi đăng bình luận!"
    });
  }
});

// Khởi chạy server
app.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});