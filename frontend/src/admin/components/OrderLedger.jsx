import { useCallback, useEffect, useState } from "react";
import { Button, Divider, Group, NumberInput, Stack, Text, TextInput, Title } from "@mantine/core";
import { api } from "../../services/api.js";
import { money } from "../../utils/format.js";
import { STATUS_OPTIONS, formatDateTime, notify } from "../data.js";

const STATUS_LABEL = Object.fromEntries(STATUS_OPTIONS.map((option) => [option.value, option.label]));
const PAYMENT_LABEL = { paid: "Đã thanh toán", unpaid: "Chưa thanh toán" };

function eventText(event) {
  if (event.type === "payment") return `Thanh toán: ${PAYMENT_LABEL[event.from]} → ${PAYMENT_LABEL[event.to]}`;
  return `Trạng thái: ${STATUS_LABEL[event.from] || event.from} → ${STATUS_LABEL[event.to] || event.to}`;
}

// Sổ thu tiền và lịch sử đơn trong ngăn chi tiết đơn. Mọi khoản ghi đều là dòng mới; không sửa hay xóa.
export function OrderLedger({ order, onRecorded }) {
  const [payments, setPayments] = useState([]);
  const [confirmedAmount, setConfirmedAmount] = useState(0);
  const [events, setEvents] = useState([]);
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ledger, history] = await Promise.all([api.getOrderPayments(order._id), api.getOrderEvents(order._id)]);
      setPayments(ledger.payments);
      setConfirmedAmount(ledger.confirmedAmount);
      setEvents(history.events);
    } catch (requestError) {
      notify(requestError.message, true);
    }
  }, [order._id]);

  // Tải lại khi đổi đơn hoặc khi trạng thái đơn/thanh toán đổi.
  useEffect(() => {
    load();
  }, [load, order.status, order.paymentStatus, order.total]);

  const remaining = Math.max(order.total - confirmedAmount, 0);
  const canRecord = order.status !== "cancelled" && remaining > 0;

  async function recordPayment() {
    const value = Number(amount);
    if (!Number.isInteger(value) || value <= 0) {
      notify("Số tiền ghi nhận phải là số nguyên dương.", true);
      return;
    }
    if (value > remaining) {
      notify(`Số tiền vượt quá số còn phải thu (${money(remaining)}).`, true);
      return;
    }
    setSaving(true);
    try {
      const result = await api.recordOrderPayment(order._id, { amount: value, reference: reference.trim() });
      setAmount("");
      setReference("");
      notify("Đã ghi nhận khoản thu.");
      onRecorded(result.order);
      setPayments(result.payments);
      setConfirmedAmount(result.confirmedAmount);
      await load();
    } catch (requestError) {
      notify(requestError.message, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack gap="sm">
      <Title order={5}>Sổ thu tiền</Title>
      <Group justify="space-between">
        <Text size="sm">Đã thu</Text>
        <Text size="sm" fw={600}>
          {money(confirmedAmount)}
        </Text>
      </Group>
      <Group justify="space-between">
        <Text size="sm">Còn phải thu</Text>
        <Text size="sm" fw={600} c={remaining > 0 ? "orange" : "green"}>
          {money(remaining)}
        </Text>
      </Group>
      {payments.length > 0 && (
        <Stack gap={4}>
          {payments.map((payment) => (
            <Group key={payment._id} justify="space-between" wrap="nowrap">
              <Text size="xs" c="dimmed">
                {formatDateTime(payment.createdAt)}
                {payment.reference ? ` · ${payment.reference}` : ""}
              </Text>
              <Text size="xs" fw={600} c={payment.kind === "reversal" ? "red" : undefined}>
                {payment.kind === "reversal" ? "Hoàn" : "Thu"} {money(Math.abs(payment.amount))}
              </Text>
            </Group>
          ))}
        </Stack>
      )}
      {canRecord && (
        <Stack gap="xs">
          <NumberInput
            label="Số tiền nhận"
            placeholder={`Tối đa ${money(remaining)}`}
            value={amount}
            onChange={setAmount}
            min={1}
            max={remaining}
            thousandSeparator="."
            decimalSeparator=","
            allowDecimal={false}
          />
          <TextInput
            label="Mã tham chiếu (tùy chọn)"
            value={reference}
            maxLength={100}
            onChange={(event) => setReference(event.currentTarget.value)}
          />
          <Button onClick={recordPayment} loading={saving}>
            Ghi nhận khoản thu
          </Button>
        </Stack>
      )}
      <Divider />
      <Title order={5}>Lịch sử đơn</Title>
      {events.length === 0 ? (
        <Text size="sm" c="dimmed">
          Chưa có thay đổi nào được ghi lại.
        </Text>
      ) : (
        <Stack gap={4}>
          {events.map((event) => (
            <Text key={event._id} size="xs">
              {formatDateTime(event.createdAt)} · {eventText(event)} (
              {event.actorRole === "system"
                ? "hệ thống"
                : event.actorRole === "customer"
                  ? "khách"
                  : event.actorRole === "staff"
                    ? "nhân viên"
                    : "Admin"}
              )
            </Text>
          ))}
        </Stack>
      )}
    </Stack>
  );
}
