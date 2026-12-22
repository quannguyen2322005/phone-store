import { Alert, Badge, Button, Group, Pagination, Paper, Skeleton, Stack, Table, Text } from "@mantine/core";
import { money } from "../../utils/format.js";
import { formatDateTime, STATUS_COLORS, STATUS_OPTIONS } from "../data.js";

export function AdminStatCard({ label, description, value, loading }) {
  return (
    <Paper withBorder p="md" radius="md">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      {description && (
        <Text size="xs" c="dimmed">
          {description}
        </Text>
      )}
      {loading ? (
        <Skeleton height={28} mt={8} />
      ) : (
        <Text fw={800} size="xl" mt={4}>
          {value ?? "—"}
        </Text>
      )}
    </Paper>
  );
}

export function AdminTabState({ loading, error, children }) {
  if (loading)
    return (
      <Stack py="md">
        <Skeleton height={38} />
        <Skeleton height={38} />
        <Skeleton height={38} />
        <Skeleton height={38} />
      </Stack>
    );
  if (error)
    return (
      <Alert color="red" title="Không tải được dữ liệu">
        {error}
      </Alert>
    );
  return <>{children}</>;
}

export function AdminPager({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <Group justify="center" mt="md">
      <Pagination total={pages} value={page} onChange={onChange} />
    </Group>
  );
}

export function ProductsTable({ products, onEdit, onDelete }) {
  return (
    <Table.ScrollContainer minWidth={720}>
      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Sản phẩm</Table.Th>
            <Table.Th>Giá từ</Table.Th>
            <Table.Th>RAM / Bộ nhớ</Table.Th>
            <Table.Th>Tồn kho</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {products.length ? (
            products.map((product) => {
              const storages = [...new Set((product.variants || []).map((variant) => variant.storage))].join(" / ");
              return (
                <Table.Tr key={product._id}>
                  <Table.Td>
                    <Text fw={600} size="sm">
                      {product.name}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {product.brand}
                    </Text>
                  </Table.Td>
                  <Table.Td>{money(product.salePrice)}</Table.Td>
                  <Table.Td>
                    {product.specs?.ram || "—"} / {storages || "—"}
                  </Table.Td>
                  <Table.Td>
                    <Badge color={product.stock === 0 ? "red" : product.stock <= 5 ? "orange" : "gray"} variant="light">
                      {product.stock} máy
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end" wrap="nowrap">
                      <Button variant="default" size="compact-sm" onClick={() => onEdit(product)}>
                        Sửa
                      </Button>
                      <Button variant="light" color="red" size="compact-sm" onClick={() => onDelete(product)}>
                        Xóa
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })
          ) : (
            <Table.Tr>
              <Table.Td colSpan={5}>
                <Text ta="center" c="dimmed" py="lg">
                  Chưa có sản phẩm nào. Thêm sản phẩm hoặc tạo dữ liệu mẫu.
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

export function OrdersTable({ orders, onOpen }) {
  return (
    <Table.ScrollContainer minWidth={900}>
      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Mã đơn</Table.Th>
            <Table.Th>Khách</Table.Th>
            <Table.Th>Tổng tiền</Table.Th>
            <Table.Th>Thanh toán</Table.Th>
            <Table.Th>Trạng thái</Table.Th>
            <Table.Th>Ngày tạo</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {orders.length ? (
            orders.map((order) => (
              <Table.Tr
                key={order._id}
                tabIndex={0}
                role="button"
                aria-label={`Mở đơn hàng ${order._id.slice(-8).toUpperCase()}`}
                onClick={() => onOpen(order)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onOpen(order);
                  }
                }}
              >
                <Table.Td>
                  <Text fw={700} size="sm">
                    #{order._id.slice(-8).toUpperCase()}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Text fw={600} size="sm">
                    {order.customer.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {order.customer.phone}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Text fw={700} size="sm">
                    {money(order.total)}
                  </Text>
                </Table.Td>
                <Table.Td>
                  <PaymentBadge paymentStatus={order.paymentStatus} paymentMethod={order.paymentMethod} />
                </Table.Td>
                <Table.Td>
                  <Badge color={STATUS_COLORS[order.status] || "gray"}>
                    {STATUS_OPTIONS.find((item) => item.value === order.status)?.label || order.status}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{formatDateTime(order.createdAt)}</Text>
                </Table.Td>
              </Table.Tr>
            ))
          ) : (
            <Table.Tr>
              <Table.Td colSpan={6}>
                <Text ta="center" c="dimmed" py="lg">
                  Chưa có đơn hàng nào. Đơn mới sẽ hiển thị tại đây.
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

// Đơn chưa thanh toán được gọi tên theo phương thức để Admin biết cần đối chiếu chuyển khoản hay thu khi giao.
export function PaymentBadge({ paymentStatus, paymentMethod }) {
  if (paymentStatus === "paid") {
    return (
      <Badge color="green" variant="light">
        Đã thanh toán
      </Badge>
    );
  }
  if (paymentMethod === "QR") {
    return (
      <Badge color="yellow" variant="light">
        Chờ chuyển khoản
      </Badge>
    );
  }
  return (
    <Badge color="gray" variant="light">
      Thu khi giao hàng
    </Badge>
  );
}
