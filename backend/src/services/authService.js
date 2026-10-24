const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { httpError } = require("../utils/httpError");

async function register(body) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const { password } = body;
  if (
    !name ||
    name.length > 100 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    throw httpError(400, "Cần nhập họ tên (tối đa 100 ký tự), email hợp lệ và mật khẩu từ 8 đến 72 byte.");
  }
  if (await User.exists({ email })) throw httpError(409, "Email này đã được sử dụng.");
  const user = await User.create({ name, email, password });
  return { user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

async function login(body) {
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = body.password;
  if (!email || email.length > 254 || typeof password !== "string" || Buffer.byteLength(password, "utf8") > 72) {
    throw httpError(400, "Vui lòng nhập email và mật khẩu.");
  }
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.comparePassword(password))) throw httpError(401, "Email hoặc mật khẩu chưa chính xác.");
  const token = jwt.sign({}, process.env.JWT_SECRET, { subject: user.id, expiresIn: "12h" });
  return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

module.exports = { register, login };
