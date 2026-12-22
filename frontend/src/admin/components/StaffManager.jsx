import { useEffect, useState } from "react";
import { Button, Group, Paper, Stack, Table, Text, TextInput, Title } from "@mantine/core";
import { api } from "../../services/api.js";
import { notify } from "../data.js";
import { AdminTabState } from "./AdminWidgets.jsx";

const dateText = (value) => new Date(value).toLocaleDateString("vi-VN");

// Chỉ Admin thấy khung này: xem danh sách nhân viên, cấp hoặc gỡ quyền theo email tài khoản đã đăng ký.
export function StaffManager() {
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.resolve()
      .then(() => api.getStaff())
      .then((result) => {
        if (active) setStaff(result.staff);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function changeRole(role, targetEmail) {
    const trimmed = (targetEmail ?? email).trim();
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
      if (targetEmail === undefined) setEmail("");
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      notify(requestError.message, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="md">
        <div>
          <Title order={4}>Danh sách nhân viên ({staff.length})</Title>
          <Text size="sm" c="dimmed">
            Nhân viên chỉ xử lý đơn hàng, không xem doanh thu hay quản lý sản phẩm.
          </Text>
        </div>
        <AdminTabState loading={loading} error={error}>
          {staff.length === 0 ? (
            <Text size="sm" c="dimmed">
              Chưa có nhân viên nào. Cấp quyền bên dưới để thêm nhân viên.
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={560}>
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Tên</Table.Th>
                    <Table.Th>Email</Table.Th>
                    <Table.Th>Ngày tạo tài khoản</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {staff.map((member) => (
                    <Table.Tr key={member.id}>
                      <Table.Td>{member.name}</Table.Td>
                      <Table.Td>{member.email}</Table.Td>
                      <Table.Td>{dateText(member.createdAt)}</Table.Td>
                      <Table.Td>
                        <Button
                          variant="subtle"
                          color="red"
                          size="xs"
                          loading={saving}
                          onClick={() => changeRole("customer", member.email)}
                        >
                          Gỡ quyền
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </AdminTabState>
        <div>
          <Text fw={600} size="sm" mb={6}>
            Cấp hoặc gỡ quyền theo email
          </Text>
          <Text size="sm" c="dimmed" mb="sm">
            Tài khoản phải đã đăng ký trên cửa hàng.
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
        </div>
      </Stack>
    </Paper>
  );
}
