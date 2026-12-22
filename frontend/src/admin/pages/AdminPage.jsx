import { Link } from "react-router-dom";
import { Badge, Box, Button, Container, Group, MantineProvider, Stack, Text, Title } from "@mantine/core";
import { theme } from "../data.js";
import { OrderDrawer, ConfirmModal } from "../components/OrderDetails.jsx";
import ProductModal from "../components/ProductModal.jsx";
import { AdminOverview, AdminManagement } from "../components/AdminSections.jsx";
import { RevenueReport } from "../components/RevenueReport.jsx";
import { StaffManager } from "../components/StaffManager.jsx";
import { useAdminDashboard } from "../hooks/useAdminDashboard.js";
import "@mantine/core/styles.css";
import { Notifications } from "@mantine/notifications";
import "@mantine/notifications/styles.css";

export default function AdminPage() {
  return (
    <MantineProvider theme={theme} forceColorScheme="light">
      <Notifications position="top-right" />
      <AdminApp />
    </MantineProvider>
  );
}

function AdminApp() {
  const dashboard = useAdminDashboard();
  const {
    token,
    isAdmin,
    overview,
    overviewLoading,
    modalProduct,
    setModalProduct,
    selectedOrder,
    setSelectedOrder,
    saving,
    confirm,
    setConfirm,
    handleLogout,
    saveProduct,
    applyPaymentStatus,
    applyRecordedPayment,
    changeOrderStatus,
    openLowStockProduct,
  } = dashboard;
  return (
    <Box mih="100vh" bg="gray.0" className="admin-ui">
      <Box c="dark.7" py="sm" className="admin-topbar">
        <Container size="xl">
          <Group justify="space-between">
            <Group gap="xs">
              <Text fw={800} size="lg">
                QN-Mobiles
              </Text>
              <Badge variant="light" color="blue">
                Quản trị
              </Badge>
            </Group>
            <Text component={Link} to="/" size="sm" c="gray.3">
              ← Quay lại cửa hàng
            </Text>
          </Group>
        </Container>
      </Box>
      <Container size="xl" py="lg">
        {token && (
          <Stack gap="lg">
            <Group justify="space-between" align="flex-start">
              <div>
                <Title order={2}>Tổng quan cửa hàng</Title>
                <Text c="dimmed" size="sm">
                  Quản lý tồn kho và theo dõi đơn hàng.
                </Text>
              </div>
              <Button variant="default" size="xs" onClick={handleLogout}>
                Đăng xuất
              </Button>
            </Group>
            {isAdmin && (
              <>
                <AdminOverview overview={overview} loading={overviewLoading} onOpenProduct={openLowStockProduct} />
                <RevenueReport />
                <StaffManager />
              </>
            )}
            <AdminManagement {...dashboard} />
          </Stack>
        )}
      </Container>
      {modalProduct !== undefined && (
        <ProductModal
          product={modalProduct}
          saving={saving}
          onClose={() => setModalProduct(undefined)}
          onSave={saveProduct}
        />
      )}
      <OrderDrawer
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onStatus={changeOrderStatus}
        onPaymentStatus={applyPaymentStatus}
        onRecordPayment={applyRecordedPayment}
      />
      <ConfirmModal confirm={confirm} onClose={() => setConfirm(null)} />
    </Box>
  );
}
