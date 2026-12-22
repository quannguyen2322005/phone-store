import { useState } from "react";
import { Badge, Box, Button, Divider, Drawer, Group, Image, Modal, Select, Stack, Switch, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { money } from "../../utils/format.js";
import { formatDateTime, STATUS_COLORS, STATUS_OPTIONS } from "../data.js";
import { PaymentBadge } from "./AdminWidgets.jsx";
import { OrderLedger } from "./OrderLedger.jsx";

export function OrderDrawer({ order, onClose, onStatus, onPaymentStatus, onRecordPayment }) {
  const isMobile = useMediaQuery("(max-width: 48em)");
  if (!order) return <Drawer opened={false} onClose={onClose} />;
  const statusLabel = STATUS_OPTIONS.find((item) => item.value === order.status)?.label || order.status;
  return (
    <Drawer
      opened
      onClose={onClose}
      title={`Đơn hàng #${order._id.slice(-8).toUpperCase()}`}
      position="right"
      size={isMobile ? "100%" : "md"}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          Tạo lúc {formatDateTime(order.createdAt)}
        </Text>
        <div>
          <Text fw={700} mb={4}>
            Thông tin khách hàng
          </Text>
          <Text size="sm">{order.customer.name}</Text>
          <Text size="sm">{order.customer.phone}</Text>
          <Text size="sm">{order.customer.email || "Chưa cung cấp email"}</Text>
          <Text size="sm">{order.deliveryMethod === "pickup" ? "Nhận tại cửa hàng" : order.customer.address}</Text>
        </div>
        <Divider />
        <div>
          <Text fw={700} mb="xs">
            Sản phẩm
          </Text>
          <Stack gap="sm">
            {order.items.map((item, index) => (
              <Group key={`${item.product}-${index}`} align="flex-start" wrap="nowrap">
                {item.image && (
                  <Image src={item.image} alt={item.productName} w={56} h={56} fit="contain" radius="sm" />
                )}
                <Box flex={1}>
                  <Text size="sm" fw={600}>
                    {item.productName}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {item.storage} · {item.color} · SL {item.quantity}
                  </Text>
                  <Text size="sm">{money(item.price)} / máy</Text>
                </Box>
              </Group>
            ))}
          </Stack>
        </div>
        <Divider />
        <Group justify="space-between">
          <Text size="sm">Tạm tính</Text>
          <Text size="sm">{money(order.subtotal)}</Text>
        </Group>
        <Group justify="space-between">
          <Text fw={700}>Tổng tiền</Text>
          <Text fw={700}>{money(order.total)}</Text>
        </Group>
        <Group justify="space-between">
          <Text size="sm">Phương thức nhận hàng</Text>
          <Text size="sm">{order.deliveryMethod === "pickup" ? "Nhận tại cửa hàng" : "Giao hàng"}</Text>
        </Group>
        <Group justify="space-between">
          <Text size="sm">Thanh toán</Text>
          <Text size="sm">{order.paymentMethod === "QR" ? "Chuyển khoản QR" : "Thanh toán khi nhận hàng"}</Text>
        </Group>
        <Group justify="space-between">
          <Text size="sm">Trạng thái thanh toán</Text>
          <PaymentBadge paymentStatus={order.paymentStatus} paymentMethod={order.paymentMethod} />
        </Group>
        <Switch
          label={order.paymentStatus === "paid" ? "Đã thanh toán" : "Chưa thanh toán"}
          checked={order.paymentStatus === "paid"}
          disabled={order.status === "cancelled"}
          onChange={(event) => onPaymentStatus(order._id, event.currentTarget.checked ? "paid" : "unpaid")}
        />
        <div>
          <Text fw={700} mb={4}>
            Trạng thái đơn hàng
          </Text>
          {order.status === "completed" || order.status === "cancelled" ? (
            <Badge color={STATUS_COLORS[order.status]}>{statusLabel}</Badge>
          ) : (
            <Select
              data={STATUS_OPTIONS}
              value={order.status}
              allowDeselect={false}
              onChange={(value) => onStatus(order, value)}
              aria-label="Trạng thái đơn hàng"
            />
          )}
        </div>
        <Divider />
        <OrderLedger order={order} onRecorded={onRecordPayment} />
        <Divider />
        <div>
          <Text fw={700} mb={4}>
            Ghi chú
          </Text>
          <Text size="sm">{order.note || "Không có ghi chú."}</Text>
        </div>
      </Stack>
    </Drawer>
  );
}

export function ConfirmModal({ confirm, onClose }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    try {
      await confirm.onConfirm();
    } finally {
      setBusy(false);
      onClose();
    }
  }
  return (
    <Modal opened={Boolean(confirm)} onClose={onClose} title={confirm?.title} centered>
      <Text size="sm">{confirm?.message}</Text>
      <Group justify="flex-end" mt="lg">
        <Button variant="default" onClick={onClose} disabled={busy}>
          Không
        </Button>
        <Button color="red" onClick={run} loading={busy}>
          {confirm?.label}
        </Button>
      </Group>
    </Modal>
  );
}
