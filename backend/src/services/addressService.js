const Address = require("../models/Address");
const { httpError } = require("../utils/httpError");

const MAX_ADDRESSES = 10;
const FIELDS = ["label", "recipient", "phone", "address", "isDefault"];

function pickAddressFields(body = {}) {
  const picked = {};
  for (const field of FIELDS) if (body[field] !== undefined) picked[field] = body[field];
  if (picked.label !== undefined) picked.label = String(picked.label).trim().slice(0, 40);
  for (const field of ["recipient", "phone", "address"]) {
    if (picked[field] !== undefined) picked[field] = String(picked[field] ?? "").trim();
  }
  if (picked.isDefault !== undefined) picked.isDefault = picked.isDefault === true;
  return picked;
}

function validateRequired(values) {
  if (!values.recipient || values.recipient.length > 100)
    throw httpError(400, "Vui lòng nhập tên người nhận (tối đa 100 ký tự).");
  if (!/^[0-9+\s]{8,20}$/.test(values.phone || "")) throw httpError(400, "Số điện thoại không hợp lệ.");
  if (!values.address || values.address.length > 300) throw httpError(400, "Vui lòng nhập địa chỉ (tối đa 300 ký tự).");
}

async function listAddresses(userId) {
  return { addresses: await Address.find({ user: userId }).sort({ isDefault: -1, createdAt: 1 }).lean() };
}

async function clearDefault(userId, exceptId) {
  await Address.updateMany(
    { user: userId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
    { $set: { isDefault: false } },
  );
}

async function createAddress(userId, body) {
  const count = await Address.countDocuments({ user: userId });
  if (count >= MAX_ADDRESSES) throw httpError(409, `Mỗi tài khoản lưu tối đa ${MAX_ADDRESSES} địa chỉ.`);
  const values = { label: "Nhà", ...pickAddressFields(body) };
  validateRequired(values);
  // Địa chỉ đầu tiên luôn là mặc định.
  if (count === 0) values.isDefault = true;
  if (values.isDefault) await clearDefault(userId);
  const address = await Address.create({ ...values, user: userId });
  return { address };
}

async function updateAddress(userId, id, body) {
  const address = await Address.findOne({ _id: id, user: userId });
  if (!address) throw httpError(404, "Không tìm thấy địa chỉ.");
  const changes = pickAddressFields(body);
  const merged = { ...address.toObject(), ...changes };
  validateRequired(merged);
  Object.assign(address, changes);
  if (changes.isDefault === true) await clearDefault(userId, address._id);
  if (changes.isDefault === false && address.isDefault) {
    throw httpError(400, "Hãy chọn một địa chỉ khác làm mặc định thay thế.");
  }
  await address.save();
  return { address };
}

async function deleteAddress(userId, id) {
  const address = await Address.findOneAndDelete({ _id: id, user: userId });
  if (!address) throw httpError(404, "Không tìm thấy địa chỉ.");
  if (address.isDefault) {
    const next = await Address.findOne({ user: userId }).sort({ createdAt: 1 });
    if (next) await Address.updateOne({ _id: next._id }, { $set: { isDefault: true } });
  }
  return { message: "Đã xóa địa chỉ." };
}

module.exports = { listAddresses, createAddress, updateAddress, deleteAddress };
