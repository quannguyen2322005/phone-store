import { useEffect } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Badge, Box, Button, Container, Flex, Group, MantineProvider, NavLink, Paper, Stack, Text, Title } from "@mantine/core";
import { theme } from "../data.js";
import { OrderDrawer, ConfirmModal } from "../components/OrderDetails.jsx";
import ProductModal from "../components/ProductModal.jsx";
import { AdminOverview, AdminManagement } from "../components/AdminSections.jsx";
import { RevenueReport } from "../components/RevenueReport.jsx";
import { StaffManager } from "../components/StaffManager.jsx";
import { ReviewManager } from "../components/ReviewManager.jsx";
import { useAdminDashboard } from "../hooks/useAdminDashboard.js";
import "@mantine/core/styles.css";
import { Notifications } from "@mantine/notifications";
import "@mantine/notifications/styles.css";

// Mỗi mục quản lý có URL riêng; mục chỉ dành cho Admin được ẩn với nhân viên.
const SECTIONS = [
  { key: "overview", label: "Tổng quan", path: "/admin" },
  { key: "orders", label: "Đơn hàng", path: "/admin/orders" },
  { key: "products", label: "Sản phẩm", path: "/admin/products", adminOnly: true },
  { key: "reviews", label: "Đánh giá", path: "/admin/reviews", adminOnly: true },
  { key: "staff", label: "Nhân viên", path: "/admin/staff", adminOnly: true },
];
const SECTION_KEYS = SECTIONS.map((item) => item.key);

function sectionFromPath(pathname) {
  const part = pathname.replace(/\/+$/, "").split("/")[2];
  return SECTION_KEYS.includes(part) ? part : "overview";
}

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
  const location = useLocation();
  const {
    token,
    isAdmin,
    overview,
    overviewLoading,
    tab,
    setTab,
    setError,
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

  const section = sectionFromPath(location.pathname);
  const current = SECTIONS.find((item) => item.key === section);

  // Mục danh sách trong hook (sản phẩm hoặc đơn) đi theo mục đang mở trên menu.
  useEffect(() => {
    if (section === "orders" || section === "products") {
      setTab(section);
      setError("");
    }
  }, [section, setTab, setError]);

  // Nhân viên không có tổng quan và không quản lý sản phẩm, nhân viên được đưa về mục Đơn hàng.
  if (!isAdmin && (current?.adminOnly || section === "overview")) return <Navigate to="/admin/orders" replace />;

  const visibleSections = SECTIONS.filter((item) => !item.adminOnly || isAdmin);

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
          <Flex gap="lg" direction={{ base: "column", sm: "row" }} align="flex-start">
            <Paper withBorder p="xs" radius="md" w={{ base: "100%", sm: 200 }} style={{ flexShrink: 0 }}>
              <nav aria-label="Mục quản lý">
                {visibleSections.map((item) => (
                  <NavLink
                    key={item.key}
                    component={Link}
                    to={item.path}
                    label={item.label}
                    active={section === item.key}
                    aria-current={section === item.key ? "page" : undefined}
                  />
                ))}
              </nav>
            </Paper>
            <Stack gap="lg" style={{ flex: 1, minWidth: 0 }}>
              <Group justify="space-between" align="flex-start">
                <div>
                  <Title order={2}>{current?.key === "overview" ? "Tổng quan cửa hàng" : current?.label}</Title>
                  {section === "overview" && (
                    <Text c="dimmed" size="sm">
                      Quản lý tồn kho và theo dõi đơn hàng.
                    </Text>
                  )}
                </div>
                <Button variant="default" size="xs" onClick={handleLogout}>
                  Đăng xuất
                </Button>
              </Group>
              {section === "overview" && isAdmin && (
                <>
                  <AdminOverview overview={overview} loading={overviewLoading} onOpenProduct={openLowStockProduct} />
                  <RevenueReport />
                </>
              )}
              {(section === "orders" || section === "products") && tab === section && (
                <AdminManagement {...dashboard} />
              )}
              {section === "reviews" && isAdmin && <ReviewManager />}
              {section === "staff" && isAdmin && <StaffManager />}
            </Stack>
          </Flex>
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
