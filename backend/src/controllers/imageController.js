const { asyncHandler } = require("../utils/asyncHandler");
const imageService = require("../services/imageService");

const upload = asyncHandler(async (req, res) =>
  res.status(201).json(await imageService.uploadImage(req.body, req.user?.id)),
);

const show = asyncHandler(async (req, res) => {
  const { data, contentType } = await imageService.getImage(req.params.id);
  // Mỗi ảnh có id riêng và không bao giờ bị sửa, nên cache lâu dài được.
  res.set({
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "Cross-Origin-Resource-Policy": "cross-origin",
  });
  res.send(data);
});

module.exports = { upload, show };
