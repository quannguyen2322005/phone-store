import { useEffect, useState } from "react";
import {
  Button,
  ColorInput,
  FileButton,
  Group,
  Image,
  Modal,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { SPEC_FIELDS, newVariant, toForm } from "../data.js";
import { useBrandOptions } from "../hooks/useBrandOptions.js";
import { useCategoryOptions } from "../hooks/useCategoryOptions.js";
import { api } from "../../services/api.js";
import { ACCEPTED_IMAGE_TYPES, prepareProductImage } from "../../utils/productImageUpload.js";

export default function ProductModal({ product, saving, onClose, onSave }) {
  const brandOptions = useBrandOptions();
  const fetchedCategoryOptions = useCategoryOptions();
  const [form, setForm] = useState(() => toForm(product));
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const isMobile = useMediaQuery("(max-width: 48em)");
  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const setSpec = (key, value) => setForm((current) => ({ ...current, specs: { ...current.specs, [key]: value } }));
  const setVariant = (key, patch) =>
    setForm((current) => ({
      ...current,
      variants: current.variants.map((variant) => (variant.key === key ? { ...variant, ...patch } : variant)),
    }));
  function updateVariant(key, patch) {
    setVariant(key, patch);
    setErrors((current) => {
      const next = { ...current };
      Object.keys(patch).forEach((field) => {
        delete next[`variant-${key}-${field}`];
      });
      return next;
    });
  }
  const removeVariant = (key) => {
    setForm((current) => ({ ...current, variants: current.variants.filter((variant) => variant.key !== key) }));
    setErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([field]) => !field.startsWith(`variant-${key}-`))),
    );
  };

  // Xử lý và tải lần lượt từng ảnh; ảnh lỗi không chặn các ảnh còn lại.
  async function uploadImages(files) {
    const list = (Array.isArray(files) ? files : [files]).filter(Boolean);
    if (!list.length) return;
    setUploading(true);
    setUploadError("");
    const failures = [];
    for (const file of list) {
      try {
        const blob = await prepareProductImage(file);
        const { url } = await api.uploadProductImage(blob);
        setForm((current) => ({ ...current, images: [...current.images.filter((item) => item.trim()), url] }));
      } catch (error) {
        failures.push(`${file.name}: ${error.message}`);
      }
    }
    setUploadError(failures.join(" "));
    setUploading(false);
  }

  // Sản phẩm cũ có thể mang danh mục chưa nằm trong danh mục quản lý: vẫn hiện để Admin thấy đúng giá trị.
  const categoryOptions =
    form.category && !fetchedCategoryOptions.some((option) => option.value === form.category)
      ? [...fetchedCategoryOptions, { value: form.category, label: form.category }]
      : fetchedCategoryOptions;

  function submit(event) {
    event.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Vui lòng nhập tên điện thoại.";
    if (!form.variants.length) nextErrors.variants = "Cần ít nhất một phiên bản (dung lượng và màu).";
    for (const variant of form.variants) {
      if (!variant.storage.trim()) nextErrors[`variant-${variant.key}-storage`] = "Vui lòng nhập dung lượng.";
      if (!variant.color.trim()) nextErrors[`variant-${variant.key}-color`] = "Vui lòng nhập tên màu.";
      const price = Number(variant.price);
      if (!Number.isFinite(price) || price <= 0) nextErrors[`variant-${variant.key}-price`] = "Giá bán phải lớn hơn 0.";
      const originalPrice = variant.originalPrice === "" ? price : Number(variant.originalPrice);
      if (!Number.isFinite(originalPrice) || originalPrice < price) {
        nextErrors[`variant-${variant.key}-originalPrice`] = "Giá gốc phải bằng hoặc cao hơn giá bán.";
      }
      if (typeof variant.stock !== "number" || !Number.isInteger(variant.stock) || variant.stock < 0) {
        nextErrors[`variant-${variant.key}-stock`] = "Tồn kho phải là số nguyên từ 0 trở lên.";
      }
      if (!/^#[0-9a-f]{6}$/i.test(variant.colorHex)) {
        nextErrors[`variant-${variant.key}-colorHex`] = "Mã màu phải có dạng #RRGGBB.";
      }
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const payload = {
      name: form.name.trim(),
      brand: form.brand,
      // Chỉ gửi danh mục khi tạo mới hoặc khi Admin đổi; sản phẩm cũ giữ nguyên danh mục đang có.
      ...(!product || form.category !== product.category ? { category: form.category } : {}),
      description: form.description.trim(),
      featured: form.featured,
      images: form.images.map((item) => item.trim()).filter(Boolean),
      specs: form.specs,
      variants: form.variants.map(({ key, ...variant }) => ({
        ...variant,
        storage: variant.storage.trim(),
        color: variant.color.trim(),
        price: Number(variant.price),
        originalPrice: variant.originalPrice === "" ? Number(variant.price) : Number(variant.originalPrice),
        stock: variant.stock,
      })),
    };
    return onSave(payload, product?._id);
  }

  return (
    <Modal
      opened
      onClose={onClose}
      title={product ? "Cập nhật sản phẩm" : "Thêm sản phẩm mới"}
      size="xl"
      fullScreen={isMobile}
      closeOnClickOutside={false}
    >
      <form onSubmit={submit}>
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <TextInput
              label="Tên điện thoại"
              required
              maxLength={140}
              value={form.name}
              error={errors.name}
              onChange={(event) => setField("name", event.currentTarget.value)}
            />
            <Select
              label="Thương hiệu"
              required
              allowDeselect={false}
              data={brandOptions}
              value={form.brand}
              onChange={(value) => setField("brand", value)}
            />
            <Select
              label="Danh mục"
              required
              allowDeselect={false}
              data={categoryOptions}
              value={form.category}
              onChange={(value) => setField("category", value)}
            />
          </SimpleGrid>
          <Textarea
            label="Mô tả"
            autosize
            minRows={2}
            value={form.description}
            onChange={(event) => setField("description", event.currentTarget.value)}
          />
          <div>
            <Group justify="space-between" mb={6}>
              <Text fw={600} size="sm">
                Ảnh sản phẩm
              </Text>
              <Group gap="xs">
                <FileButton onChange={uploadImages} accept={ACCEPTED_IMAGE_TYPES.join(",")} multiple>
                  {(props) => (
                    <Button {...props} size="xs" loading={uploading}>
                      Tải ảnh lên
                    </Button>
                  )}
                </FileButton>
                <Button variant="light" size="xs" onClick={() => setField("images", [...form.images, ""])}>
                  + Thêm URL ảnh
                </Button>
              </Group>
            </Group>
            <Text size="xs" c="dimmed" mb="xs">
              JPG, PNG hoặc WebP. Ảnh được tự cắt viền, căn giữa trên nền trắng 800×800 trước khi tải lên. Ảnh đầu tiên
              là ảnh đại diện.
            </Text>
            {uploadError && (
              <Text size="xs" c="red" mb="xs" role="alert">
                {uploadError}
              </Text>
            )}
            {form.images.map((image, index) => (
              <Group key={index} align="flex-start" wrap="nowrap" mb="xs">
                <div style={{ flex: 1 }}>
                  <TextInput
                    label={`URL ảnh ${index + 1}`}
                    placeholder="URL hoặc đường dẫn ảnh"
                    value={image}
                    onChange={(event) =>
                      setField(
                        "images",
                        form.images.map((current, imageIndex) =>
                          imageIndex === index ? event.currentTarget.value : current,
                        ),
                      )
                    }
                  />
                  {image.trim() && <ImagePreview src={image.trim()} />}
                </div>
                <Button
                  variant="subtle"
                  color="red"
                  mt={26}
                  aria-label={`Xóa URL ảnh ${index + 1}`}
                  onClick={() =>
                    setField(
                      "images",
                      form.images.filter((_, imageIndex) => imageIndex !== index),
                    )
                  }
                >
                  Xóa
                </Button>
              </Group>
            ))}
          </div>
          <Switch
            label="Hiển thị là sản phẩm nổi bật"
            checked={form.featured}
            onChange={(event) => setField("featured", event.currentTarget.checked)}
          />
          <div>
            <Text fw={600} size="sm" mb={6}>
              Thông số kỹ thuật
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              {SPEC_FIELDS.map(([key, label]) => (
                <TextInput
                  key={key}
                  label={label}
                  value={form.specs[key]}
                  onChange={(event) => setSpec(key, event.currentTarget.value)}
                />
              ))}
            </SimpleGrid>
          </div>
          <div>
            <Group justify="space-between" mb={6}>
              <Text fw={600} size="sm">
                Phiên bản (dung lượng và màu)
              </Text>
              <Button
                variant="light"
                size="xs"
                onClick={() => {
                  setErrors((current) => ({ ...current, variants: undefined }));
                  setForm((current) => ({ ...current, variants: [...current.variants, newVariant()] }));
                }}
              >
                + Thêm phiên bản
              </Button>
            </Group>
            <Text size="xs" c="dimmed" mb="xs">
              Giá hiển thị ngoài trang chủ là giá của phiên bản rẻ nhất. Xóa phiên bản đã từng bán có thể làm đơn cũ
              không hoàn kho được khi hủy.
            </Text>
            {errors.variants && (
              <Text size="xs" c="red" mb="xs">
                {errors.variants}
              </Text>
            )}
            <Stack gap="sm">
              {form.variants.map((variant, index) => (
                <Paper key={variant.key} withBorder p="sm" radius="md">
                  <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
                    <TextInput
                      label="Dung lượng"
                      required
                      value={variant.storage}
                      error={errors[`variant-${variant.key}-storage`]}
                      onChange={(event) => updateVariant(variant.key, { storage: event.currentTarget.value })}
                    />
                    <TextInput
                      label="Màu"
                      required
                      value={variant.color}
                      error={errors[`variant-${variant.key}-color`]}
                      onChange={(event) => updateVariant(variant.key, { color: event.currentTarget.value })}
                    />
                    <ColorInput
                      label="Mã màu"
                      format="hex"
                      value={variant.colorHex}
                      error={errors[`variant-${variant.key}-colorHex`]}
                      onChange={(value) => updateVariant(variant.key, { colorHex: value })}
                    />
                    <NumberInput
                      label="Giá bán (₫)"
                      required
                      min={0}
                      hideControls
                      allowDecimal={false}
                      thousandSeparator="."
                      decimalSeparator=","
                      value={variant.price}
                      error={errors[`variant-${variant.key}-price`]}
                      onChange={(value) => updateVariant(variant.key, { price: value })}
                    />
                    <NumberInput
                      label="Giá gốc (₫)"
                      min={0}
                      hideControls
                      allowDecimal={false}
                      thousandSeparator="."
                      decimalSeparator=","
                      description="Để trống = bằng giá bán"
                      value={variant.originalPrice}
                      error={errors[`variant-${variant.key}-originalPrice`]}
                      onChange={(value) => updateVariant(variant.key, { originalPrice: value })}
                    />
                    <NumberInput
                      label="Tồn kho"
                      required
                      min={0}
                      hideControls
                      allowDecimal={false}
                      value={variant.stock}
                      error={errors[`variant-${variant.key}-stock`]}
                      onChange={(value) => updateVariant(variant.key, { stock: value })}
                    />
                  </SimpleGrid>
                  <Group justify="flex-end" mt="xs">
                    <Button
                      variant="subtle"
                      color="red"
                      size="compact-xs"
                      disabled={form.variants.length === 1}
                      onClick={() => removeVariant(variant.key)}
                    >
                      Xóa phiên bản {index + 1}
                    </Button>
                  </Group>
                </Paper>
              ))}
            </Stack>
          </div>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              Lưu sản phẩm
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

function ImagePreview({ src }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <Group gap="xs" mt="xs" align="center" wrap="nowrap">
      <Image
        src={api.assetUrl(src)}
        alt="Ảnh xem trước sản phẩm"
        w={56}
        h={56}
        fit="contain"
        radius="sm"
        onError={() => setFailed(true)}
      />
      {failed && (
        <Text size="xs" c="red">
          Không tải được ảnh từ URL này.
        </Text>
      )}
    </Group>
  );
}
