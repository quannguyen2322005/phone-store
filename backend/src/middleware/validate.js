const mongoose = require("mongoose");

function validateJsonBody(req, res, next) {
  if (req.body !== undefined && (!req.body || typeof req.body !== "object" || Array.isArray(req.body))) {
    return res.status(400).json({ message: "Nội dung yêu cầu phải là một đối tượng JSON." });
  }
  return next();
}

function validateObjectId(parameter, message) {
  return (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params[parameter])) {
      return res.status(400).json({ message });
    }
    return next();
  };
}

module.exports = { validateJsonBody, validateObjectId };
