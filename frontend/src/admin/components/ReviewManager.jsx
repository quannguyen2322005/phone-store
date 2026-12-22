import { useEffect, useState } from "react";
import { Badge, Button, Group, Modal, Paper, Stack, Table, Text, Title } from "@mantine/core";
import { api } from "../../services/api.js";
import { notify } from "../data.js";
import { AdminPager, AdminTabState } from "./AdminWidgets.jsx";

const dateText = (value) => new Date(value).toLocaleDateString("vi-VN");
const stars = (rating) => "★".repeat(rating) + "☆".repeat(5 - rating);

// Quản lý đánh giá sản phẩm: xem toàn bộ đánh giá và xóa đánh giá không phù hợp.
export function ReviewManager() {
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.resolve()
      .then(() => api.getAdminReviews({ page }))
      .then((result) => {
        if (!active) return;
        setReviews(result.reviews);
        setPages(result.pagination.pages);
        setTotal(result.pagination.total);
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
  }, [page, reloadKey]);

  async function confirmDelete() {
    setDeleting(true);
    try {
      await api.deleteAdminReview(pendingDelete.id);
      notify("Đã xóa đánh giá.");
      setPendingDelete(null);
      // Xóa hết đánh giá cuối trang thì lùi về trang trước.
      if (reviews.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((key) => key + 1);
    } catch (requestError) {
      notify(requestError.message, true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="md">
        <Group justify="space-between" align="flex-end">
          <Title order={4}>Danh sách đánh giá ({total})</Title>
        </Group>
        <AdminTabState loading={loading} error={error}>
          {reviews.length === 0 ? (
            <Text size="sm" c="dimmed">
              Chưa có đánh giá nào.
            </Text>
          ) : (
            <Table.ScrollContainer minWidth={760}>
              <Table verticalSpacing="sm" highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Sản phẩm</Table.Th>
                    <Table.Th>Khách hàng</Table.Th>
                    <Table.Th>Số sao</Table.Th>
                    <Table.Th>Nhận xét</Table.Th>
                    <Table.Th>Ngày</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {reviews.map((review) => (
                    <Table.Tr key={review.id}>
                      <Table.Td>{review.product.name}</Table.Td>
                      <Table.Td>{review.author}</Table.Td>
                      <Table.Td>
                        <Badge variant="light" color={review.rating >= 4 ? "teal" : review.rating >= 3 ? "yellow" : "red"}>
                          {stars(review.rating)}
                        </Badge>
                      </Table.Td>
                      <Table.Td maw={360}>
                        <Text size="sm" lineClamp={2}>
                          {review.comment || "(Không có nhận xét)"}
                        </Text>
                      </Table.Td>
                      <Table.Td>{dateText(review.createdAt)}</Table.Td>
                      <Table.Td>
                        <Button variant="subtle" color="red" size="xs" onClick={() => setPendingDelete(review)}>
                          Xóa
                        </Button>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
          <AdminPager page={page} pages={pages} onChange={setPage} />
        </AdminTabState>
      </Stack>
      <Modal opened={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} title="Xóa đánh giá?" centered>
        <Text size="sm">
          Xóa đánh giá của {pendingDelete?.author} cho {pendingDelete?.product.name}? Thao tác này không hoàn tác được.
        </Text>
        <Group justify="flex-end" mt="lg">
          <Button variant="default" onClick={() => setPendingDelete(null)} disabled={deleting}>
            Không
          </Button>
          <Button color="red" onClick={confirmDelete} loading={deleting}>
            Xóa đánh giá
          </Button>
        </Group>
      </Modal>
    </Paper>
  );
}
