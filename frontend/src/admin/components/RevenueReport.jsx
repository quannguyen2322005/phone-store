import { useEffect, useState } from "react";
import { Group, Paper, SegmentedControl, SimpleGrid, Skeleton, Stack, Text, Title } from "@mantine/core";
import { api } from "../../services/api.js";
import { money } from "../../utils/format.js";
import { BRAND_OPTIONS, notify } from "../data.js";
import { AdminStatCard } from "./AdminWidgets.jsx";

const RANGE_OPTIONS = [
  { value: "7d", label: "7 ngày" },
  { value: "30d", label: "30 ngày" },
  { value: "12m", label: "12 tháng" },
];

const CHART_OPTIONS = [
  { value: "bars", label: "Cột" },
  { value: "line", label: "Đường" },
  { value: "pie", label: "Tròn theo hãng" },
];

const UP_COLOR = "#2f9e44";
const DOWN_COLOR = "#e03131";
const BAR_COLOR = "#228be6";
const PIE_COLORS = ["#228be6", "#40c057", "#fab005", "#fa5252", "#7950f2", "#15aabf", "#fd7e14", "#868e96"];

const CHART_WIDTH = 720;
const CHART_HEIGHT = 240;
const PADDING = { top: 16, right: 16, bottom: 36, left: 64 };

const BRAND_LABELS = Object.fromEntries(BRAND_OPTIONS.map((option) => [option.value, option.label]));
const brandLabel = (brand) => BRAND_LABELS[brand] || brand;

function formatLabel(label, unit) {
  if (unit === "month") return `${label.slice(5)}/${label.slice(2, 4)}`;
  return `${label.slice(8)}/${label.slice(5, 7)}`;
}

function compactMoney(value) {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} k`;
  return String(value);
}

function geometry(points) {
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
  const maxRevenue = Math.max(...points.map((point) => point.revenue), 0);
  const slot = innerWidth / points.length;
  const xAt = (index) => PADDING.left + index * slot + slot / 2;
  const yAt = (value) => PADDING.top + innerHeight - (maxRevenue ? (value / maxRevenue) * innerHeight : 0);
  return { innerWidth, innerHeight, maxRevenue, slot, xAt, yAt };
}

function Grid({ maxRevenue, yAt }) {
  return [0, 0.5, 1].map((ratio) => {
    const value = maxRevenue * ratio;
    const y = yAt(value);
    return (
      <g key={ratio}>
        <line x1={PADDING.left} x2={CHART_WIDTH - PADDING.right} y1={y} y2={y} stroke="#e9ecef" />
        <text x={PADDING.left - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#868e96">
          {compactMoney(value)}
        </text>
      </g>
    );
  });
}

function XLabels({ points, unit, xAt }) {
  const labelEvery = points.length > 12 ? Math.ceil(points.length / 10) : 1;
  return points.map((point, index) =>
    index % labelEvery === 0 ? (
      <text key={point.label} x={xAt(index)} y={CHART_HEIGHT - 12} textAnchor="middle" fontSize="11" fill="#868e96">
        {formatLabel(point.label, unit)}
      </text>
    ) : null,
  );
}

function BarsChart({ points, unit }) {
  const { slot, maxRevenue, yAt, xAt } = geometry(points);
  const barWidth = Math.max(4, slot * 0.6);
  const baseY = yAt(0);
  return (
    <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} width="100%" role="img" aria-label="Biểu đồ cột doanh thu">
      <Grid maxRevenue={maxRevenue} yAt={yAt} />
      {points.map((point, index) => {
        const y = yAt(point.revenue);
        return (
          <g key={point.label}>
            <title>{`${point.label}: ${money(point.revenue)} (${point.orders} đơn)`}</title>
            <rect x={xAt(index) - barWidth / 2} y={y} width={barWidth} height={baseY - y} rx="2" fill={BAR_COLOR} />
          </g>
        );
      })}
      <XLabels points={points} unit={unit} xAt={xAt} />
    </svg>
  );
}

// Kiểu chứng khoán: đường doanh thu, đoạn tăng so với kỳ trước màu xanh, đoạn giảm màu đỏ, có vùng tô nhạt và điểm mới nhất.
function StockLineChart({ points, unit }) {
  const { maxRevenue, yAt, xAt } = geometry(points);
  const baseY = yAt(0);
  const segments = points.slice(1).map((point, offset) => {
    const previous = points[offset];
    const color = point.revenue >= previous.revenue ? UP_COLOR : DOWN_COLOR;
    return { from: [xAt(offset), yAt(previous.revenue)], to: [xAt(offset + 1), yAt(point.revenue)], color };
  });
  const areaPath = [
    `M ${xAt(0)} ${baseY}`,
    ...points.map((point, index) => `L ${xAt(index)} ${yAt(point.revenue)}`),
    `L ${xAt(points.length - 1)} ${baseY}`,
    "Z",
  ].join(" ");
  const last = points[points.length - 1];
  const lastX = xAt(points.length - 1);
  const lastY = yAt(last.revenue);

  return (
    <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} width="100%" role="img" aria-label="Biểu đồ đường doanh thu">
      <Grid maxRevenue={maxRevenue} yAt={yAt} />
      <path d={areaPath} fill="#228be6" fillOpacity="0.08" />
      {segments.map((segment, index) => (
        <line
          key={index}
          x1={segment.from[0]}
          y1={segment.from[1]}
          x2={segment.to[0]}
          y2={segment.to[1]}
          stroke={segment.color}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      ))}
      {points.map((point, index) => (
        <circle key={point.label} cx={xAt(index)} cy={yAt(point.revenue)} r="8" fill="transparent">
          <title>{`${point.label}: ${money(point.revenue)} (${point.orders} đơn)`}</title>
        </circle>
      ))}
      <circle
        cx={lastX}
        cy={lastY}
        r="4"
        fill={last.revenue >= (points[points.length - 2]?.revenue ?? 0) ? UP_COLOR : DOWN_COLOR}
      />
      <text x={lastX} y={lastY - 10} textAnchor="end" fontSize="12" fontWeight="600" fill="#212529">
        {money(last.revenue)}
      </text>
      <XLabels points={points} unit={unit} xAt={xAt} />
    </svg>
  );
}

function PieChart({ byBrand }) {
  const total = byBrand.reduce((sum, item) => sum + item.revenue, 0);
  const size = 200;
  const radius = 90;
  const center = size / 2;
  let angle = -Math.PI / 2;
  const slices = byBrand.map((item, index) => {
    const share = total ? item.revenue / total : 0;
    const start = angle;
    const end = angle + share * Math.PI * 2;
    angle = end;
    const large = end - start > Math.PI ? 1 : 0;
    const x1 = center + radius * Math.cos(start);
    const y1 = center + radius * Math.sin(start);
    const x2 = center + radius * Math.cos(end);
    const y2 = center + radius * Math.sin(end);
    const path =
      byBrand.length === 1
        ? null
        : `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
    return { ...item, share, path, color: PIE_COLORS[index % PIE_COLORS.length] };
  });

  return (
    <Group align="center" justify="center" gap="xl" wrap="wrap">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        role="img"
        aria-label="Biểu đồ tròn doanh thu theo hãng"
      >
        {byBrand.length === 1 ? (
          <circle cx={center} cy={center} r={radius} fill={slices[0].color} />
        ) : (
          slices.map((slice) => (
            <path key={slice.brand} d={slice.path} fill={slice.color}>
              <title>{`${brandLabel(slice.brand)}: ${money(slice.revenue)}`}</title>
            </path>
          ))
        )}
      </svg>
      <Stack gap={6}>
        {slices.map((slice) => (
          <Group key={slice.brand} gap="xs" wrap="nowrap">
            <span
              style={{ width: 12, height: 12, borderRadius: 2, background: slice.color, display: "inline-block" }}
            />
            <Text size="sm" w={150}>
              {brandLabel(slice.brand)}
            </Text>
            <Text size="sm" fw={600}>
              {(slice.share * 100).toFixed(1)}%
            </Text>
            <Text size="sm" c="dimmed">
              {money(slice.revenue)}
            </Text>
          </Group>
        ))}
      </Stack>
    </Group>
  );
}

