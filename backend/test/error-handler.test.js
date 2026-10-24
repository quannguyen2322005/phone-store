const assert = require("node:assert/strict");
const { test } = require("node:test");
const { errorHandler } = require("../src/middleware/errorHandler");

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("errorHandler preserves public validation errors in the API format", () => {
  const res = response();
  errorHandler({ name: "ValidationError", message: "Dữ liệu không hợp lệ." }, {}, res, () => {});
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: "Dữ liệu không hợp lệ." });
});

test("errorHandler hides internal error details", () => {
  const res = response();
  const originalError = console.error;
  console.error = () => {};
  try {
    errorHandler(new Error("secret detail"), {}, res, () => {});
  } finally {
    console.error = originalError;
  }
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { message: "Đã xảy ra lỗi máy chủ." });
});
