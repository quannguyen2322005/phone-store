import {
  Badge,
  Button,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { money } from "../../utils/format.js";
import { AdminPager, AdminStatCard, AdminTabState, OrdersTable, ProductsTable } from "./AdminWidgets.jsx";
import { BRAND_OPTIONS, ORDER_FILTERS, PAYMENT_FILTERS } from "../data.js";

export function AdminOverview({ overview, loading, onOpenProduct }) {
  return (
    <>
      <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
        <AdminStatCard
          label="Doanh thu"
          description="Chỉ tính đơn đã hoàn thành"
          value={overview?.revenue == null ? null : money(overview.revenue)}
          loading={loading}
        />
        <AdminStatCard label="Đơn chờ xác nhận" value={overview?.newOrders} loading={loading} />
        <AdminStatCard label="Sắp hết hàng (≤ 5 máy)" value={overview?.lowStock} loading={loading} />
        <AdminStatCard label="Tổng sản phẩm" value={overview?.productCount} loading={loading} />
      </SimpleGrid>
      <Paper withBorder p="md" radius="md">
        <Title order={4} mb="sm">
          Sản phẩm sắp hết hàng
        </Title>
        {loading ? (
          <Skeleton height={72} />
        ) : overview?.lowStockProducts?.length ? (
          <Stack gap="xs">
            {overview.lowStockProducts.map((product) => (
              <Button
                key={product.id}
                variant="subtle"
                color="dark"
                fullWidth
                onClick={() => onOpenProduct(product.id)}
              >
                <Group justify="space-between" w="100%" wrap="nowrap">
                  <Text size="sm" lineClamp={1}>
                    {product.name}
                  </Text>
                  <Badge color={product.stock === 0 ? "red" : "orange"}>{product.stock} máy</Badge>
                </Group>
              </Button>
            ))}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">
            Chưa có sản phẩm sắp hết hàng.
          </Text>
        )}
      </Paper>
    </>
  );
}

export function AdminManagement({
  isAdmin,
  tab,
  setTab,
  setError,
  productTotal,
  productSearch,
  setProductSearch,
  setProductPage,
  productBrand,
  setProductBrand,
  seedProducts,
  setModalProduct,
  loading,
  error,
  products,
  askRemoveProduct,
  productPage,
  productPages,
  orderTotal,
  orderStatus,
  setOrderStatus,
  orderPayment,
  setOrderPayment,
  orderSearch,
  setOrderSearch,
  setOrderPage,
  reload,
  orders,
  setSelectedOrder,
  orderPage,
  orderPages,
}) {
  return (
    <Paper withBorder p="md" radius="md">
      <Tabs
        value={tab}
        onChange={(value) => {
          setError("");
          setTab(value);
        }}
      >
        <Tabs.List mb="md">
          {isAdmin && <Tabs.Tab value="products">Sản phẩm</Tabs.Tab>}
          <Tabs.Tab value="orders">Đơn hàng</Tabs.Tab>
        </Tabs.List>
        {isAdmin && (
          <Tabs.Panel value="products">
            <Group justify="space-between" align="flex-end" mb="sm" wrap="wrap">
              <Stack gap={4}>
                <Title order={4}>Danh sách sản phẩm ({productTotal})</Title>
                <Text size="xs" c="dimmed">
                  Tìm kiếm khớp theo từ nguyên trong tên hoặc thương hiệu.
                </Text>
              </Stack>
              <Group gap="xs" align="flex-end" wrap="wrap">
                <TextInput
                  label="Tìm sản phẩm"
                  placeholder="Nhập tên sản phẩm"
                  value={productSearch}
                  maxLength={100}
                  onChange={(event) => {
                    setProductSearch(event.currentTarget.value);
                    setProductPage(1);
                  }}
                />
                <Select
                  label="Thương hiệu"
                  placeholder="Tất cả thương hiệu"
                  clearable
                  data={BRAND_OPTIONS}
                  value={productBrand}
                  onChange={(value) => {
                    setProductBrand(value);
                    setProductPage(1);
                  }}
                />
                <Button variant="default" size="xs" onClick={seedProducts}>
                  Thêm dữ liệu mẫu
                </Button>
                <Button size="xs" onClick={() => setModalProduct(null)}>
                  + Thêm sản phẩm
                </Button>
              </Group>
            </Group>
            <AdminTabState loading={loading} error={error}>
              <ProductsTable products={products} onEdit={setModalProduct} onDelete={askRemoveProduct} />
              <AdminPager page={productPage} pages={productPages} onChange={setProductPage} />
            </AdminTabState>
          </Tabs.Panel>
        )}
        <Tabs.Panel value="orders">
          <Group justify="space-between" align="flex-end" mb="sm" wrap="wrap">
            <Title order={4}>Đơn hàng ({orderTotal})</Title>
            <Group gap="xs" align="flex-end" wrap="wrap">
              <Select
                label="Trạng thái"
                data={ORDER_FILTERS}
                value={orderStatus}
                onChange={(value) => {
                  setOrderStatus(value || "");
                  setOrderPage(1);
                }}
                allowDeselect={false}
              />
              <Select
                label="Thanh toán"
                data={PAYMENT_FILTERS}
                value={orderPayment}
                onChange={(value) => {
                  setOrderPayment(value || "");
                  setOrderPage(1);
                }}
                allowDeselect={false}
              />
              <TextInput
                label="Tìm đơn hàng"
                placeholder="Tên khách hoặc số điện thoại"
                value={orderSearch}
                maxLength={100}
                onChange={(event) => {
                  setOrderSearch(event.currentTarget.value);
                  setOrderPage(1);
                }}
              />
              <Button variant="default" size="xs" onClick={reload}>
                Làm mới
              </Button>
            </Group>
          </Group>
          <AdminTabState loading={loading} error={error}>
            <OrdersTable orders={orders} onOpen={setSelectedOrder} />
            <AdminPager page={orderPage} pages={orderPages} onChange={setOrderPage} />
          </AdminTabState>
        </Tabs.Panel>
      </Tabs>
    </Paper>
  );
}
