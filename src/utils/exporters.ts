import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import writeXlsxFile from 'write-excel-file/browser';
import type { AnalyticsSummary, Order, Product } from '../types';

export function exportOrdersToPdf(storeName: string, orders: Order[], summary?: AnalyticsSummary): void {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(18);
  doc.text(`${storeName} — Commerce & Orders Report`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 25);

  if (summary) {
    doc.text(
      `Total Revenue: $${summary.totalRevenue.toFixed(2)}  |  Orders: ${summary.totalOrders}  |  Delivered: ${summary.deliveredOrders}  |  Avg Order: $${summary.avgOrderValue.toFixed(2)}`,
      14,
      32
    );
  }

  autoTable(doc, {
    startY: summary ? 38 : 32,
    head: [['Order Code', 'Customer', 'Gateway', 'Mode', 'Status', 'Discount', 'Total', 'Date']],
    body: orders.map((o) => [
      o.orderCode,
      o.customerEmail,
      o.gatewayName,
      o.deliveryMode.toUpperCase(),
      o.status.replace('_', ' ').toUpperCase(),
      `$${o.discountAmount.toFixed(2)}`,
      `$${o.totalAmount.toFixed(2)}`,
      new Date(o.createdAt).toLocaleDateString(),
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [24, 32, 54] },
  });

  doc.save(`${storeName.toLowerCase().replace(/\s+/g, '-')}-orders-report.pdf`);
}

export async function exportOrdersToExcel(storeName: string, orders: Order[]): Promise<void> {
  const rows = [
    [
      { value: 'Order Code', fontWeight: 'bold' as const },
      { value: 'Customer Name', fontWeight: 'bold' as const },
      { value: 'Customer Email', fontWeight: 'bold' as const },
      { value: 'Gateway', fontWeight: 'bold' as const },
      { value: 'Delivery Mode', fontWeight: 'bold' as const },
      { value: 'Status', fontWeight: 'bold' as const },
      { value: 'Coupon', fontWeight: 'bold' as const },
      { value: 'Subtotal ($)', fontWeight: 'bold' as const },
      { value: 'Discount ($)', fontWeight: 'bold' as const },
      { value: 'Total ($)', fontWeight: 'bold' as const },
      { value: 'Encrypted Ref', fontWeight: 'bold' as const },
      { value: 'Created At', fontWeight: 'bold' as const },
    ],
    ...orders.map((o) => [
      { value: o.orderCode, type: String },
      { value: o.customerName, type: String },
      { value: o.customerEmail, type: String },
      { value: o.gatewayName, type: String },
      { value: o.deliveryMode, type: String },
      { value: o.status, type: String },
      { value: o.couponCode ?? '', type: String },
      { value: o.subtotal, type: Number },
      { value: o.discountAmount, type: Number },
      { value: o.totalAmount, type: Number },
      { value: o.encryptedTxHash, type: String },
      { value: o.createdAt, type: String },
    ]),
  ];

  await writeXlsxFile(rows).toFile(
    `${storeName.toLowerCase().replace(/\s+/g, '-')}-orders-report.xlsx`
  );
}

export async function exportInventoryToExcel(storeName: string, products: Product[]): Promise<void> {
  const rows = [
    [
      { value: 'Product Name', fontWeight: 'bold' as const },
      { value: 'Category', fontWeight: 'bold' as const },
      { value: 'Price ($)', fontWeight: 'bold' as const },
      { value: 'Delivery Mode', fontWeight: 'bold' as const },
      { value: 'Stock Count', fontWeight: 'bold' as const },
      { value: 'Low Stock Threshold', fontWeight: 'bold' as const },
      { value: 'Total Sales', fontWeight: 'bold' as const },
      { value: 'Supplier', fontWeight: 'bold' as const },
    ],
    ...products.map((p) => [
      { value: p.name, type: String },
      { value: p.category, type: String },
      { value: p.price, type: Number },
      { value: p.deliveryMode, type: String },
      { value: p.stockCount, type: Number },
      { value: p.lowStockThreshold, type: Number },
      { value: p.salesCount, type: Number },
      { value: p.supplierName ?? 'Direct', type: String },
    ]),
  ];

  await writeXlsxFile(rows).toFile(
    `${storeName.toLowerCase().replace(/\s+/g, '-')}-inventory.xlsx`
  );
}
