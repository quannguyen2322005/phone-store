import { useState } from "react";
import { Button, Group, Paper, Text, TextInput, Title } from "@mantine/core";
import { api } from "../../services/api.js";
import { notify } from "../data.js";

// Chỉ Admin thấy khung này: cấp hoặc gỡ quyền nhân viên theo email tài khoản đã đăng ký.
export function StaffManager() {
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  async function changeRole(role) {
    const trimmed = email.trim();
    if (!trimmed) {
      notify("Vui lòng nhập email tài khoản.", true);
      return;
    }
    setSaving(true);
    try {
      const result = await api.setStaffRole(trimmed, role);
      notify(
        role === "staff"
          ? `Đã cấp quyền nhân viên cho ${result.user.email}.`
          : `Đã gỡ quyền nhân viên của ${result.user.email}.`,
      );
      setEmail("");
    } catch (requestError) {
      notify(requestError.message, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper withBorder p="md" radius="md">
      <Title order={4}>Phân quyền nhân viên</Title>
      <Text size="sm" c="dimmed" mb="sm">
        Nhân viên chỉ xử lý đơn hàng, không xem doanh thu hay quản lý sản phẩm. Tài khoản phải đã đăng ký trên cửa hàng.
      </Text>
      <Group align="flex-end" wrap="wrap">
        <TextInput
          label="Email tài khoản"
          type="email"
          maxLength={254}
          w={300}
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
        />
        <Button loading={saving} onClick={() => changeRole("staff")}>
          Cấp quyền nhân viên
        </Button>
        <Button variant="default" loading={saving} onClick={() => changeRole("customer")}>
          Gỡ quyền
        </Button>
      </Group>
    </Paper>
  );
}
