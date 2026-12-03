const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { validateObjectId } = require("../middleware/validate");
const { MAX_IMAGE_BYTES } = require("../services/imageService");
const { httpError } = require("../utils/httpError");
const controller = require("../controllers/imageController");

const parseImageBody = express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: MAX_IMAGE_BYTES });
function readImageBody(req, res, next) {
  parseImageBody(req, res, (error) => {
    if (error?.type === "entity.too.large") return next(httpError(413, "Ảnh vượt quá 2MB."));
    return next(error);
  });
}

// Xem ảnh: công khai, đặt trước giới hạn tần suất chung của API.
const publicRouter = express.Router();
publicRouter.get("/:id", validateObjectId("id", "Mã ảnh không hợp lệ."), controller.show);

// Tải ảnh lên: chỉ Admin.
const uploadRouter = express.Router();
uploadRouter.post("/", requireAuth, requireAdmin, readImageBody, controller.upload);

module.exports = { publicRouter, uploadRouter };