export function RevenueReport() {
  const [range, setRange] = useState("30d");
  const [chart, setChart] = useState("bars");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getRevenueReport(range)
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((requestError) => {
        if (active) notify(requestError.message, true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const totals = report?.totals;
  const hasRevenue = report?.totals.revenue > 0;

  let body;
  if (loading && !report) body = <Skeleton height={CHART_HEIGHT} />;
  else if (!hasRevenue) {
    body = (
      <Text size="sm" c="dimmed" ta="center" py="xl">
        Chưa có doanh thu trong khoảng thời gian này.
      </Text>
    );
  } else if (chart === "pie") body = <PieChart byBrand={report.byBrand} />;
  else if (chart === "line") body = <StockLineChart points={report.points} unit={report.unit} />;
  else body = <BarsChart points={report.points} unit={report.unit} />;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center" wrap="wrap">
        <Title order={4}>Báo cáo doanh thu</Title>
        <Group gap="xs">
          <SegmentedControl size="xs" value={chart} onChange={setChart} data={CHART_OPTIONS} />
          <SegmentedControl size="xs" value={range} onChange={setRange} data={RANGE_OPTIONS} />
        </Group>
      </Group>
      <SimpleGrid cols={{ base: 1, xs: 3 }}>
        <AdminStatCard
          label="Doanh thu"
          description="Đơn đã hoàn thành"
          value={totals ? money(totals.revenue) : null}
          loading={loading}
        />
        <AdminStatCard label="Số đơn hoàn thành" value={totals?.orders} loading={loading} />
        <AdminStatCard
          label="Giá trị đơn trung bình"
          value={totals ? money(totals.averageOrderValue) : null}
          loading={loading}
        />
      </SimpleGrid>
      <Paper withBorder p="md" radius="md">
        {body}
        {report && (
          <Text size="xs" c="dimmed" mt="xs">
            Múi giờ {report.timezone}. Tính theo ngày hoàn thành đơn, chỉ gồm đơn đã hoàn thành.
            {chart === "line" && " Xanh: tăng so với kỳ trước; đỏ: giảm."}
          </Text>
        )}
      </Paper>
    </Stack>
  );
}
